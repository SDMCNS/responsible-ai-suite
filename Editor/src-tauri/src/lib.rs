pub mod backup;
pub mod commands;
pub mod db;
pub mod gemini;
pub mod importer;
pub mod lm_studio;
pub mod models;
pub mod orchestrator;
pub mod scope;
pub mod search;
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
            let db_path = app_data_dir.join("editorial.sqlite");
            let default_backup_dir = app_data_dir.join("backups");

            let database = Database::open(&db_path).expect("failed to open SQLite database");

            app.manage(AppState {
                db: database,
                default_backup_dir,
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
            commands::list_workspaces,
            commands::create_workspace,
            commands::rename_workspace,
            commands::delete_workspace,
            commands::export_workspace_to_file,
            commands::import_workspace_from_file,
            commands::move_document_to_workspace,
            commands::list_documents,
            commands::create_document,
            commands::get_document,
            commands::save_document,
            commands::delete_document,
            commands::list_sections,
            commands::get_editorial_context,
            commands::save_editorial_context,
            commands::run_ai_review,
            commands::send_editorial_message,
            commands::list_editorial_messages,
            commands::list_review_sessions,
            commands::list_observations,
            commands::update_observation_status,
            commands::list_suggestions,
            commands::apply_suggestion,
            commands::reject_suggestion,
            commands::create_version_snapshot,
            commands::list_version_snapshots,
            commands::list_style_guides,
            commands::save_style_guide,
            commands::list_voice_samples,
            commands::save_voice_sample,
            commands::toggle_voice_sample,
            commands::delete_voice_sample,
            commands::get_app_settings,
            commands::save_app_settings,
            commands::set_gemini_api_key,
            commands::has_gemini_api_key,
            commands::delete_gemini_api_key,
            commands::test_gemini_connection,
            commands::list_lm_studio_models,
            commands::get_dashboard_summary,
            commands::search_local,
            commands::search_sections,
            commands::list_dirty_recovery_documents,
            commands::create_backup,
            commands::list_backups,
            commands::restore_backup,
            commands::export_markdown_file,
            commands::import_markdown_file,
            commands::export_doc_file,
            commands::read_image_as_data_uri,
            commands::analyze_image_for_descriptor,
            commands::save_manual_image_descriptor,
            commands::list_image_descriptors,
            commands::delete_image_descriptor,
            commands::update_image_descriptor,
            commands::save_alignment_reference,
            commands::list_alignment_references,
            commands::toggle_alignment_reference,
            commands::delete_alignment_reference,
            commands::add_rejection_memory,
            commands::list_rejection_memories,
            commands::parse_document_for_import,
            commands::create_section_link,
            commands::list_section_links,
            commands::clear_section_link_flag,
            commands::delete_section_link,
            commands::suggest_section_links,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
