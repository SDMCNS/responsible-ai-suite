use chrono::Utc;
use std::path::PathBuf;
use tauri::State;
use uuid::Uuid;

use crate::backup;
use crate::bridges;
use crate::challenger;
use crate::db::Database;
use crate::lm_studio::LmStudioClient;
use crate::models::{
    AppSettings, BackupInfo, DecisionRoomContextBundle, DecisionRoomSummary,
    EditorWorkspaceContextBundle, EditorWorkspaceSummary, PmChallenge, PmMessage, PmpDeliverable,
    PmpProject, RiskItem, ScheduleTask,
};
use crate::security;

pub struct AppState {
    pub db: Database,
    pub default_editor_db: PathBuf,
    pub default_decision_room_db: PathBuf,
    pub default_backup_dir: PathBuf,
}

#[tauri::command]
pub fn list_projects(state: State<'_, AppState>) -> Result<Vec<PmpProject>, String> {
    state.db.list_projects()
}

#[tauri::command]
pub fn save_project(
    state: State<'_, AppState>,
    project: PmpProject,
) -> Result<PmpProject, String> {
    state.db.save_project(project)
}

#[tauri::command]
pub fn delete_project(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_project(&id)
}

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
pub fn list_challenges(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<Vec<PmChallenge>, String> {
    state.db.list_challenges(&project_id)
}

#[tauri::command]
pub fn update_challenge_status(
    state: State<'_, AppState>,
    id: String,
    status: String,
) -> Result<(), String> {
    state.db.update_challenge_status(&id, &status)
}

#[tauri::command]
pub async fn run_pm_challenge(
    state: State<'_, AppState>,
    project: PmpProject,
    active_deliverable_id: Option<String>,
    challenge_type: String,
) -> Result<Vec<PmChallenge>, String> {
    let settings = state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_decision_room_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )?;
    let deliverables = state.db.list_deliverables(&project.id)?;
    let tasks = state.db.list_schedule_tasks(&project.id)?;
    let risks = state.db.list_risk_items(&project.id)?;

    let generated = challenger::run_pm_challenge(
        &project,
        &deliverables,
        &tasks,
        &risks,
        active_deliverable_id.as_deref(),
        &challenge_type,
        &settings,
    )
    .await?;

    state.db.insert_challenges(&generated)?;
    Ok(generated)
}

#[tauri::command]
pub fn list_messages(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<Vec<PmMessage>, String> {
    state.db.list_messages(&project_id)
}

#[tauri::command]
pub async fn send_pm_message(
    state: State<'_, AppState>,
    project: PmpProject,
    content: String,
) -> Result<PmMessage, String> {
    let settings = state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_decision_room_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )?;
    let user_msg = PmMessage {
        id: Uuid::new_v4().to_string(),
        project_id: project.id.clone(),
        role: "user".to_string(),
        content: content.clone(),
        model_id: "human".to_string(),
        created_at: Utc::now().to_rfc3339(),
    };
    state.db.insert_message(&user_msg)?;

    let deliverables = state.db.list_deliverables(&project.id)?;
    let tasks = state.db.list_schedule_tasks(&project.id)?;
    let risks = state.db.list_risk_items(&project.id)?;
    let history = state.db.list_messages(&project.id)?;

    let reply = challenger::run_pm_deliberation(
        &project,
        &deliverables,
        &tasks,
        &risks,
        &history,
        &content,
        &settings,
    )
    .await?;
    state.db.insert_message(&reply)?;
    Ok(reply)
}

// --- Bridges to Editor & DecisionRoom ---

#[tauri::command]
pub fn list_editor_workspaces(
    state: State<'_, AppState>,
) -> Result<Vec<EditorWorkspaceSummary>, String> {
    let settings = state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_decision_room_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )?;
    bridges::list_editor_workspaces(std::path::Path::new(&settings.editor_db_path))
}

#[tauri::command]
pub fn load_editor_workspace_context(
    state: State<'_, AppState>,
    workspace_id: String,
) -> Result<EditorWorkspaceContextBundle, String> {
    let settings = state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_decision_room_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )?;
    bridges::load_editor_workspace_context(
        std::path::Path::new(&settings.editor_db_path),
        &workspace_id,
    )
}

#[tauri::command]
pub fn list_decision_rooms(
    state: State<'_, AppState>,
) -> Result<Vec<DecisionRoomSummary>, String> {
    let settings = state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_decision_room_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )?;
    bridges::list_decision_rooms(std::path::Path::new(&settings.decision_room_db_path))
}

#[tauri::command]
pub fn load_decision_room_context(
    state: State<'_, AppState>,
    room_id: String,
) -> Result<DecisionRoomContextBundle, String> {
    let settings = state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_decision_room_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )?;
    bridges::load_decision_room_context(
        std::path::Path::new(&settings.decision_room_db_path),
        &room_id,
    )
}

// --- Settings, Security, LM Studio & Backups ---

#[tauri::command]
pub fn get_app_settings(state: State<'_, AppState>) -> Result<AppSettings, String> {
    state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_decision_room_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )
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
    let settings = state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_decision_room_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )?;
    backup::create_online_backup(
        &state.db,
        std::path::Path::new(&settings.backup_directory),
        settings.backup_retention_count as usize,
    )
}

#[tauri::command]
pub fn list_backups(state: State<'_, AppState>) -> Result<Vec<BackupInfo>, String> {
    let settings = state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_decision_room_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )?;
    backup::list_backups(std::path::Path::new(&settings.backup_directory))
}

#[tauri::command]
pub fn restore_backup(state: State<'_, AppState>, backup_path: String) -> Result<(), String> {
    backup::restore_online_backup(&state.db, std::path::Path::new(&backup_path))
}
