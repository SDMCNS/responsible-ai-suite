use chrono::Utc;
use std::path::PathBuf;
use tauri::State;
use uuid::Uuid;

use crate::ai_challenger;
use crate::backup;
use crate::db::Database;
use crate::lm_studio::LmStudioClient;
use crate::models::{
    AppSettings, BackupInfo, DecisionChallenge, DecisionRecord, EditorMessage, EditorReviewItem,
    GovernanceMessage, PmChallenge, PmMessage, PmpDeliverable, ProjectOverview, RiskItem,
    ScheduleTask, SuiteDocument, SuiteSectionLink, UnifiedProject,
};
use crate::security;

pub struct AppState {
    pub db: Database,
    pub default_backup_dir: PathBuf,
    pub legacy_editor_db: PathBuf,
    pub legacy_dr_db: PathBuf,
    pub legacy_wf_db: PathBuf,
}

#[tauri::command]
pub fn list_project_overviews(state: State<'_, AppState>) -> Result<Vec<ProjectOverview>, String> {
    state.db.list_project_overviews()
}

#[tauri::command]
pub fn save_project(
    state: State<'_, AppState>,
    project: UnifiedProject,
) -> Result<UnifiedProject, String> {
    state.db.save_project(project)
}

#[tauri::command]
pub fn delete_project(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_project(&id)
}

#[tauri::command]
pub fn import_legacy_projects(state: State<'_, AppState>) -> Result<usize, String> {
    state.db.import_legacy_if_available(
        &state.legacy_editor_db,
        &state.legacy_dr_db,
        &state.legacy_wf_db,
    )
}

