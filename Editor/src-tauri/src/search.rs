use std::collections::{HashMap, HashSet};

use crate::db::Database;
use crate::gemini::{GeminiClient, GeminiRequestConfig};
use crate::lm_studio::LmStudioClient;
use crate::models::{
    AppSettings, ImageDescriptorRecord, SearchResponse, SearchResultItem, SectionEmbeddingRecord,
    SectionWithDocTitle, SuggestedSectionLink,
};
use crate::scope::hash_text;
use crate::security;

const GEMINI_EMBEDDING_MODEL: &str = "gemini-embedding-001";

async fn embed_batch_with_provider(
    settings: &AppSettings,
    texts: &[String],
) -> Result<(String, Vec<Vec<f32>>), String> {
    if settings.embedding_provider == "lm_studio" {
        let lm = LmStudioClient::new()?;
        let model = settings.lm_studio_embedding_model.trim().to_string();
        let vecs = lm
            .embed_texts_batch(&settings.lm_studio_base_url, &model, texts)
            .await?;
        Ok((format!("lm-studio/{}", model), vecs))
    } else {
        let api_key = security::get_gemini_api_key()
            .map_err(|e| e.to_string())?
            .ok_or_else(|| {
                "Gemini API key is required for Gemini embeddings. Switch Embedding Provider to LM Studio or configure your key in Settings."
                    .to_string()
            })?;
        let client = GeminiClient::new()?;
        let vecs = client
            .embed_texts_batch(&api_key, GEMINI_EMBEDDING_MODEL, texts)
            .await?;
        Ok((GEMINI_EMBEDDING_MODEL.to_string(), vecs))
    }
}

pub fn tokenize(text: &str) -> Vec<String> {
    text.to_lowercase()
        .split(|c: char| !c.is_alphanumeric())
        .filter(|w| w.len() >= 2)
        .map(|w| w.to_string())
        .collect()
}

/// Okapi BM25 ranking over document sections (100% local, zero network).
pub fn bm25_search(query: &str, sections: &[SectionWithDocTitle], top_k: usize) -> Vec<SearchResultItem> {
    let q_tokens = tokenize(query);
    if q_tokens.is_empty() || sections.is_empty() {
        return Vec::new();
    }

    let doc_tokens: Vec<Vec<String>> = sections
        .iter()
        .map(|s| {
            let combined = format!("{} {} {}", s.document_title, s.heading_text, s.content_markdown);
            tokenize(&combined)
        })
        .collect();

    let n = sections.len() as f64;
    let avg_dl = doc_tokens.iter().map(|t| t.len() as f64).sum::<f64>() / n.max(1.0);
    let k1 = 1.5;
    let b = 0.75;

    let unique_q: HashSet<String> = q_tokens.into_iter().collect();
    let mut df: HashMap<String, usize> = HashMap::new();
    for term in &unique_q {
        let count = doc_tokens
            .iter()
            .filter(|tokens| tokens.iter().any(|t| t == term))
            .count();
        df.insert(term.clone(), count);
    }

    let mut scored: Vec<(usize, f64)> = Vec::new();
    for (idx, tokens) in doc_tokens.iter().enumerate() {
        let dl = tokens.len() as f64;
        let mut tf_map: HashMap<&str, usize> = HashMap::new();
        for t in tokens {
            *tf_map.entry(t.as_str()).or_insert(0) += 1;
        }

        let mut score = 0.0;
        for term in &unique_q {
            let tf = *tf_map.get(term.as_str()).unwrap_or(&0) as f64;
            if tf == 0.0 {
                continue;
            }
            let n_qi = *df.get(term).unwrap_or(&0) as f64;
            let idf = ((n - n_qi + 0.5) / (n_qi + 0.5) + 1.0).ln();
            let denom = tf + k1 * (1.0 - b + b * (dl / avg_dl.max(1.0)));
            score += idf * ((tf * (k1 + 1.0)) / denom);
        }

        if score > 0.0 {
            scored.push((idx, score));
        }
    }

    scored.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));

    scored
        .into_iter()
        .take(top_k)
        .map(|(idx, score)| {
            let s = &sections[idx];
            SearchResultItem {
                document_id: s.document_id.clone(),
                document_title: s.document_title.clone(),
                section_id: Some(s.section_id.clone()),
                heading_text: Some(s.heading_text.clone()),
                snippet: s.content_markdown.chars().take(180).collect(),
                score,
                bm25_score: Some(score),
                semantic_score: None,
                method: "bm25".to_string(),
            }
        })
        .collect()
}

