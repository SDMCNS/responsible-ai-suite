use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::time::Duration;

#[derive(Debug, Clone)]
pub struct GeminiRequestConfig {
    pub model_id: String,
    pub temperature: f64,
    pub max_output_tokens: i64,
    pub json_mode: bool,
}

#[derive(Debug, Clone)]
pub struct GeminiUsage {
    pub prompt_tokens: Option<i64>,
    pub completion_tokens: Option<i64>,
    pub total_tokens: Option<i64>,
}

#[derive(Debug, Clone)]
pub struct GeminiResponse {
    pub text: String,
    pub usage: GeminiUsage,
}

#[derive(Serialize)]
struct GenerateContentBody<'a> {
    #[serde(rename = "systemInstruction")]
    system_instruction: SystemInstruction<'a>,
    contents: Vec<ContentPart<'a>>,
    #[serde(rename = "generationConfig")]
    generation_config: GenerationConfig<'a>,
}

#[derive(Serialize)]
struct SystemInstruction<'a> {
    parts: Vec<TextPart<'a>>,
}

#[derive(Serialize)]
struct ContentPart<'a> {
    role: &'a str,
    parts: Vec<TextPart<'a>>,
}

#[derive(Serialize)]
struct TextPart<'a> {
    text: &'a str,
}

#[derive(Serialize)]
struct GenerationConfig<'a> {
    temperature: f64,
    #[serde(rename = "maxOutputTokens")]
    max_output_tokens: i64,
    #[serde(rename = "responseMimeType", skip_serializing_if = "Option::is_none")]
    response_mime_type: Option<&'a str>,
}

#[derive(Deserialize)]
struct ApiResponse {
    candidates: Option<Vec<ApiCandidate>>,
    #[serde(rename = "usageMetadata")]
    usage_metadata: Option<ApiUsageMetadata>,
    error: Option<ApiError>,
}

#[derive(Deserialize)]
struct ApiCandidate {
    content: Option<ApiContent>,
}

#[derive(Deserialize)]
struct ApiContent {
    parts: Option<Vec<ApiPart>>,
}

#[derive(Deserialize)]
struct ApiPart {
    text: Option<String>,
    #[serde(default)]
    thought: Option<bool>,
}

#[derive(Deserialize)]
struct ApiUsageMetadata {
    #[serde(rename = "promptTokenCount")]
    prompt_token_count: Option<i64>,
    #[serde(rename = "candidatesTokenCount")]
    candidates_token_count: Option<i64>,
    #[serde(rename = "totalTokenCount")]
    total_token_count: Option<i64>,
}

#[derive(Deserialize)]
struct ApiError {
    message: Option<String>,
    code: Option<i64>,
}

#[derive(Serialize)]
struct EmbedContentBody<'a> {
    content: EmbedContent<'a>,
}

#[derive(Serialize)]
struct BatchEmbedBody<'a> {
    requests: Vec<BatchEmbedRequest<'a>>,
}

#[derive(Serialize)]
struct BatchEmbedRequest<'a> {
    model: String,
    content: EmbedContent<'a>,
}

#[derive(Serialize)]
struct EmbedContent<'a> {
    parts: Vec<TextPart<'a>>,
}

#[derive(Deserialize)]
struct EmbedResponse {
    embedding: Option<EmbedValues>,
    error: Option<ApiError>,
}

#[derive(Deserialize)]
struct BatchEmbedResponse {
    embeddings: Option<Vec<EmbedValues>>,
    error: Option<ApiError>,
}

#[derive(Deserialize)]
struct EmbedValues {
    values: Vec<f32>,
}

#[derive(Serialize)]
struct MultimodalBody<'a> {
    contents: Vec<MultimodalContent<'a>>,
}

#[derive(Serialize)]
struct MultimodalContent<'a> {
    role: &'a str,
    parts: Vec<MultimodalPart<'a>>,
}

#[derive(Serialize)]
#[serde(untagged)]
enum MultimodalPart<'a> {
    Text { text: &'a str },
    InlineData {
        #[serde(rename = "inlineData")]
        inline_data: InlineData<'a>,
    },
}

#[derive(Serialize)]
struct InlineData<'a> {
    #[serde(rename = "mimeType")]
    mime_type: &'a str,
    data: &'a str,
}

pub struct GeminiClient {
    http: Client,
}

impl GeminiClient {
    pub fn new() -> Result<Self, String> {
        let http = Client::builder()
            .timeout(Duration::from_secs(20))
            .build()
            .map_err(|e| e.to_string())?;
        Ok(Self { http })
    }

