use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GovernanceRoom {
    pub id: String,
    pub name: String,
    pub description: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DecisionRecord {
    pub id: String,
    pub room_id: String,
    pub template_type: String, // "daci" | "adr" | "capital_gate" | "pre_mortem" | "board_resolution"
    pub title: String,
    pub status: String, // "draft" | "deliberation" | "challenged" | "approved" | "deferred" | "superseded"
    pub owner: String,
    pub approver: String,
    pub decision_date: String,
    pub summary: String,
    pub context_markdown: String,
    pub options_json: String, // JSON array of DecisionOption
    pub dissent_markdown: String,
    pub final_decision_markdown: String,
    pub linked_editor_workspace_id: Option<String>,
    pub linked_editor_workspace_name: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DecisionChallenge {
    pub id: String,
    pub decision_id: String,
    pub challenge_type: String,
    pub severity: String,
    pub title: String,
    pub explanation: String,
    pub evidence_gap: Option<String>,
    pub status: String, // "open" | "saved" | "addressed" | "dismissed"
    pub model_id: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GovernanceMessage {
    pub id: String,
    pub decision_id: String,
    pub role: String,
    pub content: String,
    pub model_id: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EditorWorkspaceSummary {
    pub id: String,
    pub name: String,
    pub description: String,
    pub document_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EditorDocumentExcerpt {
    pub id: String,
    pub title: String,
    pub word_count: i64,
    pub content_markdown: String,
    pub editorial_objective: String,
    pub target_audience: String,
    pub sensitivities: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EditorWorkspaceContextBundle {
    pub workspace_id: String,
    pub workspace_name: String,
    pub documents: Vec<EditorDocumentExcerpt>,
    pub flagged_links_count: i64,
}

fn default_llm_provider() -> String {
    "gemini".to_string()
}
fn default_lm_studio_url() -> String {
    "http://localhost:1234/v1".to_string()
}
fn default_lm_studio_model() -> String {
    "local-model".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub gemini_model: String,
    pub temperature: f64,
    pub max_output_tokens: i64,
    pub editor_db_path: String,
    pub backup_directory: String,
    pub backup_retention_count: i64,
    pub auto_backup_on_exit: bool,
    #[serde(default = "default_llm_provider")]
    pub llm_provider: String,
    #[serde(default = "default_lm_studio_url")]
    pub lm_studio_base_url: String,
    #[serde(default = "default_lm_studio_model")]
    pub lm_studio_model: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupInfo {
    pub file_name: String,
    pub file_path: String,
    pub size_bytes: u64,
    pub created_at: String,
    pub integrity_ok: bool,
}
