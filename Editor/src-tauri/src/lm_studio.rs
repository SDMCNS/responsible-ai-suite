use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::time::Duration;

use crate::gemini::{GeminiResponse, GeminiUsage};

#[derive(Serialize)]
struct ChatCompletionBody<'a> {
    model: &'a str,
    messages: Vec<ChatMessage<'a>>,
    temperature: f64,
    max_tokens: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    response_format: Option<ResponseFormat<'a>>,
}

#[derive(Serialize)]
struct ChatMessage<'a> {
    role: &'a str,
    content: &'a str,
}

#[derive(Serialize)]
struct ResponseFormat<'a> {
    #[serde(rename = "type")]
    kind: &'a str,
}

#[derive(Deserialize)]
struct ChatCompletionResponse {
    choices: Option<Vec<ChatChoice>>,
    usage: Option<ChatUsage>,
    error: Option<LmError>,
}

#[derive(Deserialize)]
struct ChatChoice {
    message: Option<ChatChoiceMessage>,
}

#[derive(Deserialize)]
struct ChatChoiceMessage {
    content: Option<String>,
}

#[derive(Deserialize)]
struct ChatUsage {
    prompt_tokens: Option<i64>,
    completion_tokens: Option<i64>,
    total_tokens: Option<i64>,
}

#[derive(Deserialize)]
struct LmError {
    message: Option<String>,
}

#[derive(Serialize)]
struct EmbeddingRequest<'a> {
    model: &'a str,
    input: &'a [String],
}

#[derive(Deserialize)]
struct EmbeddingResponse {
    data: Option<Vec<EmbeddingData>>,
    error: Option<LmError>,
}

#[derive(Deserialize)]
struct EmbeddingData {
    index: usize,
    embedding: Vec<f32>,
}

#[derive(Deserialize)]
struct ModelsListResponse {
    data: Option<Vec<ModelEntry>>,
}

#[derive(Deserialize)]
struct ModelEntry {
    id: String,
}

pub struct LmStudioClient {
    http: Client,
}

impl LmStudioClient {
    pub fn new() -> Result<Self, String> {
        let http = Client::builder()
            .timeout(Duration::from_secs(120))
            .build()
            .map_err(|e| e.to_string())?;
        Ok(Self { http })
    }

    pub async fn list_models(&self, base_url: &str) -> Result<Vec<String>, String> {
        let url = format!("{}/models", base_url.trim_end_matches('/'));
        let resp = self
            .http
            .get(&url)
            .send()
            .await
            .map_err(|e| format!("Could not connect to LM Studio at {}: {}", url, e))?;
        let status = resp.status();
        let body = resp.text().await.unwrap_or_default();
        if !status.is_success() {
            return Err(format!("LM Studio HTTP {}: {}", status, body));
        }
        let parsed: ModelsListResponse =
            serde_json::from_str(&body).map_err(|e| format!("Invalid LM Studio models JSON: {}", e))?;
        Ok(parsed
            .data
            .unwrap_or_default()
            .into_iter()
            .map(|m| m.id)
            .collect())
    }

