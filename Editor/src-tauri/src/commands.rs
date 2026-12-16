use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use std::path::{Path, PathBuf};
use tauri::State;

use crate::backup;
use crate::db::Database;
use crate::gemini::GeminiClient;
use crate::importer;
use crate::lm_studio::LmStudioClient;
use crate::models::{
    AiPermissions, AlignmentReference, AppSettings, BackupInfo, DashboardSummary, DocumentRecord,
    DocumentSection, EditingScope, EditorialContext, EditorialMessage, EditorialObservation,
    EditorialSuggestion, ImageDescriptorRecord, ImageLoadResult, ImportedDocumentPreview,
    RejectionMemory, ReviewConfiguration, ReviewResultPayload, ReviewSessionRecord, SearchResponse,
    SearchResultItem, SectionLinkRecord, SectionUpsert, StyleGuide, SuggestedSectionLink,
    VersionSnapshot, VoiceSample, WorkspaceExportBundle, WorkspaceRecord,
};
use crate::orchestrator::{self, RunReviewInput};
use crate::scope;
use crate::search;
use crate::security;

pub struct AppState {
    pub db: Database,
    pub default_backup_dir: PathBuf,
}

#[tauri::command]
pub fn list_workspaces(state: State<'_, AppState>) -> Result<Vec<WorkspaceRecord>, String> {
    state.db.list_workspaces()
}

#[tauri::command]
pub fn create_workspace(
    state: State<'_, AppState>,
    name: String,
    description: String,
) -> Result<WorkspaceRecord, String> {
    state.db.create_workspace(name.trim(), description.trim())
}

#[tauri::command]
pub fn rename_workspace(
    state: State<'_, AppState>,
    id: String,
    name: String,
) -> Result<(), String> {
    state.db.rename_workspace(&id, name.trim())
}

#[tauri::command]
pub fn delete_workspace(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_workspace(&id)
}

