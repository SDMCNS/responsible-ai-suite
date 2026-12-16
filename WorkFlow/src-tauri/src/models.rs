use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PmpProject {
    pub id: String,
    pub name: String,
    pub description: String,
    pub project_manager: String,
    pub sponsor: String,
    pub linked_editor_workspace_id: Option<String>,
    pub linked_editor_workspace_name: Option<String>,
    pub linked_decision_room_id: Option<String>,
    pub linked_decision_room_name: Option<String>,
    pub baseline_budget: f64,
    pub contingency_reserve_pct: f64,
    pub start_date: String,
    pub target_end_date: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PmpDeliverable {
    pub id: String,
    pub project_id: String,
    pub phase: String, // "initiating" | "planning" | "executing" | "monitoring_controlling" | "closing"
    pub title: String,
    pub owner: String,
    pub status: String, // "not_started" | "in_progress" | "at_risk" | "in_review" | "completed"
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
    pub status: String, // "planned" | "active" | "blocked" | "done"
    pub notes: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RiskItem {
    pub id: String,
    pub project_id: String,
    pub title: String,
    pub category: String, // "risk" | "cost_assumption" | "schedule_assumption" | "resource_assumption" | "constraint"
    pub probability: String, // "low" | "medium" | "high"
    pub impact: String, // "low" | "medium" | "high"
    pub cost_exposure: f64,
    pub mitigation_plan: String,
    pub owner: String,
    pub status: String, // "open" | "mitigated" | "escalated" | "closed"
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PmChallenge {
    pub id: String,
    pub project_id: String,
    pub deliverable_id: Option<String>,
    pub challenge_type: String, // "risk_assumption_challenge" | "schedule_suggestion_review" | "cost_resource_challenge" | "pmp_phase_gate_audit"
    pub target_area: String,    // "deliverable" | "schedule" | "risks" | "context"
    pub title: String,
    pub severity: String, // "minor" | "moderate" | "major"
    pub explanation: String,
    pub evidence_gap: String,
    pub suggested_action: String,
    pub status: String, // "open" | "saved" | "addressed" | "dismissed"
    pub model_id: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PmMessage {
    pub id: String,
    pub project_id: String,
    pub role: String, // "user" | "assistant"
    pub content: String,
    pub model_id: String,
    pub created_at: String,
}

// --- Read-only bridges to Responsible.ai Editor & DecisionRoom ---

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
    pub editorial_objective: String,
    pub audience: String,
    pub alignment_notes: String,
    pub content_markdown: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EditorWorkspaceContextBundle {
    pub workspace_id: String,
    pub workspace_name: String,
    pub documents: Vec<EditorDocumentExcerpt>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DecisionRoomSummary {
    pub id: String,
    pub name: String,
    pub description: String,
    pub decision_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DecisionRecordExcerpt {
    pub id: String,
    pub title: String,
    pub template_type: String,
    pub status: String,
    pub owner: String,
    pub approver: String,
    pub decision_date: String,
    pub summary: String,
    pub context_markdown: String,
    pub dissent_markdown: String,
    pub final_decision_markdown: String,
    pub open_challenges_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DecisionRoomContextBundle {
    pub room_id: String,
    pub room_name: String,
    pub decisions: Vec<DecisionRecordExcerpt>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub ai_provider: String, // "gemini" | "lm_studio"
    pub default_model: String,
    pub lm_studio_base_url: String,
    pub lm_studio_model: String,
    pub offline_mode: bool,
    pub editor_db_path: String,
    pub decision_room_db_path: String,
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