    pub async fn generate_content(
        &self,
        api_key: &str,
        config: &GeminiRequestConfig,
        system_prompt: &str,
        conversation_turns: Vec<(&str, &str)>,
    ) -> Result<GeminiResponse, String> {
        let model = config.model_id.trim();
        if model.is_empty() {
            return Err("Gemini model identifier is not configured.".to_string());
        }

        let contents: Vec<ContentPart<'_>> = conversation_turns
            .into_iter()
            .map(|(role, text)| ContentPart {
                role,
                parts: vec![TextPart { text }],
            })
            .collect();

        let body = GenerateContentBody {
            system_instruction: SystemInstruction {
                parts: vec![TextPart { text: system_prompt }],
            },
            contents,
            generation_config: GenerationConfig {
                temperature: config.temperature,
                max_output_tokens: config.max_output_tokens,
                response_mime_type: if config.json_mode {
                    Some("application/json")
                } else {
                    None
                },
            },
        };

        let fallback_models: Vec<&str> = match model {
            "gemini-4-hydrogen" => vec![
                "gemini-4-hydrogen",
                "gemini-3.5-flash-lite",
                "gemini-4-neon",
                "gemini-4-carbon",
            ],
            "gemini-3.5-flash-lite" => vec!["gemini-3.5-flash-lite", "gemini-4-hydrogen"],
            "gemini-4-neon" => vec![
                "gemini-4-neon",
                "gemini-4-hydrogen",
                "gemini-3.5-flash-lite",
            ],
            "gemini-4-carbon" => vec![
                "gemini-4-carbon",
                "gemini-4-hydrogen",
                "gemini-3.5-flash-lite",
            ],
            _ => vec![model],
        };

        let mut errors: Vec<String> = Vec::new();
        for current_model in fallback_models {
            let url = format!(
                "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent",
                current_model
            );
            for attempt in 0..2 {
                let resp = self
                    .http
                    .post(&url)
                    .header("x-goog-api-key", api_key)
                    .header("Content-Type", "application/json")
                    .json(&body)
                    .send()
                    .await;

                match resp {
                    Ok(r) => {
                        let status = r.status();
                        let text_body = r.text().await.unwrap_or_default();
                        if status.is_success() {
                            let parsed: ApiResponse = serde_json::from_str(&text_body)
                                .map_err(|e| format!("Failed to parse Gemini response: {}", e))?;
                            if let Some(err) = parsed.error {
                                return Err(format!(
                                    "Gemini API error ({}): {}",
                                    err.code.unwrap_or(0),
                                    err.message.unwrap_or_else(|| "Unknown error".to_string())
                                ));
                            }
                            let text = parsed
                                .candidates
                                .and_then(|mut c| c.pop())
                                .and_then(|c| c.content)
                                .and_then(|c| c.parts)
                                .map(|parts| {
                                    parts
                                        .into_iter()
                                        .filter(|p| p.thought != Some(true))
                                        .filter_map(|p| p.text)
                                        .collect::<Vec<String>>()
                                        .join("")
                                })
                                .filter(|s| !s.trim().is_empty())
                                .ok_or_else(|| "Gemini returned an empty response.".to_string())?;

                            let usage = if let Some(u) = parsed.usage_metadata {
                                GeminiUsage {
                                    prompt_tokens: u.prompt_token_count,
                                    completion_tokens: u.candidates_token_count,
                                    total_tokens: u.total_token_count,
                                }
                            } else {
                                GeminiUsage {
                                    prompt_tokens: None,
                                    completion_tokens: None,
                                    total_tokens: None,
                                }
                            };

                            return Ok(GeminiResponse { text, usage });
                        } else if status.as_u16() == 429 || status.is_server_error() {
                            let msg = format!(
                                "Gemini transient HTTP {} ({}): {}",
                                status, current_model, text_body
                            );
                            if text_body.contains("limit: 0") || text_body.contains("PerDay") {
                                errors.push(msg);
                                break;
                            }
                            if attempt == 1 {
                                errors.push(msg);
                            }
                            tokio::time::sleep(Duration::from_millis(600 * (attempt + 1) as u64))
                                .await;
                            continue;
                        } else if status.as_u16() == 404 {
                            errors.push(format!(
                                "Gemini HTTP 404 ({}): {}",
                                current_model, text_body
                            ));
                            break;
                        } else {
                            return Err(format!("Gemini HTTP {}: {}", status, text_body));
                        }
                    }
                    Err(e) => {
                        let msg = format!("Network error contacting Gemini ({}): {}", current_model, e);
                        if attempt == 1 {
                            errors.push(msg);
                        }
                        tokio::time::sleep(Duration::from_millis(600 * (attempt + 1) as u64)).await;
                    }
                }
            }
        }

        Err(errors.join(" | "))
    }

