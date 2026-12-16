use quick_xml::events::Event;
use quick_xml::Reader;
use std::io::Read;
use std::path::Path;
use uuid::Uuid;

use crate::models::{ImportedBlock, ImportedDocumentPreview};

pub fn parse_document_for_import(path: &Path) -> Result<ImportedDocumentPreview, String> {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let title = path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("Imported Document")
        .to_string();

    match ext.as_str() {
        "docx" => {
            let blocks = parse_docx_file(path)?;
            Ok(ImportedDocumentPreview {
                title,
                source_format: "docx".to_string(),
                blocks,
            })
        }
        "doc" | "html" | "htm" => {
            let bytes = std::fs::read(path).map_err(|e| e.to_string())?;
            let text = String::from_utf8_lossy(&bytes).to_string();
            let blocks = if text.contains("<html") || text.contains("<p") || text.contains("<h1") {
                parse_html_blocks(&text)
            } else {
                parse_plain_text_with_heuristics(&text)
            };
            Ok(ImportedDocumentPreview {
                title,
                source_format: ext,
                blocks,
            })
        }
        "md" | "markdown" => {
            let text = std::fs::read_to_string(path).map_err(|e| e.to_string())?;
            Ok(ImportedDocumentPreview {
                title,
                source_format: "markdown".to_string(),
                blocks: parse_markdown_blocks(&text),
            })
        }
        _ => {
            let text = std::fs::read_to_string(path).map_err(|e| e.to_string())?;
            Ok(ImportedDocumentPreview {
                title,
                source_format: "text".to_string(),
                blocks: parse_plain_text_with_heuristics(&text),
            })
        }
    }
}

fn parse_docx_file(path: &Path) -> Result<Vec<ImportedBlock>, String> {
    let file = std::fs::File::open(path).map_err(|e| e.to_string())?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| format!("Invalid .docx file: {}", e))?;
    let mut doc_xml = archive
        .by_name("word/document.xml")
        .map_err(|e| format!("Missing word/document.xml in .docx: {}", e))?;
    let mut xml_str = String::new();
    doc_xml.read_to_string(&mut xml_str).map_err(|e| e.to_string())?;

    let mut reader = Reader::from_str(&xml_str);
    reader.config_mut().trim_text(false);

    let mut paragraphs: Vec<(Option<String>, String)> = Vec::new();
    let mut in_p = false;
    let mut in_t = false;
    let mut current_style: Option<String> = None;
    let mut current_text = String::new();

    loop {
        match reader.read_event() {
            Ok(Event::Start(ref e)) => match e.name().as_ref() {
                b"w:p" => {
                    in_p = true;
                    current_style = None;
                    current_text.clear();
                }
                b"w:t" if in_p => {
                    in_t = true;
                }
                b"w:pStyle" if in_p => {
                    for attr in e.attributes().flatten() {
                        if attr.key.as_ref() == b"w:val" {
                            current_style = Some(String::from_utf8_lossy(&attr.value).to_string());
                        }
                    }
                }
                _ => {}
            },
            Ok(Event::Empty(ref e)) => match e.name().as_ref() {
                b"w:pStyle" if in_p => {
                    for attr in e.attributes().flatten() {
                        if attr.key.as_ref() == b"w:val" {
                            current_style = Some(String::from_utf8_lossy(&attr.value).to_string());
                        }
                    }
                }
                b"w:br" if in_p => current_text.push('\n'),
                _ => {}
            },
            Ok(Event::Text(ref e)) if in_t => {
                if let Ok(t) = e.unescape() {
                    current_text.push_str(&t);
                }
            }
            Ok(Event::End(ref e)) => match e.name().as_ref() {
                b"w:t" => in_t = false,
                b"w:p" => {
                    in_p = false;
                    let trimmed = current_text.trim().to_string();
                    if !trimmed.is_empty() {
                        paragraphs.push((current_style.clone(), trimmed));
                    }
                }
                _ => {}
            },
            Ok(Event::Eof) => break,
            Err(e) => return Err(format!("XML parse error in .docx: {}", e)),
            _ => {}
        }
    }

    let mut raw_items: Vec<(i64, String, String)> = Vec::new();
    for (style, text) in paragraphs {
        let style_level = style.as_deref().and_then(|s| {
            let lower = s.to_ascii_lowercase();
            if lower == "title" || lower == "heading1" || lower == "heading 1" {
                Some(1)
            } else if lower == "subtitle" || lower == "heading2" || lower == "heading 2" {
                Some(2)
            } else if lower == "heading3" || lower == "heading 3" {
                Some(3)
            } else if lower == "heading4" || lower == "heading 4" {
                Some(4)
            } else {
                None
            }
        });

        if let Some(lvl) = style_level {
            raw_items.push((lvl, text, "style".to_string()));
        } else if let Some(lvl) = detect_heuristic_heading_level(&text) {
            raw_items.push((lvl, text, "heuristic".to_string()));
        } else {
            raw_items.push((0, text, "body".to_string()));
        }
    }

    Ok(group_items_into_blocks(raw_items))
}

