use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorkspaceRecord {
    pub id: String,
    pub name: String,
    pub description: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DocumentRecord {
    pub id: String,
    pub workspace_id: Option<String>,
    pub title: String,
    pub content_markdown: String,
    pub file_path: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub word_count: i64,
    pub autosave_dirty: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DocumentSection {
    pub id: String,
    pub document_id: String,
    pub parent_id: Option<String>,
    pub heading_level: i64,
    pub heading_text: String,
    pub order_index: i64,
    pub content_markdown: String,
    pub content_hash: String,
    pub editorial_status: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SectionUpsert {
    pub id: String,
    pub parent_id: Option<String>,
    pub heading_level: i64,
    pub heading_text: String,
    pub order_index: i64,
    pub content_markdown: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EditorialContext {
    pub document_id: String,
    pub intended_objective: String,
    pub problem_addressed: String,
    pub desired_outcome: String,
    pub decisions_supported: String,
    pub intended_readers: String,
    pub technical_knowledge: String,
    pub organisational_position: String,
    pub interests_concerns: String,
    pub document_type: String,
    pub formality: String,
    pub technical_depth: String,
    pub directness: String,
    pub diplomacy: String,
    pub persuasiveness: String,
    pub desired_detail: String,
    pub background_info: String,
    pub sensitivities: String,
    pub constraints: String,
    pub assumptions: String,
    pub key_messages: String,
    pub terminology_preferences: String,
    pub things_to_avoid: String,
    pub free_text: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReviewConfiguration {
    pub dimensions: Vec<String>,
    pub intervention_level: String,
    pub authorial_voice: String,
    pub feedback_approach: String,
    pub alternative_style: Option<String>,
    pub adversarial_persona: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiPermissions {
    pub read_selection: bool,
    pub read_section: bool,
    pub read_document: bool,
    pub read_context: bool,
    pub review: bool,
    pub suggest: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EditingScope {
    pub scope_type: String,
    pub section_id: Option<String>,
    pub target_text: String,
    pub target_hash: String,
    pub selection_from: Option<i64>,
    pub selection_to: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EditorialObservation {
    pub id: String,
    pub document_id: String,
    pub section_id: Option<String>,
    pub review_id: String,
    pub review_type: String,
    pub dimension: String,
    pub severity: String,
    pub title: String,
    pub explanation: String,
    pub quoted_text: Option<String>,
    pub out_of_scope: bool,
    pub status: String,
    pub assertion_category: Option<String>,
    pub assertion_resolution: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EditorialSuggestion {
    pub id: String,
    pub document_id: String,
    pub section_id: Option<String>,
    pub review_id: String,
    pub review_type: String,
    pub original_text: String,
    pub original_text_hash: String,
    pub proposed_text: String,
    pub rationale: String,
    pub change_category: String,
    pub substantive_warning: bool,
    pub model_id: String,
    pub review_config_json: String,
    pub status: String,
    pub edited_text: Option<String>,
    pub created_at: String,
    pub decided_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReviewSessionRecord {
    pub id: String,
    pub document_id: String,
    pub section_id: Option<String>,
    pub operation_type: String,
    pub scope_type: String,
    pub model_id: String,
    pub no_change_recommended: bool,
    pub summary: String,
    pub argument_map_json: Option<String>,
    pub prompt_tokens: Option<i64>,
    pub completion_tokens: Option<i64>,
    pub total_tokens: Option<i64>,
    pub transmitted_summary: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReviewResultPayload {
    pub session: ReviewSessionRecord,
    pub observations: Vec<EditorialObservation>,
    pub suggestions: Vec<EditorialSuggestion>,
    pub rejected_out_of_scope_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EditorialMessage {
    pub id: String,
    pub document_id: String,
    pub section_id: Option<String>,
    pub observation_id: Option<String>,
    pub role: String,
    pub content: String,
    pub model_id: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VersionSnapshot {
    pub id: String,
    pub document_id: String,
    pub label: String,
    pub trigger_type: String,
    pub content_markdown: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StyleGuide {
    pub id: String,
    pub document_id: Option<String>,
    pub name: String,
    pub preferred_terminology: String,
    pub acronym_definitions: String,
    pub capitalisation_rules: String,
    pub spelling_conventions: String,
    pub expressions_to_avoid: String,
    pub organisational_conventions: String,
    pub formatting_preferences: String,
    pub authorial_style_preferences: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VoiceSample {
    pub id: String,
    pub title: String,
    pub sample_text: String,
    pub enabled: bool,
    pub created_at: String,
}

fn default_llm_provider() -> String {
    "gemini".to_string()
}
fn default_embedding_provider() -> String {
    "gemini".to_string()
}
fn default_lm_studio_url() -> String {
    "http://localhost:1234/v1".to_string()
}
fn default_lm_studio_model() -> String {
    "local-model".to_string()
}
fn default_lm_studio_emb_model() -> String {
    "text-embedding-nomic-embed-text-v1.5".to_string()
}
fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub gemini_model: String,
    pub temperature: f64,
    pub max_output_tokens: i64,
    pub backup_directory: String,
    pub backup_retention_count: i64,
    pub auto_backup_on_exit: bool,
    pub history_retention_days: i64,
    pub autosave_interval_ms: i64,
    #[serde(default = "default_llm_provider")]
    pub llm_provider: String,
    #[serde(default = "default_embedding_provider")]
    pub embedding_provider: String,
    #[serde(default = "default_lm_studio_url")]
    pub lm_studio_base_url: String,
    #[serde(default = "default_lm_studio_model")]
    pub lm_studio_model: String,
    #[serde(default = "default_lm_studio_emb_model")]
    pub lm_studio_embedding_model: String,
    #[serde(default = "default_true")]
    pub highlight_on_jump: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupInfo {
    pub file_name: String,
    pub file_path: String,
    pub size_bytes: u64,
    pub created_at: String,
    pub integrity_ok: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SectionDashboardRow {
    pub section: DocumentSection,
    pub open_observations: i64,
    pub pending_suggestions: i64,
    pub accepted_suggestions: i64,
    pub rejected_suggestions: i64,
    pub unresolved_assertions: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashboardTotals {
    pub open_observations: i64,
    pub pending_suggestions: i64,
    pub accepted_suggestions: i64,
    pub rejected_suggestions: i64,
    pub unresolved_assertions: i64,
    pub sections_awaiting_review: i64,
    pub coherence_issues: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashboardSummary {
    pub document_id: String,
    pub sections: Vec<SectionDashboardRow>,
    pub totals: DashboardTotals,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchResultItem {
    pub document_id: String,
    pub document_title: String,
    pub section_id: Option<String>,
    pub heading_text: Option<String>,
    pub snippet: String,
    pub score: f64,
    pub bm25_score: Option<f64>,
    pub semantic_score: Option<f64>,
    pub method: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchResponse {
    pub results: Vec<SearchResultItem>,
    pub hyde_passage: Option<String>,
    pub newly_embedded_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SectionWithDocTitle {
    pub section_id: String,
    pub document_id: String,
    pub document_title: String,
    pub heading_text: String,
    pub content_markdown: String,
    pub content_hash: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SectionEmbeddingRecord {
    pub section_id: String,
    pub document_id: String,
    pub content_hash: String,
    pub model_id: String,
    pub embedding: Vec<f32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImageDescriptorRecord {
    pub id: String,
    pub document_id: String,
    pub section_id: Option<String>,
    pub image_label: String,
    pub image_hash: String,
    pub hidden_descriptor: String,
    pub model_id: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImageLoadResult {
    pub data_uri: String,
    pub mime_type: String,
    pub base64_data: String,
    pub file_name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AlignmentReference {
    pub id: String,
    pub document_id: String,
    pub reference_document_id: Option<String>,
    pub title: String,
    pub alignment_notes: String,
    pub excerpt_markdown: String,
    pub enabled: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RejectionMemory {
    pub id: String,
    pub document_id: Option<String>,
    pub original_text: String,
    pub proposed_text: String,
    pub reason: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImportedBlock {
    pub id: String,
    pub heading_level: i64, // 0 = body paragraph/block, 1-6 = heading
    pub heading_text: String,
    pub body_markdown: String,
    pub suggested_by: String, // "style" | "markdown" | "heuristic" | "body"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImportedDocumentPreview {
    pub title: String,
    pub source_format: String,
    pub blocks: Vec<ImportedBlock>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SectionLinkRecord {
    pub id: String,
    pub workspace_id: Option<String>,
    pub source_section_id: String,
    pub source_document_id: String,
    pub source_document_title: String,
    pub source_heading_text: String,
    pub target_section_id: String,
    pub target_document_id: String,
    pub target_document_title: String,
    pub target_heading_text: String,
    pub link_note: String,
    pub needs_review: bool,
    pub flagged_reason: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SuggestedSectionLink {
    pub source_section_id: String,
    pub source_document_id: String,
    pub source_document_title: String,
    pub source_heading_text: String,
    pub target_section_id: String,
    pub target_document_id: String,
    pub target_document_title: String,
    pub target_heading_text: String,
    pub similarity: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorkspaceExportBundle {
    pub format_version: i64,
    pub workspace: WorkspaceRecord,
    pub documents: Vec<DocumentRecord>,
    pub sections: Vec<DocumentSection>,
    pub editorial_contexts: Vec<EditorialContext>,
    pub alignment_references: Vec<AlignmentReference>,
    pub section_links: Vec<SectionLinkRecord>,
}
