use std::path::{Path, PathBuf};
use tauri::State;

use crate::backup;
use crate::challenger;
use crate::db::Database;
use crate::editor_bridge;
use crate::gemini::{GeminiClient, GeminiRequestConfig};
use crate::lm_studio::LmStudioClient;
use crate::models::{
    AppSettings, BackupInfo, DecisionChallenge, DecisionRecord, EditorWorkspaceContextBundle,
    EditorWorkspaceSummary, GovernanceMessage, GovernanceRoom,
};
use crate::security;

pub struct AppState {
    pub db: Database,
    pub default_editor_db: PathBuf,
    pub default_backup_dir: PathBuf,
}

#[tauri::command]
pub fn list_rooms(state: State<'_, AppState>) -> Result<Vec<GovernanceRoom>, String> {
    state.db.list_rooms()
}

#[tauri::command]
pub fn create_room(
    state: State<'_, AppState>,
    name: String,
    description: String,
) -> Result<GovernanceRoom, String> {
    state.db.create_room(name.trim(), description.trim())
}

#[tauri::command]
pub fn list_decisions(
    state: State<'_, AppState>,
    room_id: Option<String>,
) -> Result<Vec<DecisionRecord>, String> {
    state.db.list_decisions(room_id.as_deref())
}

#[tauri::command]
pub fn save_decision(
    state: State<'_, AppState>,
    decision: DecisionRecord,
) -> Result<DecisionRecord, String> {
    state.db.save_decision(&decision)
}

#[tauri::command]
pub fn delete_decision(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_decision(&id)
}

#[tauri::command]
pub fn list_challenges(
    state: State<'_, AppState>,
    decision_id: String,
) -> Result<Vec<DecisionChallenge>, String> {
    state.db.list_challenges(&decision_id)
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
pub async fn run_governance_challenge(
    state: State<'_, AppState>,
    decision: DecisionRecord,
    challenge_type: String,
) -> Result<Vec<DecisionChallenge>, String> {
    let saved = state.db.save_decision(&decision)?;
    let settings = state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )?;
    challenger::run_governance_challenge(&state.db, &settings, &saved, &challenge_type).await
}

#[tauri::command]
pub fn list_messages(
    state: State<'_, AppState>,
    decision_id: String,
) -> Result<Vec<GovernanceMessage>, String> {
    state.db.list_messages(&decision_id)
}

#[tauri::command]
pub async fn send_governance_message(
    state: State<'_, AppState>,
    decision: DecisionRecord,
    user_message: String,
) -> Result<GovernanceMessage, String> {
    let saved = state.db.save_decision(&decision)?;
    let settings = state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )?;
    challenger::send_governance_message(&state.db, &settings, &saved, &user_message).await
}

#[tauri::command]
pub fn list_editor_workspaces(
    state: State<'_, AppState>,
) -> Result<Vec<EditorWorkspaceSummary>, String> {
    let settings = state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )?;
    editor_bridge::list_editor_workspaces(Path::new(&settings.editor_db_path))
}

#[tauri::command]
pub fn load_editor_workspace_context(
    state: State<'_, AppState>,
    workspace_id: String,
) -> Result<EditorWorkspaceContextBundle, String> {
    let settings = state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )?;
    editor_bridge::load_editor_workspace_context(Path::new(&settings.editor_db_path), &workspace_id)
}

#[tauri::command]
pub fn get_app_settings(state: State<'_, AppState>) -> Result<AppSettings, String> {
    state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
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
    LmStudioClient::new()?.list_models(&base_url).await
}

#[tauri::command]
pub async fn test_ai_connection(state: State<'_, AppState>) -> Result<String, String> {
    let settings = state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )?;
    if settings.llm_provider == "lm_studio" {
        let lm = LmStudioClient::new()?;
        let resp = lm
            .chat_completion(
                &settings.lm_studio_base_url,
                &settings.lm_studio_model,
                0.0,
                64,
                false,
                "Reply briefly.",
                vec![("user", "Reply with OK")],
            )
            .await?;
        return Ok(format!(
            "Connected to LM Studio ({}) — {}",
            settings.lm_studio_model,
            resp.text.trim()
        ));
    }
    let api_key = security::get_gemini_api_key()
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No Gemini API key found.".to_string())?;
    let client = GeminiClient::new()?;
    let cfg = GeminiRequestConfig {
        model_id: settings.gemini_model.clone(),
        temperature: 0.0,
        max_output_tokens: 128,
        json_mode: false,
    };
    let resp = client
        .generate_content(&api_key, &cfg, "Reply briefly.", vec![("user", "Reply with OK")])
        .await?;
    Ok(format!(
        "Connected to {} — {}",
        settings.gemini_model,
        resp.text.trim()
    ))
}

#[tauri::command]
pub fn create_backup(state: State<'_, AppState>) -> Result<BackupInfo, String> {
    let settings = state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )?;
    backup::create_online_backup(
        &state.db,
        Path::new(&settings.backup_directory),
        settings.backup_retention_count as usize,
    )
}

#[tauri::command]
pub fn list_backups(state: State<'_, AppState>) -> Result<Vec<BackupInfo>, String> {
    let settings = state.db.get_app_settings(
        &state.default_editor_db.to_string_lossy(),
        &state.default_backup_dir.to_string_lossy(),
    )?;
    backup::list_backups(Path::new(&settings.backup_directory))
}

#[tauri::command]
pub fn restore_backup(state: State<'_, AppState>, backup_path: String) -> Result<(), String> {
    backup::restore_online_backup(&state.db, Path::new(&backup_path))
}

#[tauri::command]
pub fn export_governance_file(path: String, content: String) -> Result<(), String> {
    std::fs::write(&path, content).map_err(|e| e.to_string())
}