pub fn cosine_similarity(a: &[f32], b: &[f32]) -> f64 {
    if a.is_empty() || b.is_empty() || a.len() != b.len() {
        return 0.0;
    }
    let mut dot = 0.0_f64;
    let mut norm_a = 0.0_f64;
    let mut norm_b = 0.0_f64;
    for (x, y) in a.iter().zip(b.iter()) {
        let xf = *x as f64;
        let yf = *y as f64;
        dot += xf * yf;
        norm_a += xf * xf;
        norm_b += yf * yf;
    }
    let denom = norm_a.sqrt() * norm_b.sqrt();
    if denom == 0.0 {
        0.0
    } else {
        dot / denom
    }
}

pub async fn execute_search(
    db: &Database,
    settings: &AppSettings,
    query: &str,
    mode: &str,
) -> Result<SearchResponse, String> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Ok(SearchResponse {
            results: Vec::new(),
            hyde_passage: None,
            newly_embedded_count: 0,
        });
    }

    let mut sections = db.list_all_sections_with_doc_title()?;
    let descriptors = db.list_image_descriptors(None)?;
    enrich_sections_with_image_descriptors(&mut sections, &descriptors);

    if mode == "bm25" {
        return Ok(SearchResponse {
            results: bm25_search(trimmed, &sections, 25),
            hyde_passage: None,
            newly_embedded_count: 0,
        });
    }

    // 1. Generate Hypothetical Document Passage (HyDE)
    let hyde_system = "You are a search query expander using Hypothetical Document Embeddings (HyDE). \
Given a user search query, write a concise 2-4 sentence hypothetical document section excerpt that directly answers or exemplifies what the user is looking for. \
Output ONLY the hypothetical passage text, no preamble.";
    let hyde_resp = if settings.llm_provider == "lm_studio" {
        let lm = LmStudioClient::new()?;
        lm.chat_completion(
            &settings.lm_studio_base_url,
            &settings.lm_studio_model,
            0.3,
            256,
            false,
            hyde_system,
            vec![("user", trimmed)],
        )
        .await?
    } else {
        let api_key = security::get_gemini_api_key()
            .map_err(|e| e.to_string())?
            .ok_or_else(|| {
                "Gemini API key is required for HyDE search with Gemini. Use BM25 for offline search or switch LLM Provider to LM Studio in Settings."
                    .to_string()
            })?;
        let client = GeminiClient::new()?;
        let hyde_cfg = GeminiRequestConfig {
            model_id: settings.gemini_model.clone(),
            temperature: 0.3,
            max_output_tokens: 256,
            json_mode: false,
        };
        client
            .generate_content(&api_key, &hyde_cfg, hyde_system, vec![("user", trimmed)])
            .await?
    };
    let hyde_passage = hyde_resp.text.trim().to_string();

    // 2. Embed the HyDE passage
    let (active_emb_model, mut hyde_vecs) =
        embed_batch_with_provider(settings, &[hyde_passage.clone()]).await?;
    let hyde_vec = hyde_vecs
        .pop()
        .ok_or_else(|| "Embedding provider returned no vector for HyDE passage.".to_string())?;

    // 3. Ensure all sections have up-to-date section-level embeddings (cached by content_hash + active_emb_model)
    let existing_embeddings = db.list_section_embeddings()?;
    let mut emb_map: HashMap<String, SectionEmbeddingRecord> = existing_embeddings
        .into_iter()
        .map(|e| (e.section_id.clone(), e))
        .collect();

    let stale_sections: Vec<&SectionWithDocTitle> = sections
        .iter()
        .filter(|sec| {
            !emb_map
                .get(&sec.section_id)
                .map(|e| {
                    e.content_hash == sec.content_hash
                        && e.model_id == active_emb_model
                        && !e.embedding.is_empty()
                })
                .unwrap_or(false)
        })
        .collect();

    let newly_embedded_count = stale_sections.len();
    if !stale_sections.is_empty() {
        let batch_texts: Vec<String> = stale_sections
            .iter()
            .map(|sec| format!("{}\n\n{}", sec.heading_text, sec.content_markdown))
            .collect();
        let (_, vectors) = embed_batch_with_provider(settings, &batch_texts).await?;
        for (sec, vec) in stale_sections.into_iter().zip(vectors.into_iter()) {
            let rec = SectionEmbeddingRecord {
                section_id: sec.section_id.clone(),
                document_id: sec.document_id.clone(),
                content_hash: sec.content_hash.clone(),
                model_id: active_emb_model.clone(),
                embedding: vec,
            };
            db.upsert_section_embedding(&rec)?;
            emb_map.insert(sec.section_id.clone(), rec);
        }
    }

    // 4. Score sections by cosine similarity (+ optional BM25 hybrid fusion)
    let bm25_hits = if mode == "hybrid" {
        bm25_search(trimmed, &sections, sections.len())
    } else {
        Vec::new()
    };
    let max_bm25 = bm25_hits
        .iter()
        .map(|r| r.score)
        .fold(0.0_f64, f64::max)
        .max(1e-9);
    let bm25_by_sec: HashMap<String, f64> = bm25_hits
        .into_iter()
        .filter_map(|r| r.section_id.map(|sid| (sid, r.score)))
        .collect();

    let mut results: Vec<SearchResultItem> = sections
        .iter()
        .map(|sec| {
            let sim = emb_map
                .get(&sec.section_id)
                .map(|rec| cosine_similarity(&hyde_vec, &rec.embedding))
                .unwrap_or(0.0);
            let raw_bm25 = bm25_by_sec.get(&sec.section_id).copied();
            let norm_bm25 = raw_bm25.map(|v| v / max_bm25).unwrap_or(0.0);
            let combined = if mode == "hybrid" {
                0.6 * sim.max(0.0) + 0.4 * norm_bm25
            } else {
                sim
            };

            SearchResultItem {
                document_id: sec.document_id.clone(),
                document_title: sec.document_title.clone(),
                section_id: Some(sec.section_id.clone()),
                heading_text: Some(sec.heading_text.clone()),
                snippet: sec.content_markdown.chars().take(180).collect(),
                score: combined,
                bm25_score: raw_bm25,
                semantic_score: Some(sim),
                method: mode.to_string(),
            }
        })
        .collect();

    results.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap_or(std::cmp::Ordering::Equal));
    results.truncate(25);

    Ok(SearchResponse {
        results,
        hyde_passage: Some(hyde_passage),
        newly_embedded_count,
    })
}

