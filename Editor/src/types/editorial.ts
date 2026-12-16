export type SectionEditorialStatus =
  | "not_reviewed"
  | "review_completed"
  | "observations_outstanding"
  | "suggestions_available"
  | "partially_resolved"
  | "reviewed_and_resolved";

export type DocumentType =
  | "technical_report"
  | "policy_paper"
  | "business_case"
  | "regulatory_submission"
  | "consultation_document"
  | "proposal"
  | "presentation_material"
  | "general_correspondence"
  | "other";

export type InterventionLevel = "light" | "moderate" | "extensive";
export type AuthorialVoiceMode = "strict" | "balanced" | "flexible";
export type FeedbackApproach =
  | "observations_only"
  | "observations_with_explanations"
  | "observations_with_suggestions"
  | "alternative_wording"
  | "detailed_critique";

export type ReviewDimension =
  | "structure"
  | "rhetoric"
  | "tone"
  | "language"
  | "critical_review"
  | "factual_discipline"
  | "audience_suitability"
  | "argument_strength";

export type ReviewOperationType =
  | "structural_review"
  | "rhetorical_review"
  | "tone_audience_review"
  | "language_clarity_review"
  | "alternative_wording"
  | "critical_review"
  | "hostile_fair_review"
  | "argument_mapping"
  | "assertion_detection"
  | "coherence_review"
  | "combined_review"
  | "socratic_brief"
  | "rushed_reader_audit"
  | "commitments_register"
  | "meaning_drift"
  | "alignment_review";

export type AlternativeWordingStyle =
  | "more_concise"
  | "more_direct"
  | "more_diplomatic"
  | "more_formal"
  | "more_persuasive"
  | "clearer"
  | "less_ambiguous"
  | "simpler_technical"
  | "stronger_argument"
  | "same_meaning_better_expression";

export type AdversarialPersona =
  | "sceptical_regulator"
  | "technical_specialist"
  | "disagreeing_stakeholder"
  | "time_poor_executive"
  | "adversely_affected_person"
  | "critical_academic"
  | "business_case_decision_maker";

export type EditingScopeType =
  | "document"
  | "section"
  | "subsection"
  | "paragraph"
  | "sentence"
  | "selection";

export type ChangeCategory =
  | "linguistic"
  | "structural"
  | "argumentative"
  | "substantive";

export type AssertionCategory =
  | "factual_assertion"
  | "interpretation"
  | "assumption"
  | "opinion"
  | "recommendation"
  | "conclusion";

export type AssertionResolution =
  | "unresolved"
  | "verified"
  | "intentional"
  | "requires_evidence"
  | "requires_qualification"
  | "not_applicable";

export interface WorkspaceRecord {
  id: string;
  name: string;
  description: string;
  created_at: string;
}

export interface DocumentRecord {
  id: string;
  workspace_id?: string | null;
  title: string;
  content_markdown: string;
  file_path: string | null;
  created_at: string;
  updated_at: string;
  word_count: number;
  autosave_dirty: boolean;
}

export interface DocumentSection {
  id: string;
  document_id: string;
  parent_id: string | null;
  heading_level: number; // 0 for preamble, 1-6 for H1-H6
  heading_text: string;
  order_index: number;
  content_markdown: string;
  content_hash: string;
  editorial_status: SectionEditorialStatus;
  created_at: string;
  updated_at: string;
}

export interface EditorialContext {
  document_id: string;
  intended_objective: string;
  problem_addressed: string;
  desired_outcome: string;
  decisions_supported: string;
  intended_readers: string;
  technical_knowledge: string;
  organisational_position: string;
  interests_concerns: string;
  document_type: DocumentType;
  formality: string;
  technical_depth: string;
  directness: string;
  diplomacy: string;
  persuasiveness: string;
  desired_detail: string;
  background_info: string;
  sensitivities: string;
  constraints: string;
  assumptions: string;
  key_messages: string;
  terminology_preferences: string;
  things_to_avoid: string;
  free_text: string;
  updated_at: string;
}

export interface ReviewConfiguration {
  dimensions: ReviewDimension[];
  intervention_level: InterventionLevel;
  authorial_voice: AuthorialVoiceMode;
  feedback_approach: FeedbackApproach;
  alternative_style?: AlternativeWordingStyle;
  adversarial_persona?: AdversarialPersona;
}

export interface AiPermissions {
  read_selection: boolean;
  read_section: boolean;
  read_document: boolean;
  read_context: boolean;
  review: boolean;
  suggest: boolean;
  // Apply is never permitted autonomously by AI (always false for AI)
}

export interface EditingScope {
  scope_type: EditingScopeType;
  section_id: string | null;
  target_text: string;
  target_hash: string;
  selection_from?: number;
  selection_to?: number;
}