#[tauri::command]
pub fn export_workspace_to_file(
    state: State<'_, AppState>,
    workspace_id: String,
    path: String,
) -> Result<(), String> {
    let bundle = state.db.export_workspace_bundle(&workspace_id)?;
    let json = serde_json::to_string_pretty(&bundle).map_err(|e| e.to_string())?;
    std::fs::write(&path, json).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn import_workspace_from_file(
    state: State<'_, AppState>,
    path: String,
) -> Result<WorkspaceRecord, String> {
    let raw = std::fs::read_to_string(&path).map_err(|e| e.to_string())?;
    let bundle: WorkspaceExportBundle =
        serde_json::from_str(&raw).map_err(|e| format!("Invalid workspace JSON file: {}", e))?;
    state.db.import_workspace_bundle(bundle)
}

#[tauri::command]
pub fn move_document_to_workspace(
    state: State<'_, AppState>,
    document_id: String,
    workspace_id: String,
) -> Result<(), String> {
    state.db.move_document_to_workspace(&document_id, &workspace_id)
}

#[tauri::command]
pub fn list_documents(state: State<'_, AppState>) -> Result<Vec<DocumentRecord>, String> {
    state.db.list_documents()
}

#[tauri::command]
pub fn create_document(
    state: State<'_, AppState>,
    title: String,
    content_markdown: String,
    file_path: Option<String>,
    workspace_id: Option<String>,
) -> Result<DocumentRecord, String> {
    state
        .db
        .create_document(&title, &content_markdown, file_path, workspace_id)
}

#[tauri::command]
pub fn get_document(state: State<'_, AppState>, id: String) -> Result<Option<DocumentRecord>, String> {
    state.db.get_document(&id)
}

#[tauri::command]
pub fn save_document(
    state: State<'_, AppState>,
    id: String,
    title: String,
    content_markdown: String,
    sections: Vec<SectionUpsert>,
    file_path: Option<String>,
    autosave_dirty: bool,
) -> Result<DocumentRecord, String> {
    state
        .db
        .save_document(&id, &title, &content_markdown, &sections, file_path, autosave_dirty)
}

#[tauri::command]
pub fn delete_document(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_document(&id)
}

#[tauri::command]
pub fn list_sections(
    state: State<'_, AppState>,
    document_id: String,
) -> Result<Vec<DocumentSection>, String> {
    state.db.list_sections(&document_id)
}

#[tauri::command]
pub fn get_editorial_context(
    state: State<'_, AppState>,
    document_id: String,
) -> Result<EditorialContext, String> {
    state.db.get_editorial_context(&document_id)
}

#[tauri::command]
pub fn save_editorial_context(
    state: State<'_, AppState>,
    context: EditorialContext,
) -> Result<EditorialContext, String> {
    state.db.save_editorial_context(&context)
}

#[tauri::command]
pub async fn run_ai_review(
    state: State<'_, AppState>,
    document_id: String,
    full_document_markdown: String,
    operation_type: String,
    scope: EditingScope,
    permissions: AiPermissions,
    config: ReviewConfiguration,
) -> Result<ReviewResultPayload, String> {
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
    orchestrator::execute_review(
        &state.db,
        &settings,
        RunReviewInput {
            document_id,
            full_document_markdown,
            operation_type,
            scope,
            permissions,
            config,
        },
    )
    .await
}

#[tauri::command]
pub async fn send_editorial_message(
    state: State<'_, AppState>,
    document_id: String,
    section_id: Option<String>,
    observation_id: Option<String>,
    user_message: String,
    scope_text: String,
) -> Result<EditorialMessage, String> {
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
    orchestrator::execute_discussion(
        &state.db,
        &settings,
        &document_id,
        section_id,
        observation_id,
        &user_message,
        &scope_text,
    )
    .await
}

#[tauri::command]
pub fn list_editorial_messages(
    state: State<'_, AppState>,
    document_id: String,
    section_id: Option<String>,
) -> Result<Vec<EditorialMessage>, String> {
    state
        .db
        .list_editorial_messages(&document_id, section_id.as_deref())
}

#[tauri::command]
pub fn list_review_sessions(
    state: State<'_, AppState>,
    document_id: String,
) -> Result<Vec<ReviewSessionRecord>, String> {
    state.db.list_review_sessions(&document_id)
}

#[tauri::command]
pub fn list_observations(
    state: State<'_, AppState>,
    document_id: String,
) -> Result<Vec<EditorialObservation>, String> {
    state.db.list_observations(&document_id)
}

#[tauri::command]
pub fn update_observation_status(
    state: State<'_, AppState>,
    id: String,
    status: String,
    assertion_resolution: Option<String>,
) -> Result<(), String> {
    state
        .db
        .update_observation_status(&id, &status, assertion_resolution)
}

#[tauri::command]
pub fn list_suggestions(
    state: State<'_, AppState>,
    document_id: String,
) -> Result<Vec<EditorialSuggestion>, String> {
    state.db.list_suggestions(&document_id)
}

#[tauri::command]
pub fn apply_suggestion(
    state: State<'_, AppState>,
    suggestion_id: String,
    current_document_markdown: String,
    edited_text: Option<String>,
) -> Result<String, String> {
    let sug = state
        .db
        .get_suggestion(&suggestion_id)?
        .ok_or_else(|| "Suggestion not found.".to_string())?;

    let replacement = edited_text
        .as_deref()
        .unwrap_or(&sug.proposed_text);

    match scope::apply_suggestion_safely(
        &current_document_markdown,
        &sug.original_text,
        &sug.original_text_hash,
        replacement,
    ) {
        Ok(updated_markdown) => {
            state.db.create_version_snapshot(
                &sug.document_id,
                &format!("Before applying suggestion ({})", sug.review_type),
                "pre_suggestion_apply",
                &current_document_markdown,
            )?;
            let status = if edited_text.is_some() {
                "edited_accepted"
            } else {
                "accepted"
            };
            state
                .db
                .update_suggestion_status(&suggestion_id, status, edited_text)?;
            Ok(updated_markdown)
        }
        Err(err_msg) => {
            state
                .db
                .update_suggestion_status(&suggestion_id, "stale_blocked", None)?;
            Err(err_msg)
        }
    }
}

#[tauri::command]
pub fn reject_suggestion(state: State<'_, AppState>, suggestion_id: String) -> Result<(), String> {
    state
        .db
        .update_suggestion_status(&suggestion_id, "rejected", None)
}

#[tauri::command]
pub fn create_version_snapshot(
    state: State<'_, AppState>,
    document_id: String,
    label: String,
    trigger_type: String,
    content_markdown: String,
) -> Result<VersionSnapshot, String> {
    state
        .db
        .create_version_snapshot(&document_id, &label, &trigger_type, &content_markdown)
}

#[tauri::command]
pub fn list_version_snapshots(
    state: State<'_, AppState>,
    document_id: String,
) -> Result<Vec<VersionSnapshot>, String> {
    state.db.list_version_snapshots(&document_id)
}

#[tauri::command]
pub fn list_style_guides(
    state: State<'_, AppState>,
    document_id: Option<String>,
) -> Result<Vec<StyleGuide>, String> {
    state.db.list_style_guides(document_id.as_deref())
}

#[tauri::command]
pub fn save_style_guide(
    state: State<'_, AppState>,
    guide: StyleGuide,
) -> Result<StyleGuide, String> {
    state.db.save_style_guide(&guide)
}

#[tauri::command]
pub fn list_voice_samples(state: State<'_, AppState>) -> Result<Vec<VoiceSample>, String> {
    state.db.list_voice_samples()
}

#[tauri::command]
pub fn save_voice_sample(
    state: State<'_, AppState>,
    title: String,
    sample_text: String,
    enabled: bool,
) -> Result<VoiceSample, String> {
    state.db.save_voice_sample(&title, &sample_text, enabled)
}

#[tauri::command]
pub fn toggle_voice_sample(
    state: State<'_, AppState>,
    id: String,
    enabled: bool,
) -> Result<(), String> {
    state.db.toggle_voice_sample(&id, enabled)
}

#[tauri::command]
pub fn delete_voice_sample(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_voice_sample(&id)
}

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
    let lm = LmStudioClient::new()?;
    lm.list_models(&base_url).await
}

