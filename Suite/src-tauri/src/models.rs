use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UnifiedProject {
    pub id: String,
    pub name: String,
    pub description: String,
    pub project_manager: String,
    pub sponsor: String,
    pub baseline_budget: f64,
    pub contingency_reserve_pct: f64,
    pub start_date: String,
    pub target_end_date: String,
    pub last_active_mode: String, // "editor" | "decision" | "workflow"
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProjectOverview {
    pub project: UnifiedProject,
    pub doc_count: i64,
    pub open_editor_items: i64,
    pub decision_count: i64,
    pub challenged_decisions: i64,
    pub deliverable_count: i64,
    pub task_count: i64,
    pub avg_progress_pct: i64,
    pub open_high_risks: i64,
    pub open_pm_challenges: i64,
}

// --- Editor Domain ---

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SuiteDocument {
    pub id: String,
    pub project_id: String,
    pub title: String,
    pub content_markdown: String,
    pub objective: String,
    pub audience: String,
    pub alignment_notes: String,
    pub word_count: i64,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SuiteSectionLink {
    pub id: String,
    pub project_id: String,
    pub source_doc_id: String,
    pub source_heading: String,
    pub target_doc_id: String,
    pub target_heading: String,
    pub reason: String,
    pub needs_review: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EditorReviewItem {
    pub id: String,
    pub project_id: String,
    pub document_id: String,
    pub operation_type: String, // "critical" | "tone_audience" | "alignment" | "alternative_wording" | "assertions"
    pub section_heading: String,
    pub severity: String, // "minor" | "moderate" | "major"
    pub title: String,
    pub explanation: String,
    pub original_text: String,
    pub suggested_text: String,
    pub status: String, // "open" | "saved" | "resolved" | "dismissed"
    pub model_id: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EditorMessage {
    pub id: String,
    pub project_id: String,
    pub document_id: String,
    pub role: String,
    pub content: String,
    pub model_id: String,
    pub created_at: String,
}

// --- DecisionRoom Domain ---

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DecisionRecord {
    pub id: String,
    pub project_id: String,
    pub template_type: String,
    pub title: String,
    pub status: String, // "draft" | "deliberation" | "challenged" | "approved" | "deferred" | "superseded"
    pub owner: String,
    pub approver: String,
    pub decision_date: String,
    pub summary: String,
    pub context_markdown: String,
    pub options_json: String,
    pub dissent_markdown: String,
    pub final_decision_markdown: String,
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
    pub evidence_gap: String,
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
    pub model_id: String,
    pub created_at: String,
}

// --- WorkFlow Domain ---

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PmpDeliverable {
    pub id: String,
    pub project_id: String,
    pub phase: String, // "initiating" | "planning" | "executing" | "monitoring_controlling" | "closing"
    pub title: String,
    pub owner: String,
    pub status: String,
    pub due_date: String,
    pub constraints_notes: String,
    pub content_markdown: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScheduleTask {
    pub id: String,
    pub project_id: String,
    pub wbs_code: String,
    pub title: String,
    pub phase: String,
    pub owner_role: String,
    pub duration_days: i64,
    pub start_date: String,
    pub end_date: String,
    pub dependencies: String,
    pub estimated_cost: f64,
    pub resource_allocation: String,
    pub progress_pct: i64,
    pub status: String,
    pub notes: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RiskItem {
    pub id: String,
    pub project_id: String,
    pub title: String,
    pub category: String,
    pub probability: String,
    pub impact: String,
    pub cost_exposure: f64,
    pub mitigation_plan: String,
    pub owner: String,
    pub status: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PmChallenge {
    pub id: String,
    pub project_id: String,
    pub deliverable_id: Option<String>,
    pub challenge_type: String,
    pub target_area: String,
    pub title: String,
    pub severity: String,
    pub explanation: String,
    pub evidence_gap: String,
    pub suggested_action: String,
    pub status: String,
    pub model_id: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PmMessage {
    pub id: String,
    pub project_id: String,
    pub role: String,
    pub content: String,
    pub model_id: String,
    pub created_at: String,
}

// --- Settings & Backups ---

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub ai_provider: String, // "gemini" | "lm_studio"
    pub default_model: String,
    pub lm_studio_base_url: String,
    pub lm_studio_model: String,
    pub offline_mode: bool,
    pub backup_directory: String,
    pub backup_retention_count: i64,
    pub auto_backup_on_exit: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupInfo {
    pub file_name: String,
    pub file_path: String,
    pub size_bytes: u64,
    pub created_at: String,
    pub integrity_ok: bool,
}