fn parse_html_blocks(html: &str) -> Vec<ImportedBlock> {
    let mut raw_items: Vec<(i64, String, String)> = Vec::new();
    // Lightweight tag-based extraction for Word HTML / .doc files
    let body = if let Some(start) = html.to_ascii_lowercase().find("<body") {
        if let Some(gt) = html[start..].find('>') {
            &html[start + gt + 1..]
        } else {
            html
        }
    } else {
        html
    };

    let mut cursor = body;
    while let Some(lt) = cursor.find('<') {
        let before = strip_html_entities(cursor[..lt].trim());
        if !before.is_empty() {
            if let Some(lvl) = detect_heuristic_heading_level(&before) {
                raw_items.push((lvl, before, "heuristic".to_string()));
            } else {
                raw_items.push((0, before, "body".to_string()));
            }
        }
        let rest = &cursor[lt + 1..];
        let Some(gt) = rest.find('>') else { break };
        let tag_full = rest[..gt].trim();
        let tag_name = tag_full
            .split_whitespace()
            .next()
            .unwrap_or("")
            .to_ascii_lowercase();
        cursor = &rest[gt + 1..];

        let heading_lvl = match tag_name.as_str() {
            "h1" => Some(1),
            "h2" => Some(2),
            "h3" => Some(3),
            "h4" => Some(4),
            "h5" => Some(5),
            "h6" => Some(6),
            _ => None,
        };

        if let Some(lvl) = heading_lvl {
            let close_tag = format!("</{}>", tag_name);
            if let Some(end_idx) = cursor.to_ascii_lowercase().find(&close_tag) {
                let inner = strip_tags(&cursor[..end_idx]);
                if !inner.is_empty() {
                    raw_items.push((lvl, inner, "style".to_string()));
                }
                cursor = &cursor[end_idx + close_tag.len()..];
            }
        } else if tag_name == "p" || tag_name == "li" {
            let close_tag = format!("</{}>", tag_name);
            if let Some(end_idx) = cursor.to_ascii_lowercase().find(&close_tag) {
                let inner = strip_tags(&cursor[..end_idx]);
                if !inner.is_empty() {
                    let prefix = if tag_name == "li" { "- " } else { "" };
                    let text = format!("{}{}", prefix, inner);
                    if tag_name == "p" {
                        if let Some(lvl) = detect_heuristic_heading_level(&text) {
                            raw_items.push((lvl, text, "heuristic".to_string()));
                        } else {
                            raw_items.push((0, text, "body".to_string()));
                        }
                    } else {
                        raw_items.push((0, text, "body".to_string()));
                    }
                }
                cursor = &cursor[end_idx + close_tag.len()..];
            }
        }
    }

    group_items_into_blocks(raw_items)
}

fn parse_markdown_blocks(md: &str) -> Vec<ImportedBlock> {
    let mut raw_items: Vec<(i64, String, String)> = Vec::new();
    let mut para_buf: Vec<String> = Vec::new();

    for line in md.lines() {
        let trimmed = line.trim();
        if let Some(lvl) = parse_md_heading_prefix(trimmed) {
            if !para_buf.is_empty() {
                raw_items.push((0, para_buf.join("\n"), "body".to_string()));
                para_buf.clear();
            }
            let heading_text = trimmed.trim_start_matches('#').trim().to_string();
            raw_items.push((lvl, heading_text, "markdown".to_string()));
        } else if trimmed.is_empty() {
            if !para_buf.is_empty() {
                raw_items.push((0, para_buf.join("\n"), "body".to_string()));
                para_buf.clear();
            }
        } else {
            para_buf.push(line.to_string());
        }
    }
    if !para_buf.is_empty() {
        raw_items.push((0, para_buf.join("\n"), "body".to_string()));
    }

    group_items_into_blocks(raw_items)
}

