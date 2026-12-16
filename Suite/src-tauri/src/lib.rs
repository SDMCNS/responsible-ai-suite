pub mod ai_challenger;
pub mod backup;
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
            let db_path = app_data_dir.join("responsible_ai.sqlite");
            let default_backup_dir = app_data_dir.join("backups");

            let parent = app_data_dir.parent().unwrap_or(&app_data_dir);
            let legacy_editor_db = parent
                .join("ai.responsible.editorial-environment")
                .join("editorial.sqlite");
            let legacy_dr_db = parent
                .join("ai.responsible.decision-room")
                .join("decision_room.sqlite");
            let legacy_wf_db = parent.join("ai.responsible.workflow").join("workflow.sqlite");

            let database = Database::open(&db_path).expect("failed to open Responsible.ai Suite DB");

            app.manage(AppState {
                db: database,
                default_backup_dir,
                legacy_editor_db,
                legacy_dr_db,
                legacy_wf_db,
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                let state = window.state::<AppState>();
                if let Ok(settings) = state
                    .db
                    .get_app_settings(&state.default_backup_dir.to_string_lossy())
                {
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
            commands::list_project_overviews,
            commands::save_project,
            commands::delete_project,
            commands::import_legacy_projects,
            commands::list_documents,
            commands::save_document,
            commands::delete_document,
            commands::list_section_links,
            commands::save_section_link,
            commands::delete_section_link,
            commands::list_editor_review_items,
            commands::update_editor_review_status,
            commands::run_editor_review,
            commands::list_editor_messages,
            commands::send_editor_message,
            commands::list_decisions,
            commands::save_decision,
            commands::delete_decision,
            commands::list_decision_challenges,
            commands::update_decision_challenge_status,
            commands::run_decision_challenge,
            commands::list_governance_messages,
            commands::send_governance_message,
            commands::list_deliverables,
            commands::save_deliverable,
            commands::delete_deliverable,
            commands::list_schedule_tasks,
            commands::save_schedule_task,
            commands::delete_schedule_task,
            commands::list_risk_items,
            commands::save_risk_item,
            commands::delete_risk_item,
            commands::list_pm_challenges,
            commands::update_pm_challenge_status,
            commands::run_pm_challenge,
            commands::list_pm_messages,
            commands::send_pm_message,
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
        .expect("error while running Responsible.ai Suite");
}