pub async fn suggest_section_links(
    db: &Database,
    settings: &AppSettings,
    workspace_id: Option<&str>,
    min_similarity: f64,
    top_k: usize,
) -> Result<Vec<SuggestedSectionLink>, String> {
    let docs = db.list_documents()?;
    let allowed_doc_ids: HashSet<String> = docs
        .into_iter()
        .filter(|d| workspace_id.map(|w| d.workspace_id.as_deref() == Some(w)).unwrap_or(true))
        .map(|d| d.id)
        .collect();

    let mut sections: Vec<SectionWithDocTitle> = db
        .list_all_sections_with_doc_title()?
        .into_iter()
        .filter(|s| allowed_doc_ids.contains(&s.document_id))
        .collect();

    if sections.len() < 2 {
        return Ok(Vec::new());
    }

    let descriptors = db.list_image_descriptors(None)?;
    enrich_sections_with_image_descriptors(&mut sections, &descriptors);

    let existing_embeddings = db.list_section_embeddings()?;
    let mut emb_map: HashMap<String, SectionEmbeddingRecord> = existing_embeddings
        .into_iter()
        .map(|e| (e.section_id.clone(), e))
        .collect();

    let active_emb_model = if settings.embedding_provider == "lm_studio" {
        format!("lm-studio/{}", settings.lm_studio_embedding_model.trim())
    } else {
        GEMINI_EMBEDDING_MODEL.to_string()
    };

    let stale_sections: Vec<&SectionWithDocTitle> = sections
        .iter()
        .filter(|sec| {
            !emb_map
                .get(&sec.section_id)
                .map(|e| {
                    e.content_hash == sec.content_hash
                        && e.model_id == active_emb_model
                        && !e.embedding.is_empty()
                })
                .unwrap_or(false)
        })
        .collect();

    if !stale_sections.is_empty() {
        let batch_texts: Vec<String> = stale_sections
            .iter()
            .map(|sec| format!("{}\n\n{}", sec.heading_text, sec.content_markdown))
            .collect();
        let (_, vectors) = embed_batch_with_provider(settings, &batch_texts).await?;
        for (sec, vec) in stale_sections.into_iter().zip(vectors.into_iter()) {
            let rec = SectionEmbeddingRecord {
                section_id: sec.section_id.clone(),
                document_id: sec.document_id.clone(),
                content_hash: sec.content_hash.clone(),
                model_id: active_emb_model.clone(),
                embedding: vec,
            };
            db.upsert_section_embedding(&rec)?;
            emb_map.insert(sec.section_id.clone(), rec);
        }
    }

    let existing_links = db.list_section_links(workspace_id)?;
    let mut linked_pairs: HashSet<(String, String)> = HashSet::new();
    for l in existing_links {
        linked_pairs.insert((l.source_section_id.clone(), l.target_section_id.clone()));
        linked_pairs.insert((l.target_section_id, l.source_section_id));
    }

    let candidates = find_candidate_links_from_embeddings(
        &sections,
        &emb_map,
        &linked_pairs,
        min_similarity,
        top_k,
    );
    Ok(candidates)
}