#[tauri::command]
pub async fn test_gemini_connection(state: State<'_, AppState>) -> Result<String, String> {
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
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
            "Connected to LM Studio ({}) — response: {}",
            settings.lm_studio_model,
            resp.text.trim()
        ));
    }

    let api_key = security::get_gemini_api_key()
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No Gemini API key found in OS keyring or local 'api key' file.".to_string())?;
    let client = GeminiClient::new()?;
    let cfg = crate::gemini::GeminiRequestConfig {
        model_id: settings.gemini_model.clone(),
        temperature: 0.0,
        max_output_tokens: 128,
        json_mode: false,
    };
    let resp = client
        .generate_content(&api_key, &cfg, "Reply briefly.", vec![("user", "Reply with OK")])
        .await?;
    Ok(format!(
        "Connected to {} — response: {}",
        settings.gemini_model,
        resp.text.trim()
    ))
}

#[tauri::command]
pub fn get_dashboard_summary(
    state: State<'_, AppState>,
    document_id: String,
) -> Result<DashboardSummary, String> {
    state.db.get_dashboard_summary(&document_id)
}

#[tauri::command]
pub fn search_local(
    state: State<'_, AppState>,
    query: String,
) -> Result<Vec<SearchResultItem>, String> {
    state.db.search_local(&query)
}

#[tauri::command]
pub async fn search_sections(
    state: State<'_, AppState>,
    query: String,
    mode: String,
) -> Result<SearchResponse, String> {
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
    search::execute_search(&state.db, &settings, &query, &mode).await
}

#[tauri::command]
pub fn list_dirty_recovery_documents(
    state: State<'_, AppState>,
) -> Result<Vec<DocumentRecord>, String> {
    state.db.list_dirty_recovery_documents()
}

#[tauri::command]
pub fn create_backup(state: State<'_, AppState>) -> Result<BackupInfo, String> {
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
    let dir = PathBuf::from(&settings.backup_directory);
    backup::create_online_backup(&state.db, &dir, settings.backup_retention_count as usize)
}