    pub async fn chat_completion(
        &self,
        base_url: &str,
        model_id: &str,
        temperature: f64,
        max_tokens: i64,
        json_mode: bool,
        system_prompt: &str,
        conversation_turns: Vec<(&str, &str)>,
    ) -> Result<GeminiResponse, String> {
        let url = format!("{}/chat/completions", base_url.trim_end_matches('/'));
        let mut messages = vec![ChatMessage {
            role: "system",
            content: system_prompt,
        }];
        for (role, text) in conversation_turns {
            let mapped_role = if role == "model" { "assistant" } else { role };
            messages.push(ChatMessage {
                role: mapped_role,
                content: text,
            });
        }

        let body = ChatCompletionBody {
            model: model_id.trim(),
            messages,
            temperature,
            max_tokens,
            response_format: if json_mode {
                Some(ResponseFormat { kind: "json_object" })
            } else {
                None
            },
        };

        let resp = self
            .http
            .post(&url)
            .header("Content-Type", "application/json")
            .json(&body)
            .send()
            .await
            .map_err(|e| format!("Network error contacting LM Studio at {}: {}", url, e))?;

        let status = resp.status();
        let text_body = resp.text().await.unwrap_or_default();
        if !status.is_success() {
            // Some local models in LM Studio reject response_format=json_object; retry without it
            if json_mode && status.as_u16() == 400 {
                let fallback_body = ChatCompletionBody {
                    model: model_id.trim(),
                    messages: body.messages,
                    temperature,
                    max_tokens,
                    response_format: None,
                };
                let retry = self
                    .http
                    .post(&url)
                    .header("Content-Type", "application/json")
                    .json(&fallback_body)
                    .send()
                    .await
                    .map_err(|e| format!("Network error contacting LM Studio: {}", e))?;
                let r_status = retry.status();
                let r_body = retry.text().await.unwrap_or_default();
                if r_status.is_success() {
                    return parse_chat_response(&r_body);
                }
                return Err(format!("LM Studio HTTP {}: {}", r_status, r_body));
            }
            return Err(format!("LM Studio HTTP {}: {}", status, text_body));
        }

        parse_chat_response(&text_body)
    }

    pub async fn embed_texts_batch(
        &self,
        base_url: &str,
        embedding_model: &str,
        texts: &[String],
    ) -> Result<Vec<Vec<f32>>, String> {
        if texts.is_empty() {
            return Ok(Vec::new());
        }
        let url = format!("{}/embeddings", base_url.trim_end_matches('/'));
        let body = EmbeddingRequest {
            model: embedding_model.trim(),
            input: texts,
        };

        let resp = self
            .http
            .post(&url)
            .header("Content-Type", "application/json")
            .json(&body)
            .send()
            .await
            .map_err(|e| format!("Network error contacting LM Studio embeddings at {}: {}", url, e))?;

        let status = resp.status();
        let text_body = resp.text().await.unwrap_or_default();
        if !status.is_success() {
            return Err(format!("LM Studio Embeddings HTTP {}: {}", status, text_body));
        }
        let parsed: EmbeddingResponse = serde_json::from_str(&text_body)
            .map_err(|e| format!("Failed to parse LM Studio embeddings: {}", e))?;
        if let Some(err) = parsed.error {
            return Err(format!(
                "LM Studio Embedding error: {}",
                err.message.unwrap_or_else(|| "Unknown error".to_string())
            ));
        }
        let mut items = parsed
            .data
            .ok_or_else(|| "LM Studio returned empty embeddings.".to_string())?;
        items.sort_by_key(|d| d.index);
        Ok(items.into_iter().map(|d| d.embedding).collect())
    }
}

fn parse_chat_response(text_body: &str) -> Result<GeminiResponse, String> {
    let parsed: ChatCompletionResponse = serde_json::from_str(text_body)
        .map_err(|e| format!("Failed to parse LM Studio response: {}", e))?;
    if let Some(err) = parsed.error {
        return Err(format!(
            "LM Studio error: {}",
            err.message.unwrap_or_else(|| "Unknown error".to_string())
        ));
    }
    let text = parsed
        .choices
        .and_then(|mut c| c.pop())
        .and_then(|c| c.message)
        .and_then(|m| m.content)
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "LM Studio returned an empty response.".to_string())?;
    let usage = if let Some(u) = parsed.usage {
        GeminiUsage {
            prompt_tokens: u.prompt_tokens,
            completion_tokens: u.completion_tokens,
            total_tokens: u.total_tokens,
        }
    } else {
        GeminiUsage {
            prompt_tokens: None,
            completion_tokens: None,
            total_tokens: None,
        }
    };
    Ok(GeminiResponse { text, usage })
}