// --- Editor Commands ---
#[tauri::command]
pub fn list_documents(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<Vec<SuiteDocument>, String> {
    state.db.list_documents(&project_id)
}

#[tauri::command]
pub fn save_document(
    state: State<'_, AppState>,
    document: SuiteDocument,
) -> Result<SuiteDocument, String> {
    state.db.save_document(document)
}

#[tauri::command]
pub fn delete_document(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_document(&id)
}

#[tauri::command]
pub fn list_section_links(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<Vec<SuiteSectionLink>, String> {
    state.db.list_section_links(&project_id)
}

#[tauri::command]
pub fn save_section_link(
    state: State<'_, AppState>,
    link: SuiteSectionLink,
) -> Result<SuiteSectionLink, String> {
    state.db.save_section_link(link)
}

#[tauri::command]
pub fn delete_section_link(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_section_link(&id)
}

#[tauri::command]
pub fn list_editor_review_items(
    state: State<'_, AppState>,
    document_id: String,
) -> Result<Vec<EditorReviewItem>, String> {
    state.db.list_editor_review_items(&document_id)
}

#[tauri::command]
pub fn update_editor_review_status(
    state: State<'_, AppState>,
    id: String,
    status: String,
) -> Result<(), String> {
    state.db.update_editor_review_status(&id, &status)
}

#[tauri::command]
pub async fn run_editor_review(
    state: State<'_, AppState>,
    project: UnifiedProject,
    document: SuiteDocument,
    operation_type: String,
) -> Result<Vec<EditorReviewItem>, String> {
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
    let sibling_docs = state.db.list_documents(&project.id)?;
    let decisions = state.db.list_decisions(&project.id)?;
    let items = ai_challenger::run_editor_review(
        &project,
        &document,
        &sibling_docs,
        &decisions,
        &operation_type,
        &settings,
    )
    .await?;
    state.db.insert_editor_review_items(&items)?;
    Ok(items)
}

#[tauri::command]
pub fn list_editor_messages(
    state: State<'_, AppState>,
    document_id: String,
) -> Result<Vec<EditorMessage>, String> {
    state.db.list_editor_messages(&document_id)
}

#[tauri::command]
pub async fn send_editor_message(
    state: State<'_, AppState>,
    project: UnifiedProject,
    document: SuiteDocument,
    content: String,
) -> Result<EditorMessage, String> {
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
    let user_msg = EditorMessage {
        id: Uuid::new_v4().to_string(),
        project_id: project.id.clone(),
        document_id: document.id.clone(),
        role: "user".to_string(),
        content: content.clone(),
        model_id: "human".to_string(),
        created_at: Utc::now().to_rfc3339(),
    };
    state.db.insert_editor_message(&user_msg)?;
    let history = state.db.list_editor_messages(&document.id)?;
    let reply =
        ai_challenger::run_editor_chat(&project, &document, &history, &content, &settings).await?;
    state.db.insert_editor_message(&reply)?;
    Ok(reply)
}

// --- DecisionRoom Commands ---
#[tauri::command]
pub fn list_decisions(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<Vec<DecisionRecord>, String> {
    state.db.list_decisions(&project_id)
}

#[tauri::command]
pub fn save_decision(
    state: State<'_, AppState>,
    decision: DecisionRecord,
) -> Result<DecisionRecord, String> {
    state.db.save_decision(decision)
}

#[tauri::command]
pub fn delete_decision(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_decision(&id)
}

#[tauri::command]
pub fn list_decision_challenges(
    state: State<'_, AppState>,
    decision_id: String,
) -> Result<Vec<DecisionChallenge>, String> {
    state.db.list_decision_challenges(&decision_id)
}

#[tauri::command]
pub fn update_decision_challenge_status(
    state: State<'_, AppState>,
    id: String,
    status: String,
) -> Result<(), String> {
    state.db.update_decision_challenge_status(&id, &status)
}

#[tauri::command]
pub async fn run_decision_challenge(
    state: State<'_, AppState>,
    project: UnifiedProject,
    decision: DecisionRecord,
    challenge_type: String,
) -> Result<Vec<DecisionChallenge>, String> {
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
    let docs = state.db.list_documents(&project.id)?;
    let tasks = state.db.list_schedule_tasks(&project.id)?;
    let risks = state.db.list_risk_items(&project.id)?;
    let generated = ai_challenger::run_decision_challenge(
        &project,
        &decision,
        &docs,
        &tasks,
        &risks,
        &challenge_type,
        &settings,
    )
    .await?;
    state.db.insert_decision_challenges(&generated)?;
    Ok(generated)
}

#[tauri::command]
pub fn list_governance_messages(
    state: State<'_, AppState>,
    decision_id: String,
) -> Result<Vec<GovernanceMessage>, String> {
    state.db.list_governance_messages(&decision_id)
}

#[tauri::command]
pub async fn send_governance_message(
    state: State<'_, AppState>,
    project: UnifiedProject,
    decision: DecisionRecord,
    content: String,
) -> Result<GovernanceMessage, String> {
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
    let user_msg = GovernanceMessage {
        id: Uuid::new_v4().to_string(),
        decision_id: decision.id.clone(),
        role: "user".to_string(),
        content: content.clone(),
        model_id: "human".to_string(),
        created_at: Utc::now().to_rfc3339(),
    };
    state.db.insert_governance_message(&user_msg)?;
    let history = state.db.list_governance_messages(&decision.id)?;
    let reply =
        ai_challenger::run_governance_chat(&project, &decision, &history, &content, &settings)
            .await?;
    state.db.insert_governance_message(&reply)?;
    Ok(reply)
}

// --- WorkFlow Commands ---
#[tauri::command]
pub fn list_deliverables(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<Vec<PmpDeliverable>, String> {
    state.db.list_deliverables(&project_id)
}

#[tauri::command]
pub fn save_deliverable(
    state: State<'_, AppState>,
    deliverable: PmpDeliverable,
) -> Result<PmpDeliverable, String> {
    state.db.save_deliverable(deliverable)
}

#[tauri::command]
pub fn delete_deliverable(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_deliverable(&id)
}

#[tauri::command]
pub fn list_schedule_tasks(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<Vec<ScheduleTask>, String> {
    state.db.list_schedule_tasks(&project_id)
}

#[tauri::command]
pub fn save_schedule_task(
    state: State<'_, AppState>,
    task: ScheduleTask,
) -> Result<ScheduleTask, String> {
    state.db.save_schedule_task(task)
}

#[tauri::command]
pub fn delete_schedule_task(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_schedule_task(&id)
}

#[tauri::command]
pub fn list_risk_items(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<Vec<RiskItem>, String> {
    state.db.list_risk_items(&project_id)
}

#[tauri::command]
pub fn save_risk_item(
    state: State<'_, AppState>,
    item: RiskItem,
) -> Result<RiskItem, String> {
    state.db.save_risk_item(item)
}

#[tauri::command]
pub fn delete_risk_item(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_risk_item(&id)
}

#[tauri::command]
pub fn list_pm_challenges(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<Vec<PmChallenge>, String> {
    state.db.list_pm_challenges(&project_id)
}

#[tauri::command]
pub fn update_pm_challenge_status(
    state: State<'_, AppState>,
    id: String,
    status: String,
) -> Result<(), String> {
    state.db.update_pm_challenge_status(&id, &status)
}

#[tauri::command]
pub async fn run_pm_challenge(
    state: State<'_, AppState>,
    project: UnifiedProject,
    active_deliverable_id: Option<String>,
    challenge_type: String,
) -> Result<Vec<PmChallenge>, String> {
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
    let deliverables = state.db.list_deliverables(&project.id)?;
    let tasks = state.db.list_schedule_tasks(&project.id)?;
    let risks = state.db.list_risk_items(&project.id)?;
    let docs = state.db.list_documents(&project.id)?;
    let decisions = state.db.list_decisions(&project.id)?;
    let generated = ai_challenger::run_pm_challenge(
        &project,
        &deliverables,
        &tasks,
        &risks,
        &docs,
        &decisions,
        active_deliverable_id.as_deref(),
        &challenge_type,
        &settings,
    )
    .await?;
    state.db.insert_pm_challenges(&generated)?;
    Ok(generated)
}

#[tauri::command]
pub fn list_pm_messages(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<Vec<PmMessage>, String> {
    state.db.list_pm_messages(&project_id)
}

#[tauri::command]
pub async fn send_pm_message(
    state: State<'_, AppState>,
    project: UnifiedProject,
    content: String,
) -> Result<PmMessage, String> {
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
    let user_msg = PmMessage {
        id: Uuid::new_v4().to_string(),
        project_id: project.id.clone(),
        role: "user".to_string(),
        content: content.clone(),
        model_id: "human".to_string(),
        created_at: Utc::now().to_rfc3339(),
    };
    state.db.insert_pm_message(&user_msg)?;
    let tasks = state.db.list_schedule_tasks(&project.id)?;
    let risks = state.db.list_risk_items(&project.id)?;
    let history = state.db.list_pm_messages(&project.id)?;
    let reply =
        ai_challenger::run_pm_chat(&project, &tasks, &risks, &history, &content, &settings).await?;
    state.db.insert_pm_message(&reply)?;
    Ok(reply)
}

// --- Settings, Security, LM Studio & Backups ---
#[tauri::command]
pub fn get_app_settings(state: State<'_, AppState>) -> Result<AppSettings, String> {
    state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())
}

#[tauri::command]
pub fn save_app_settings(
    state: State<'_, AppState>,
    settings: AppSettings,
) -> Result<(), String> {
    state.db.save_app_settings(&settings)
}

#[tauri::command]
pub fn set_gemini_api_key(api_key: String) -> Result<(), String> {
    security::set_gemini_api_key(&api_key).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn has_gemini_api_key() -> Result<bool, String> {
    security::has_gemini_api_key().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_gemini_api_key() -> Result<(), String> {
    security::delete_gemini_api_key().map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn list_lm_studio_models(base_url: String) -> Result<Vec<String>, String> {
    let client = LmStudioClient::new()?;
    client.list_models(&base_url).await
}

#[tauri::command]
pub fn create_backup(state: State<'_, AppState>) -> Result<BackupInfo, String> {
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
    backup::create_online_backup(
        &state.db,
        std::path::Path::new(&settings.backup_directory),
        settings.backup_retention_count as usize,
    )
}

#[tauri::command]
pub fn list_backups(state: State<'_, AppState>) -> Result<Vec<BackupInfo>, String> {
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
    backup::list_backups(std::path::Path::new(&settings.backup_directory))
}

#[tauri::command]
pub fn restore_backup(state: State<'_, AppState>, backup_path: String) -> Result<(), String> {
    backup::restore_online_backup(&state.db, std::path::Path::new(&backup_path))
}