pub fn find_candidate_links_from_embeddings(
    sections: &[SectionWithDocTitle],
    emb_map: &HashMap<String, SectionEmbeddingRecord>,
    linked_pairs: &HashSet<(String, String)>,
    min_similarity: f64,
    top_k: usize,
) -> Vec<SuggestedSectionLink> {
    let mut candidates = Vec::new();
    for i in 0..sections.len() {
        for j in (i + 1)..sections.len() {
            let a = &sections[i];
            let b = &sections[j];
            if a.document_id == b.document_id {
                continue;
            }
            if linked_pairs.contains(&(a.section_id.clone(), b.section_id.clone())) {
                continue;
            }
            let (Some(ea), Some(eb)) = (emb_map.get(&a.section_id), emb_map.get(&b.section_id)) else {
                continue;
            };
            let sim = cosine_similarity(&ea.embedding, &eb.embedding);
            if sim >= min_similarity {
                candidates.push(SuggestedSectionLink {
                    source_section_id: a.section_id.clone(),
                    source_document_id: a.document_id.clone(),
                    source_document_title: a.document_title.clone(),
                    source_heading_text: a.heading_text.clone(),
                    target_section_id: b.section_id.clone(),
                    target_document_id: b.document_id.clone(),
                    target_document_title: b.document_title.clone(),
                    target_heading_text: b.heading_text.clone(),
                    similarity: sim,
                });
            }
        }
    }
    candidates.sort_by(|x, y| {
        y.similarity
            .partial_cmp(&x.similarity)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    candidates.truncate(top_k);
    candidates
}

pub fn enrich_sections_with_image_descriptors(
    sections: &mut [SectionWithDocTitle],
    descriptors: &[ImageDescriptorRecord],
) {
    for sec in sections.iter_mut() {
        let matching: Vec<&ImageDescriptorRecord> = descriptors
            .iter()
            .filter(|d| {
                d.document_id == sec.document_id
                    && (d.section_id.as_deref() == Some(sec.section_id.as_str())
                        || d.section_id.is_none())
            })
            .collect();
        if !matching.is_empty() {
            let mut extra = String::new();
            for img in matching {
                extra.push_str(&format!(
                    "\n[Image: {}] {}",
                    img.image_label, img.hidden_descriptor
                ));
            }
            sec.content_markdown.push_str(&extra);
            sec.content_hash = hash_text(&sec.content_markdown);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bm25_ranks_most_relevant_section_first() {
        let sections = vec![
            SectionWithDocTitle {
                section_id: "s1".into(),
                document_id: "d1".into(),
                document_title: "Energy Plan".into(),
                heading_text: "Executive Summary".into(),
                content_markdown: "Overview of municipal capital projects.".into(),
                content_hash: "h1".into(),
            },
            SectionWithDocTitle {
                section_id: "s2".into(),
                document_id: "d1".into(),
                document_title: "Energy Plan".into(),
                heading_text: "Acoustic & Fire Safety".into(),
                content_markdown: "Thermal runaway suppression and acoustic baffling near Oakridge Park.".into(),
                content_hash: "h2".into(),
            },
        ];

        let hits = bm25_search("acoustic thermal runaway", &sections, 10);
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].section_id.as_deref(), Some("s2"));
        assert!(hits[0].score > 0.0);
    }

    #[test]
    fn cosine_similarity_computes_expected_values() {
        assert!((cosine_similarity(&[1.0, 0.0], &[1.0, 0.0]) - 1.0).abs() < 1e-6);
        assert!((cosine_similarity(&[1.0, 0.0], &[0.0, 1.0]) - 0.0).abs() < 1e-6);
    }

    #[test]
    fn bm25_finds_section_via_hidden_image_descriptor() {
        let mut sections = vec![SectionWithDocTitle {
            section_id: "s1".into(),
            document_id: "d1".into(),
            document_title: "Site Plan".into(),
            heading_text: "Substation Layout".into(),
            content_markdown: "See site diagram below.".into(),
            content_hash: "h1".into(),
        }];
        let descriptors = vec![ImageDescriptorRecord {
            id: "img1".into(),
            document_id: "d1".into(),
            section_id: Some("s1".into()),
            image_label: "oakridge_schematic.png".into(),
            image_hash: "ih1".into(),
            hidden_descriptor: "Aerial schematic showing acoustic fence and transformer bays.".into(),
            model_id: Some("gemini-4-hydrogen".into()),
            created_at: "2026-12-15T00:00:00Z".into(),
        }];
        enrich_sections_with_image_descriptors(&mut sections, &descriptors);
        let hits = bm25_search("acoustic fence transformer bays", &sections, 10);
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].section_id.as_deref(), Some("s1"));
    }

    #[test]
    fn finds_candidate_section_links_across_documents() {
        let sections = vec![
            SectionWithDocTitle {
                section_id: "s1".into(),
                document_id: "d1".into(),
                document_title: "Proposal".into(),
                heading_text: "CapEx".into(),
                content_markdown: "£14.5M budget".into(),
                content_hash: "h1".into(),
            },
            SectionWithDocTitle {
                section_id: "s2".into(),
                document_id: "d2".into(),
                document_title: "Board Brief".into(),
                heading_text: "Funding".into(),
                content_markdown: "£14.5M allocation".into(),
                content_hash: "h2".into(),
            },
        ];
        let mut emb_map = HashMap::new();
        emb_map.insert(
            "s1".into(),
            SectionEmbeddingRecord {
                section_id: "s1".into(),
                document_id: "d1".into(),
                content_hash: "h1".into(),
                model_id: "text-embedding-004".into(),
                embedding: vec![0.9, 0.1],
            },
        );
        emb_map.insert(
            "s2".into(),
            SectionEmbeddingRecord {
                section_id: "s2".into(),
                document_id: "d2".into(),
                content_hash: "h2".into(),
                model_id: "text-embedding-004".into(),
                embedding: vec![0.88, 0.12],
            },
        );
        let suggested = find_candidate_links_from_embeddings(
            &sections,
            &emb_map,
            &HashSet::new(),
            0.8,
            10,
        );
        assert_eq!(suggested.len(), 1);
        assert!(suggested[0].similarity > 0.99);
    }
}
