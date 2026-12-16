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
pub struct GeminiResponse {
    pub text: String,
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
struct ApiError {
    message: Option<String>,
    code: Option<i64>,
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
            _ => vec![model],
        };

        let mut errors = Vec::new();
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
                            return Ok(GeminiResponse { text });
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
                            tokio::time::sleep(Duration::from_millis(600 * (attempt + 1) as u64)).await;
                        } else if status.as_u16() == 404 {
                            errors.push(format!("Gemini HTTP 404 ({}): {}", current_model, text_body));
                            break;
                        } else {
                            return Err(format!("Gemini HTTP {}: {}", status, text_body));
                        }
                    }
                    Err(e) => {
                        if attempt == 1 {
                            errors.push(format!("Network error ({}): {}", current_model, e));
                        }
                        tokio::time::sleep(Duration::from_millis(600 * (attempt + 1) as u64)).await;
                    }
                }
            }
        }
        Err(errors.join(" | "))
    }
}
