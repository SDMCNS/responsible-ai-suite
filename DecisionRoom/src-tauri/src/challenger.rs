use chrono::Utc;
use serde::Deserialize;
use std::path::Path;
use uuid::Uuid;

use crate::db::Database;
use crate::editor_bridge;
use crate::gemini::{GeminiClient, GeminiRequestConfig};
use crate::lm_studio::LmStudioClient;
use crate::models::{
    AppSettings, DecisionChallenge, DecisionRecord, EditorWorkspaceContextBundle,
    GovernanceMessage,
};
use crate::security;

#[derive(Debug, Deserialize)]
struct RawChallengeResponse {
    #[serde(default)]
    challenges: Vec<serde_json::Value>,
}

#[derive(Debug, Deserialize)]
struct RawChallenge {
    #[serde(default = "default_sev")]
    severity: String,
    #[serde(default)]
    title: String,
    #[serde(default)]
    explanation: String,
    #[serde(default)]
    evidence_gap: Option<String>,
}

fn default_sev() -> String {
    "moderate".to_string()
}

fn parse_raw_challenge(v: serde_json::Value) -> Option<RawChallenge> {
    match v {
        serde_json::Value::String(s) => {
            let t = s.trim().to_string();
            if t.is_empty() {
                None
            } else {
                Some(RawChallenge {
                    severity: default_sev(),
                    title: "Governance Challenge".to_string(),
                    explanation: t,
                    evidence_gap: None,
                })
            }
        }
        other => serde_json::from_value::<RawChallenge>(other).ok(),
    }
}

pub async fn run_governance_challenge(
    db: &Database,
    settings: &AppSettings,
    decision: &DecisionRecord,
    challenge_type: &str,
) -> Result<Vec<DecisionChallenge>, String> {
    let editor_ctx: Option<EditorWorkspaceContextBundle> = decision
        .linked_editor_workspace_id
        .as_deref()
        .and_then(|ws_id| {
            editor_bridge::load_editor_workspace_context(Path::new(&settings.editor_db_path), ws_id).ok()
        });

    let mode_instruction = match challenge_type {
        "pre_mortem" => "PRE-MORTEM ANALYSIS: Assume this decision was approved and failed badly 18 months later. Identify the 3-5 most plausible failure modes, unstated dependencies, and early warning signals.",
        "assumption_audit" => "ASSUMPTION & BLIND-SPOT AUDIT: Identify hidden assumptions, optimism bias, single-point-of-failure timelines, and missing stakeholder perspectives.",
        "option_stress_test" => "OPTION STRESS-TEST: Evaluate the Considered Options against constraints, budget ceilings, and risks. Highlight trade-offs without choosing or voting for the human.",
        "dissent_audit" => "DISSENT & MINORITY-VIEW AUDIT: Check whether counter-arguments and minority concerns are fairly represented in the Dissent section. Flag any smoothed-over objections.",
        "commitment_check" => "COMMITMENT & CONSISTENCY CHECK: Compare this decision against the linked Editor project documents. Flag contradictions, unbudgeted commitments, or unresolved cross-document links.",
        _ => "GENERAL GOVERNANCE CHALLENGE: Provide constructive, intellectually honest scrutiny.",
    };

    let system_prompt = format!(
        "You are an independent Governance Auditor and Challenger in Responsible.ai DecisionRoom.
ETHOS & RULES:
1. The human remains the decision-maker. NEVER vote, rank a winning option, or dictate the final decision.
2. Be intellectually honest, constructive, and specific. Do not manufacture fake objections if a section is genuinely sound.
3. Never invent facts, figures, or policy citations. Flag missing evidence as an evidence_gap.
4. {}
5. Respond ONLY with valid JSON:
{{
  \"challenges\": [
    {{
      \"severity\": \"info|minor|moderate|major\",
      \"title\": \"Short challenge heading\",
      \"explanation\": \"Detailed governance critique\",
      \"evidence_gap\": \"Missing evidence or verification needed (or null)\"
    }}
  ]
}}",
        mode_instruction
    );

    let mut user_prompt = format!(
        "DECISION RECORD: {}\nTemplate: {}\nStatus: {}\nOwner: {} | Approver: {}\nSummary: {}\n\nContext:\n{}\n\nOptions Considered:\n{}\n\nDissent & Minority Views:\n{}\n",
        decision.title,
        decision.template_type,
        decision.status,
        decision.owner,
        decision.approver,
        decision.summary,
        decision.context_markdown,
        decision.options_json,
        decision.dissent_markdown
    );

    if let Some(ectx) = editor_ctx {
        user_prompt.push_str(&format!(
            "\n<LINKED_EDITOR_PROJECT_CONTEXT workspace=\"{}\" flagged_section_links=\"{}\">\n",
            ectx.workspace_name, ectx.flagged_links_count
        ));
        for doc in ectx.documents {
            let excerpt: String = doc.content_markdown.chars().take(3500).collect();
            user_prompt.push_str(&format!(
                "--- Document: {} (Objective: {}, Audience: {}, Sensitivities: {}) ---\n{}\n",
                doc.title, doc.editorial_objective, doc.target_audience, doc.sensitivities, excerpt
            ));
        }
        user_prompt.push_str("</LINKED_EDITOR_PROJECT_CONTEXT>\n");
    }

    let use_lm_studio = settings.llm_provider == "lm_studio";
    let model_label = if use_lm_studio {
        format!("lm-studio/{}", settings.lm_studio_model)
    } else {
        settings.gemini_model.clone()
    };

    let resp = if use_lm_studio {
        let lm = LmStudioClient::new()?;
        lm.chat_completion(
            &settings.lm_studio_base_url,
            &settings.lm_studio_model,
            settings.temperature,
            settings.max_output_tokens,
            true,
            &system_prompt,
            vec![("user", &user_prompt)],
        )
        .await?
    } else {
        let api_key = security::get_gemini_api_key()
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "Gemini API key is not configured.".to_string())?;
        let client = GeminiClient::new()?;
        let cfg = GeminiRequestConfig {
            model_id: settings.gemini_model.clone(),
            temperature: settings.temperature,
            max_output_tokens: settings.max_output_tokens,
            json_mode: true,
        };
        client
            .generate_content(&api_key, &cfg, &system_prompt, vec![("user", &user_prompt)])
            .await?
    };

    let trimmed = resp.text.trim();
    let json_slice = match (trimmed.find('{'), trimmed.rfind('}')) {
        (Some(s), Some(e)) if e >= s => &trimmed[s..=e],
        _ => trimmed,
    };
    let parsed: RawChallengeResponse = serde_json::from_str(json_slice)
        .map_err(|e| format!("Invalid AI JSON response: {} | Raw: {}", e, json_slice))?;

    let now = Utc::now().to_rfc3339();
    let records: Vec<DecisionChallenge> = parsed
        .challenges
        .into_iter()
        .filter_map(parse_raw_challenge)
        .map(|c| DecisionChallenge {
            id: Uuid::new_v4().to_string(),
            decision_id: decision.id.clone(),
            challenge_type: challenge_type.to_string(),
            severity: c.severity,
            title: c.title,
            explanation: c.explanation,
            evidence_gap: c.evidence_gap,
            status: "open".to_string(),
            model_id: model_label.clone(),
            created_at: now.clone(),
        })
        .collect();

    db.insert_challenges(&decision.id, &records)?;
    Ok(records)
}