    pub async fn embed_text(
        &self,
        api_key: &str,
        embedding_model: &str,
        text: &str,
    ) -> Result<Vec<f32>, String> {
        let url = format!(
            "https://generativelanguage.googleapis.com/v1beta/models/{}:embedContent",
            embedding_model.trim()
        );
        let body = EmbedContentBody {
            content: EmbedContent {
                parts: vec![TextPart { text }],
            },
        };

        let resp = self
            .http
            .post(&url)
            .header("x-goog-api-key", api_key)
            .header("Content-Type", "application/json")
            .json(&body)
            .send()
            .await
            .map_err(|e| format!("Network error contacting Gemini Embeddings: {}", e))?;

        let status = resp.status();
        let text_body = resp.text().await.unwrap_or_default();
        if !status.is_success() {
            return Err(format!("Gemini Embeddings HTTP {}: {}", status, text_body));
        }
        let parsed: EmbedResponse = serde_json::from_str(&text_body)
            .map_err(|e| format!("Failed to parse Gemini Embedding response: {}", e))?;
        if let Some(err) = parsed.error {
            return Err(format!(
                "Gemini Embedding error ({}): {}",
                err.code.unwrap_or(0),
                err.message.unwrap_or_else(|| "Unknown error".to_string())
            ));
        }
        parsed
            .embedding
            .map(|e| e.values)
            .ok_or_else(|| "Gemini returned an empty embedding.".to_string())
    }

    pub async fn embed_texts_batch(
        &self,
        api_key: &str,
        embedding_model: &str,
        texts: &[String],
    ) -> Result<Vec<Vec<f32>>, String> {
        if texts.is_empty() {
            return Ok(Vec::new());
        }
        let model_clean = embedding_model.trim();
        let url = format!(
            "https://generativelanguage.googleapis.com/v1beta/models/{}:batchEmbedContents",
            model_clean
        );
        let model_path = format!("models/{}", model_clean);
        let mut all_vectors = Vec::with_capacity(texts.len());

        // Gemini batchEmbedContents supports up to 100 requests per call
        for chunk in texts.chunks(100) {
            let body = BatchEmbedBody {
                requests: chunk
                    .iter()
                    .map(|t| BatchEmbedRequest {
                        model: model_path.clone(),
                        content: EmbedContent {
                            parts: vec![TextPart { text: t.as_str() }],
                        },
                    })
                    .collect(),
            };

            let resp = self
                .http
                .post(&url)
                .header("x-goog-api-key", api_key)
                .header("Content-Type", "application/json")
                .json(&body)
                .send()
                .await
                .map_err(|e| format!("Network error contacting Gemini Batch Embeddings: {}", e))?;

            let status = resp.status();
            let text_body = resp.text().await.unwrap_or_default();
            if !status.is_success() {
                return Err(format!(
                    "Gemini Batch Embeddings HTTP {}: {}",
                    status, text_body
                ));
            }
            let parsed: BatchEmbedResponse = serde_json::from_str(&text_body)
                .map_err(|e| format!("Failed to parse Gemini Batch Embedding response: {}", e))?;
            if let Some(err) = parsed.error {
                return Err(format!(
                    "Gemini Batch Embedding error ({}): {}",
                    err.code.unwrap_or(0),
                    err.message.unwrap_or_else(|| "Unknown error".to_string())
                ));
            }
            let embs = parsed
                .embeddings
                .ok_or_else(|| "Gemini returned empty batch embeddings.".to_string())?;
            for e in embs {
                all_vectors.push(e.values);
            }
        }
        Ok(all_vectors)
    }

    pub async fn analyze_image(
        &self,
        api_key: &str,
        model_id: &str,
        mime_type: &str,
        base64_data: &str,
        prompt: &str,
    ) -> Result<String, String> {
        let url = format!(
            "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent",
            model_id.trim()
        );
        let body = MultimodalBody {
            contents: vec![MultimodalContent {
                role: "user",
                parts: vec![
                    MultimodalPart::InlineData {
                        inline_data: InlineData {
                            mime_type,
                            data: base64_data,
                        },
                    },
                    MultimodalPart::Text { text: prompt },
                ],
            }],
        };

        let resp = self
            .http
            .post(&url)
            .header("x-goog-api-key", api_key)
            .header("Content-Type", "application/json")
            .json(&body)
            .send()
            .await
            .map_err(|e| format!("Network error contacting Gemini Vision: {}", e))?;

        let status = resp.status();
        let text_body = resp.text().await.unwrap_or_default();
        if !status.is_success() {
            return Err(format!("Gemini Vision HTTP {}: {}", status, text_body));
        }

        let parsed: ApiResponse = serde_json::from_str(&text_body)
            .map_err(|e| format!("Failed to parse Gemini Vision response: {}", e))?;
        if let Some(err) = parsed.error {
            return Err(format!(
                "Gemini Vision error ({}): {}",
                err.code.unwrap_or(0),
                err.message.unwrap_or_else(|| "Unknown error".to_string())
            ));
        }

        parsed
            .candidates
            .and_then(|mut c| c.pop())
            .and_then(|c| c.content)
            .and_then(|c| c.parts)
            .and_then(|mut p| p.pop())
            .and_then(|p| p.text)
            .ok_or_else(|| "Gemini Vision returned an empty description.".to_string())
    }
}
