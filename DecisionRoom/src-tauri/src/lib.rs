pub mod backup;
pub mod challenger;
pub mod commands;
pub mod db;
pub mod editor_bridge;
pub mod gemini;
pub mod lm_studio;
pub mod models;
pub mod security;

use commands::AppState;
use db::Database;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            security::autoload_key_from_file_if_present();

            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve app data dir");
            let db_path = app_data_dir.join("decision_room.sqlite");
            let default_backup_dir = app_data_dir.join("backups");

            let default_editor_db = app_data_dir
                .parent()
                .map(|p| {
                    p.join("ai.responsible.editorial-environment")
                        .join("editorial.sqlite")
                })
                .unwrap_or_else(|| app_data_dir.join("editorial.sqlite"));

            let database = Database::open(&db_path).expect("failed to open DecisionRoom SQLite DB");

            app.manage(AppState {
                db: database,
                default_editor_db,
                default_backup_dir,
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                let state = window.state::<AppState>();
                if let Ok(settings) = state.db.get_app_settings(
                    &state.default_editor_db.to_string_lossy(),
                    &state.default_backup_dir.to_string_lossy(),
                ) {
                    if settings.auto_backup_on_exit {
                        let _ = backup::create_online_backup(
                            &state.db,
                            std::path::Path::new(&settings.backup_directory),
                            settings.backup_retention_count as usize,
                        );
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::list_rooms,
            commands::create_room,
            commands::list_decisions,
            commands::save_decision,
            commands::delete_decision,
            commands::list_challenges,
            commands::update_challenge_status,
            commands::run_governance_challenge,
            commands::list_messages,
            commands::send_governance_message,
            commands::list_editor_workspaces,
            commands::load_editor_workspace_context,
            commands::get_app_settings,
            commands::save_app_settings,
            commands::set_gemini_api_key,
            commands::has_gemini_api_key,
            commands::delete_gemini_api_key,
            commands::list_lm_studio_models,
            commands::test_ai_connection,
            commands::create_backup,
            commands::list_backups,
            commands::restore_backup,
            commands::export_governance_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running DecisionRoom");
}