#[tauri::command]
pub fn list_backups(state: State<'_, AppState>) -> Result<Vec<BackupInfo>, String> {
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
    let dir = PathBuf::from(&settings.backup_directory);
    backup::list_backups(&dir)
}

#[tauri::command]
pub fn restore_backup(state: State<'_, AppState>, backup_path: String) -> Result<(), String> {
    backup::restore_online_backup(&state.db, PathBuf::from(backup_path).as_path())
}

#[tauri::command]
pub fn export_markdown_file(path: String, content_markdown: String) -> Result<(), String> {
    std::fs::write(&path, content_markdown).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn import_markdown_file(path: String) -> Result<String, String> {
    std::fs::read_to_string(&path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn export_doc_file(path: String, title: String, html_body: String) -> Result<(), String> {
    let word_doc = format!(
        r#"<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>{title}</title>
<style>
  body {{ font-family: Calibri, "Segoe UI", Arial, sans-serif; font-size: 11pt; line-height: 1.5; color: #1c1917; max-width: 720px; margin: 24px auto; }}
  h1 {{ font-size: 20pt; color: #0c0a09; margin-top: 18pt; margin-bottom: 8pt; }}
  h2 {{ font-size: 15pt; color: #1c1917; margin-top: 14pt; margin-bottom: 6pt; }}
  h3 {{ font-size: 12.5pt; color: #292524; margin-top: 12pt; margin-bottom: 4pt; }}
  p {{ margin-bottom: 8pt; }}
  blockquote {{ border-left: 3pt solid #d97706; padding-left: 10pt; color: #57534e; font-style: italic; margin: 10pt 0; }}
  table {{ border-collapse: collapse; width: 100%; margin: 10pt 0; }}
  th, td {{ border: 1px solid #a8a29e; padding: 5pt 8pt; text-align: left; }}
  th {{ background-color: #f5f5f4; font-weight: bold; }}
  pre, code {{ font-family: Consolas, monospace; font-size: 9.5pt; background: #f5f5f4; }}
  img {{ max-width: 100%; height: auto; }}
</style>
</head>
<body>
{html_body}
</body>
</html>"#,
        title = title.replace('<', "&lt;").replace('>', "&gt;"),
        html_body = html_body
    );
    std::fs::write(&path, word_doc).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn read_image_as_data_uri(path: String) -> Result<ImageLoadResult, String> {
    let p = Path::new(&path);
    let bytes = std::fs::read(p).map_err(|e| e.to_string())?;
    let ext = p
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("png")
        .to_ascii_lowercase();
    let mime_type = match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        _ => "image/png",
    }
    .to_string();
    let base64_data = BASE64.encode(&bytes);
    let data_uri = format!("data:{};base64,{}", mime_type, base64_data);
    let file_name = p
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("image")
        .to_string();
    Ok(ImageLoadResult {
        data_uri,
        mime_type,
        base64_data,
        file_name,
    })
}

#[tauri::command]
pub async fn analyze_image_for_descriptor(
    state: State<'_, AppState>,
    document_id: String,
    section_id: Option<String>,
    image_label: String,
    mime_type: String,
    base64_data: String,
) -> Result<ImageDescriptorRecord, String> {
    let api_key = security::get_gemini_api_key()
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Gemini API key is not configured.".to_string())?;
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
    let client = GeminiClient::new()?;
    let prompt = "Provide a concise, factual, searchable visual description (2-4 sentences) of this image, including any visible text, labels, charts, numbers, or diagrams. Do not speculate beyond what is visible.";
    let desc = client
        .analyze_image(&api_key, &settings.gemini_model, &mime_type, &base64_data, prompt)
        .await?;
    let image_hash = scope::hash_text(&base64_data);
    state.db.save_image_descriptor(
        &document_id,
        section_id,
        &image_label,
        &image_hash,
        desc.trim(),
        Some(settings.gemini_model),
    )
}

#[tauri::command]
pub fn save_manual_image_descriptor(
    state: State<'_, AppState>,
    document_id: String,
    section_id: Option<String>,
    image_label: String,
    image_hash: String,
    hidden_descriptor: String,
) -> Result<ImageDescriptorRecord, String> {
    state.db.save_image_descriptor(
        &document_id,
        section_id,
        &image_label,
        &image_hash,
        hidden_descriptor.trim(),
        None,
    )
}

#[tauri::command]
pub fn list_image_descriptors(
    state: State<'_, AppState>,
    document_id: String,
) -> Result<Vec<ImageDescriptorRecord>, String> {
    state.db.list_image_descriptors(Some(&document_id))
}

#[tauri::command]
pub fn delete_image_descriptor(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_image_descriptor(&id)
}

#[tauri::command]
pub fn update_image_descriptor(
    state: State<'_, AppState>,
    id: String,
    image_label: String,
    hidden_descriptor: String,
) -> Result<(), String> {
    state
        .db
        .update_image_descriptor(&id, image_label.trim(), hidden_descriptor.trim())
}

#[tauri::command]
pub fn save_alignment_reference(
    state: State<'_, AppState>,
    document_id: String,
    reference_document_id: Option<String>,
    title: String,
    alignment_notes: String,
    excerpt_markdown: String,
    enabled: bool,
) -> Result<AlignmentReference, String> {
    state.db.save_alignment_reference(
        &document_id,
        reference_document_id,
        title.trim(),
        alignment_notes.trim(),
        &excerpt_markdown,
        enabled,
    )
}

#[tauri::command]
pub fn list_alignment_references(
    state: State<'_, AppState>,
    document_id: String,
) -> Result<Vec<AlignmentReference>, String> {
    state.db.list_alignment_references(&document_id)
}

#[tauri::command]
pub fn toggle_alignment_reference(
    state: State<'_, AppState>,
    id: String,
    enabled: bool,
) -> Result<(), String> {
    state.db.toggle_alignment_reference(&id, enabled)
}

#[tauri::command]
pub fn delete_alignment_reference(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_alignment_reference(&id)
}

#[tauri::command]
pub fn add_rejection_memory(
    state: State<'_, AppState>,
    document_id: Option<String>,
    original_text: String,
    proposed_text: String,
    reason: String,
) -> Result<RejectionMemory, String> {
    state
        .db
        .add_rejection_memory(document_id, &original_text, &proposed_text, reason.trim())
}

#[tauri::command]
pub fn list_rejection_memories(
    state: State<'_, AppState>,
    document_id: String,
) -> Result<Vec<RejectionMemory>, String> {
    state.db.list_rejection_memories(&document_id)
}

#[tauri::command]
pub fn parse_document_for_import(path: String) -> Result<ImportedDocumentPreview, String> {
    importer::parse_document_for_import(Path::new(&path))
}

#[tauri::command]
pub fn create_section_link(
    state: State<'_, AppState>,
    workspace_id: Option<String>,
    source_section_id: String,
    target_section_id: String,
    link_note: String,
) -> Result<SectionLinkRecord, String> {
    state.db.create_section_link(
        workspace_id,
        &source_section_id,
        &target_section_id,
        link_note.trim(),
    )
}

#[tauri::command]
pub fn list_section_links(
    state: State<'_, AppState>,
    workspace_id: Option<String>,
) -> Result<Vec<SectionLinkRecord>, String> {
    state.db.list_section_links(workspace_id.as_deref())
}

#[tauri::command]
pub fn clear_section_link_flag(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.clear_section_link_flag(&id)
}

#[tauri::command]
pub fn delete_section_link(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.db.delete_section_link(&id)
}

#[tauri::command]
pub async fn suggest_section_links(
    state: State<'_, AppState>,
    workspace_id: Option<String>,
    min_similarity: Option<f64>,
) -> Result<Vec<SuggestedSectionLink>, String> {
    let settings = state
        .db
        .get_app_settings(&state.default_backup_dir.to_string_lossy())?;
    search::suggest_section_links(
        &state.db,
        &settings,
        workspace_id.as_deref(),
        min_similarity.unwrap_or(0.45),
        15,
    )
    .await
}