fn parse_plain_text_with_heuristics(text: &str) -> Vec<ImportedBlock> {
    let mut raw_items: Vec<(i64, String, String)> = Vec::new();
    let mut para_buf: Vec<String> = Vec::new();

    for line in text.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            if !para_buf.is_empty() {
                let p = para_buf.join(" ");
                if let Some(lvl) = detect_heuristic_heading_level(&p) {
                    raw_items.push((lvl, p, "heuristic".to_string()));
                } else {
                    raw_items.push((0, p, "body".to_string()));
                }
                para_buf.clear();
            }
        } else {
            para_buf.push(trimmed.to_string());
        }
    }
    if !para_buf.is_empty() {
        let p = para_buf.join(" ");
        if let Some(lvl) = detect_heuristic_heading_level(&p) {
            raw_items.push((lvl, p, "heuristic".to_string()));
        } else {
            raw_items.push((0, p, "body".to_string()));
        }
    }

    group_items_into_blocks(raw_items)
}

fn parse_md_heading_prefix(line: &str) -> Option<i64> {
    let hashes = line.chars().take_while(|&c| c == '#').count();
    if hashes >= 1 && hashes <= 6 && line.chars().nth(hashes) == Some(' ') {
        Some(hashes as i64)
    } else {
        None
    }
}

pub fn detect_heuristic_heading_level(text: &str) -> Option<i64> {
    let t = text.trim();
    if t.is_empty() || t.len() > 95 || t.ends_with('.') || t.ends_with('?') {
        return None;
    }
    // Numbered headings like "1. Introduction" or "2.1 Risk Assessment"
    let first_word = t.split_whitespace().next().unwrap_or("");
    if first_word.chars().all(|c| c.is_ascii_digit() || c == '.') && first_word.chars().any(|c| c.is_ascii_digit()) {
        let dots = first_word.trim_end_matches('.').matches('.').count();
        return Some((dots + 1).min(4) as i64);
    }
    // Short ALL-CAPS heading
    let letters: Vec<char> = t.chars().filter(|c| c.is_alphabetic()).collect();
    if letters.len() >= 4 && letters.iter().all(|c| c.is_uppercase()) {
        return Some(2);
    }
    None
}

fn group_items_into_blocks(raw_items: Vec<(i64, String, String)>) -> Vec<ImportedBlock> {
    let mut blocks: Vec<ImportedBlock> = Vec::new();
    let mut current: Option<ImportedBlock> = None;

    for (lvl, text, source) in raw_items {
        if lvl > 0 {
            if let Some(c) = current.take() {
                blocks.push(c);
            }
            current = Some(ImportedBlock {
                id: Uuid::new_v4().to_string(),
                heading_level: lvl,
                heading_text: text,
                body_markdown: String::new(),
                suggested_by: source,
            });
        } else if let Some(ref mut c) = current {
            if !c.body_markdown.is_empty() {
                c.body_markdown.push_str("\n\n");
            }
            c.body_markdown.push_str(&text);
        } else {
            current = Some(ImportedBlock {
                id: Uuid::new_v4().to_string(),
                heading_level: 0,
                heading_text: "Preamble".to_string(),
                body_markdown: text,
                suggested_by: "body".to_string(),
            });
        }
    }
    if let Some(c) = current {
        blocks.push(c);
    }
    blocks
}

fn strip_tags(s: &str) -> String {
    let mut out = String::new();
    let mut in_tag = false;
    for ch in s.chars() {
        match ch {
            '<' => in_tag = true,
            '>' => in_tag = false,
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    strip_html_entities(out.trim())
}

fn strip_html_entities(s: &str) -> String {
    s.replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&nbsp;", " ")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn heuristic_detects_numbered_and_uppercase_headings() {
        assert_eq!(detect_heuristic_heading_level("1. Executive Summary"), Some(1));
        assert_eq!(detect_heuristic_heading_level("2.1 Grid Stability"), Some(2));
        assert_eq!(detect_heuristic_heading_level("RISK ASSESSMENT"), Some(2));
        assert_eq!(
            detect_heuristic_heading_level("This is a normal sentence ending with a period."),
            None
        );
    }

    #[test]
    fn html_doc_importer_extracts_sections() {
        let html = "<html><body><h1>Overview</h1><p>First paragraph.</p><h2>Details</h2><p>Second paragraph.</p></body></html>";
        let blocks = parse_html_blocks(html);
        assert_eq!(blocks.len(), 2);
        assert_eq!(blocks[0].heading_level, 1);
        assert_eq!(blocks[0].heading_text, "Overview");
        assert_eq!(blocks[0].body_markdown, "First paragraph.");
        assert_eq!(blocks[1].heading_level, 2);
        assert_eq!(blocks[1].heading_text, "Details");
    }
}