pub async fn send_governance_message(
    db: &Database,
    settings: &AppSettings,
    decision: &DecisionRecord,
    user_message: &str,
) -> Result<GovernanceMessage, String> {
    let user_rec = GovernanceMessage {
        id: Uuid::new_v4().to_string(),
        decision_id: decision.id.clone(),
        role: "user".to_string(),
        content: user_message.to_string(),
        model_id: None,
        created_at: Utc::now().to_rfc3339(),
    };
    db.add_message(&user_rec)?;

    let history = db.list_messages(&decision.id)?;
    let system_prompt = format!(
        "You are a governance sounding board for decision '{}'. Help the decision-maker stress-test reasoning, risks, and dissent. Never make the decision for them.",
        decision.title
    );

    let mut turns: Vec<(&str, String)> = Vec::new();
    for m in history.iter().rev().take(10).collect::<Vec<_>>().into_iter().rev() {
        turns.push((if m.role == "user" { "user" } else { "model" }, m.content.clone()));
    }
    let turn_refs: Vec<(&str, &str)> = turns.iter().map(|(r, t)| (*r, t.as_str())).collect();

    let use_lm_studio = settings.llm_provider == "lm_studio";
    let model_label = if use_lm_studio {
        format!("lm-studio/{}", settings.lm_studio_model)
    } else {
        settings.gemini_model.clone()
    };

    let resp = if use_lm_studio {
        let lm = LmStudioClient::new()?;
        lm.chat_completion(
            &settings.lm_studio_base_url,
            &settings.lm_studio_model,
            settings.temperature,
            settings.max_output_tokens,
            false,
            &system_prompt,
            turn_refs,
        )
        .await?
    } else {
        let api_key = security::get_gemini_api_key()
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "Gemini API key is not configured.".to_string())?;
        let client = GeminiClient::new()?;
        let cfg = GeminiRequestConfig {
            model_id: settings.gemini_model.clone(),
            temperature: settings.temperature,
            max_output_tokens: settings.max_output_tokens,
            json_mode: false,
        };
        client
            .generate_content(&api_key, &cfg, &system_prompt, turn_refs)
            .await?
    };

    let assistant_rec = GovernanceMessage {
        id: Uuid::new_v4().to_string(),
        decision_id: decision.id.clone(),
        role: "assistant".to_string(),
        content: resp.text,
        model_id: Some(model_label),
        created_at: Utc::now().to_rfc3339(),
    };
    db.add_message(&assistant_rec)?;
    Ok(assistant_rec)
}