export interface EditorialObservation {
  id: string;
  document_id: string;
  section_id: string | null;
  review_id: string;
  review_type: ReviewOperationType;
  dimension: string;
  severity: "info" | "minor" | "moderate" | "major";
  title: string;
  explanation: string;
  quoted_text: string | null;
  out_of_scope: boolean;
  status: "open" | "saved" | "acknowledged" | "resolved" | "dismissed";
  assertion_category?: AssertionCategory | null;
  assertion_resolution?: AssertionResolution | null;
  created_at: string;
}

export interface EditorialSuggestion {
  id: string;
  document_id: string;
  section_id: string | null;
  review_id: string;
  review_type: ReviewOperationType;
  original_text: string;
  original_text_hash: string;
  proposed_text: string;
  rationale: string;
  change_category: ChangeCategory;
  substantive_warning: boolean;
  model_id: string;
  review_config_json: string;
  status: "pending" | "accepted" | "rejected" | "edited_accepted" | "stale_blocked";
  edited_text?: string | null;
  created_at: string;
  decided_at?: string | null;
}

export interface ArgumentMapNode {
  id: string;
  node_type: "main_argument" | "supporting_argument" | "evidence" | "assumption" | "dependency" | "conclusion";
  summary: string;
  quoted_text?: string | null;
  children: ArgumentMapNode[];
}

export interface ReviewSessionRecord {
  id: string;
  document_id: string;
  section_id: string | null;
  operation_type: ReviewOperationType;
  scope_type: EditingScopeType;
  model_id: string;
  no_change_recommended: boolean;
  summary: string;
  argument_map_json?: string | null;
  prompt_tokens?: number | null;
  completion_tokens?: number | null;
  total_tokens?: number | null;
  transmitted_summary: string;
  created_at: string;
}

export interface EditorialMessage {
  id: string;
  document_id: string;
  section_id: string | null;
  observation_id: string | null;
  role: "user" | "assistant";
  content: string;
  model_id?: string | null;
  created_at: string;
}

export interface VersionSnapshot {
  id: string;
  document_id: string;
  label: string;
  trigger_type: "manual" | "autosave_interval" | "pre_suggestion_apply" | "pre_restore" | "recovery";
  content_markdown: string;
  created_at: string;
}

export interface StyleGuide {
  id: string;
  document_id: string | null; // null = global
  name: string;
  preferred_terminology: string;
  acronym_definitions: string;
  capitalisation_rules: string;
  spelling_conventions: string;
  expressions_to_avoid: string;
  organisational_conventions: string;
  formatting_preferences: string;
  authorial_style_preferences: string;
  updated_at: string;
}

export interface VoiceSample {
  id: string;
  title: string;
  sample_text: string;
  enabled: boolean;
  created_at: string;
}

export interface AlignmentReference {
  id: string;
  document_id: string;
  reference_document_id: string | null;
  title: string;
  alignment_notes: string;
  excerpt_markdown: string;
  enabled: boolean;
  created_at: string;
}

export interface RejectionMemory {
  id: string;
  document_id: string | null;
  original_text: string;
  proposed_text: string;
  reason: string;
  created_at: string;
}

export interface SectionLinkRecord {
  id: string;
  workspace_id: string | null;
  source_section_id: string;
  source_document_id: string;
  source_document_title: string;
  source_heading_text: string;
  target_section_id: string;
  target_document_id: string;
  target_document_title: string;
  target_heading_text: string;
  link_note: string;
  needs_review: boolean;
  flagged_reason: string;
  created_at: string;
}

export interface SuggestedSectionLink {
  source_section_id: string;
  source_document_id: string;
  source_document_title: string;
  source_heading_text: string;
  target_section_id: string;
  target_document_id: string;
  target_document_title: string;
  target_heading_text: string;
  similarity: number;
}

export interface AppSettings {
  gemini_model: string;
  temperature: number;
  max_output_tokens: number;
  backup_directory: string;
  backup_retention_count: number;
  auto_backup_on_exit: boolean;
  history_retention_days: number;
  autosave_interval_ms: number;
  llm_provider: "gemini" | "lm_studio";
  embedding_provider: "gemini" | "lm_studio";
  lm_studio_base_url: string;
  lm_studio_model: string;
  lm_studio_embedding_model: string;
  highlight_on_jump: boolean;
}

export interface BackupInfo {
  file_name: string;
  file_path: string;
  size_bytes: number;
  created_at: string;
  integrity_ok: boolean;
}

export interface DashboardSummary {
  document_id: string;
  sections: Array<{
    section: DocumentSection;
    open_observations: number;
    pending_suggestions: number;
    accepted_suggestions: number;
    rejected_suggestions: number;
    unresolved_assertions: number;
  }>;
  totals: {
    open_observations: number;
    pending_suggestions: number;
    accepted_suggestions: number;
    rejected_suggestions: number;
    unresolved_assertions: number;
    sections_awaiting_review: number;
    coherence_issues: number;
  };
}
