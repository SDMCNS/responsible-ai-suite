pub mod backup;
pub mod bridges;
pub mod challenger;
pub mod commands;
pub mod db;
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
            let db_path = app_data_dir.join("workflow.sqlite");
            let default_backup_dir = app_data_dir.join("backups");

            let default_editor_db = app_data_dir
                .parent()
                .map(|p| {
                    p.join("ai.responsible.editorial-environment")
                        .join("editorial.sqlite")
                })
                .unwrap_or_else(|| app_data_dir.join("editorial.sqlite"));

            let default_decision_room_db = app_data_dir
                .parent()
                .map(|p| {
                    p.join("ai.responsible.decision-room")
                        .join("decision_room.sqlite")
                })
                .unwrap_or_else(|| app_data_dir.join("decision_room.sqlite"));

            let database = Database::open(&db_path).expect("failed to open WorkFlow SQLite DB");

            app.manage(AppState {
                db: database,
                default_editor_db,
                default_decision_room_db,
                default_backup_dir,
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                let state = window.state::<AppState>();
                if let Ok(settings) = state.db.get_app_settings(
                    &state.default_editor_db.to_string_lossy(),
                    &state.default_decision_room_db.to_string_lossy(),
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
            commands::list_projects,
            commands::save_project,
            commands::delete_project,
            commands::list_deliverables,
            commands::save_deliverable,
            commands::delete_deliverable,
            commands::list_schedule_tasks,
            commands::save_schedule_task,
            commands::delete_schedule_task,
            commands::list_risk_items,
            commands::save_risk_item,
            commands::delete_risk_item,
            commands::list_challenges,
            commands::update_challenge_status,
            commands::run_pm_challenge,
            commands::list_messages,
            commands::send_pm_message,
            commands::list_editor_workspaces,
            commands::load_editor_workspace_context,
            commands::list_decision_rooms,
            commands::load_decision_room_context,
            commands::get_app_settings,
            commands::save_app_settings,
            commands::set_gemini_api_key,
            commands::has_gemini_api_key,
            commands::delete_gemini_api_key,
            commands::list_lm_studio_models,
            commands::create_backup,
            commands::list_backups,
            commands::restore_backup,
        ])
        .run(tauri::generate_context!())
        .expect("error while running WorkFlow");
}
