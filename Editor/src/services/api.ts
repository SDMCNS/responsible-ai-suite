import { invoke } from "@tauri-apps/api/core";
import type {
  AiPermissions,
  AlignmentReference,
  AppSettings,
  BackupInfo,
  DashboardSummary,
  DocumentRecord,
  DocumentSection,
  EditingScope,
  EditorialContext,
  EditorialMessage,
  EditorialObservation,
  EditorialSuggestion,
  RejectionMemory,
  ReviewConfiguration,
  ReviewSessionRecord,
  SectionLinkRecord,
  StyleGuide,
  SuggestedSectionLink,
  VersionSnapshot,
  VoiceSample,
  WorkspaceRecord,
} from "../types/editorial";

export interface SectionUpsert {
  id: string;
  parent_id: string | null;
  heading_level: number;
  heading_text: string;
  order_index: number;
  content_markdown: string;
}

export interface ReviewResultPayload {
  session: ReviewSessionRecord;
  observations: EditorialObservation[];
  suggestions: EditorialSuggestion[];
  rejected_out_of_scope_count: number;
}

export interface SearchResultItem {
  document_id: string;
  document_title: string;
  section_id: string | null;
  heading_text: string | null;
  snippet: string;
  score: number;
  bm25_score: number | null;
  semantic_score: number | null;
  method: string;
}

export interface SearchResponse {
  results: SearchResultItem[];
  hyde_passage: string | null;
  newly_embedded_count: number;
}

export interface ImageDescriptorRecord {
  id: string;
  document_id: string;
  section_id: string | null;
  image_label: string;
  image_hash: string;
  hidden_descriptor: string;
  model_id: string | null;
  created_at: string;
}

export interface ImageLoadResult {
  data_uri: string;
  mime_type: string;
  base64_data: string;
  file_name: string;
}

export interface ImportedBlock {
  id: string;
  heading_level: number;
  heading_text: string;
  body_markdown: string;
  suggested_by: string;
}

export interface ImportedDocumentPreview {
  title: string;
  source_format: string;
  blocks: ImportedBlock[];
}

export const api = {
  listWorkspaces: () => invoke<WorkspaceRecord[]>("list_workspaces"),
  createWorkspace: (name: string, description = "") =>
    invoke<WorkspaceRecord>("create_workspace", { name, description }),
  renameWorkspace: (id: string, name: string) =>
    invoke<void>("rename_workspace", { id, name }),
  deleteWorkspace: (id: string) => invoke<void>("delete_workspace", { id }),
  exportWorkspaceToFile: (workspaceId: string, path: string) =>
    invoke<void>("export_workspace_to_file", { workspaceId, path }),
  importWorkspaceFromFile: (path: string) =>
    invoke<WorkspaceRecord>("import_workspace_from_file", { path }),
  moveDocumentToWorkspace: (documentId: string, workspaceId: string) =>
    invoke<void>("move_document_to_workspace", { documentId, workspaceId }),

  listDocuments: () => invoke<DocumentRecord[]>("list_documents"),
  createDocument: (
    title: string,
    contentMarkdown: string,
    filePath: string | null = null,
    workspaceId: string | null = null
  ) =>
    invoke<DocumentRecord>("create_document", {
      title,
      contentMarkdown,
      filePath,
      workspaceId,
    }),
  getDocument: (id: string) => invoke<DocumentRecord | null>("get_document", { id }),
  saveDocument: (
    id: string,
    title: string,
    contentMarkdown: string,
    sections: SectionUpsert[],
    filePath: string | null = null,
    autosaveDirty = false
  ) =>
    invoke<DocumentRecord>("save_document", {
      id,
      title,
      contentMarkdown,
      sections,
      filePath,
      autosaveDirty,
    }),
  deleteDocument: (id: string) => invoke<void>("delete_document", { id }),
  listSections: (documentId: string) => invoke<DocumentSection[]>("list_sections", { documentId }),

  getEditorialContext: (documentId: string) =>
    invoke<EditorialContext>("get_editorial_context", { documentId }),
  saveEditorialContext: (context: EditorialContext) =>
    invoke<EditorialContext>("save_editorial_context", { context }),

  runAiReview: (params: {
    documentId: string;
    fullDocumentMarkdown: string;
    operationType: string;
    scope: EditingScope;
    permissions: AiPermissions;
    config: ReviewConfiguration;
  }) => invoke<ReviewResultPayload>("run_ai_review", params),

  sendEditorialMessage: (params: {
    documentId: string;
    sectionId: string | null;
    observationId: string | null;
    userMessage: string;
    scopeText: string;
  }) => invoke<EditorialMessage>("send_editorial_message", params),

  listEditorialMessages: (documentId: string, sectionId: string | null = null) =>
    invoke<EditorialMessage[]>("list_editorial_messages", { documentId, sectionId }),
  listReviewSessions: (documentId: string) =>
    invoke<ReviewSessionRecord[]>("list_review_sessions", { documentId }),
  listObservations: (documentId: string) =>
    invoke<EditorialObservation[]>("list_observations", { documentId }),
  updateObservationStatus: (
    id: string,
    status: string,
    assertionResolution: string | null = null
  ) => invoke<void>("update_observation_status", { id, status, assertionResolution }),

  listSuggestions: (documentId: string) =>
    invoke<EditorialSuggestion[]>("list_suggestions", { documentId }),
  applySuggestion: (
    suggestionId: string,
    currentDocumentMarkdown: string,
    editedText: string | null = null
  ) =>
    invoke<string>("apply_suggestion", {
      suggestionId,
      currentDocumentMarkdown,
      editedText,
    }),
  rejectSuggestion: (suggestionId: string) =>
    invoke<void>("reject_suggestion", { suggestionId }),

  createVersionSnapshot: (
    documentId: string,
    label: string,
    triggerType: string,
    contentMarkdown: string
  ) =>
    invoke<VersionSnapshot>("create_version_snapshot", {
      documentId,
      label,
      triggerType,
      contentMarkdown,
    }),
  listVersionSnapshots: (documentId: string) =>
    invoke<VersionSnapshot[]>("list_version_snapshots", { documentId }),

  listStyleGuides: (documentId: string | null = null) =>
    invoke<StyleGuide[]>("list_style_guides", { documentId }),
  saveStyleGuide: (guide: StyleGuide) => invoke<StyleGuide>("save_style_guide", { guide }),

  listVoiceSamples: () => invoke<VoiceSample[]>("list_voice_samples"),
  saveVoiceSample: (title: string, sampleText: string, enabled: boolean) =>
    invoke<VoiceSample>("save_voice_sample", { title, sampleText, enabled }),
  toggleVoiceSample: (id: string, enabled: boolean) =>
    invoke<void>("toggle_voice_sample", { id, enabled }),
  deleteVoiceSample: (id: string) => invoke<void>("delete_voice_sample", { id }),

  getAppSettings: () => invoke<AppSettings>("get_app_settings"),
  saveAppSettings: (settings: AppSettings) => invoke<void>("save_app_settings", { settings }),
  setGeminiApiKey: (apiKey: string) => invoke<void>("set_gemini_api_key", { apiKey }),
  hasGeminiApiKey: () => invoke<boolean>("has_gemini_api_key"),
  deleteGeminiApiKey: () => invoke<void>("delete_gemini_api_key"),
  testGeminiConnection: () => invoke<string>("test_gemini_connection"),
  listLmStudioModels: (baseUrl: string) =>
    invoke<string[]>("list_lm_studio_models", { baseUrl }),

  getDashboardSummary: (documentId: string) =>
    invoke<DashboardSummary>("get_dashboard_summary", { documentId }),
  searchLocal: (query: string) => invoke<SearchResultItem[]>("search_local", { query }),
  searchSections: (query: string, mode: "bm25" | "hyde" | "hybrid") =>
    invoke<SearchResponse>("search_sections", { query, mode }),
  listDirtyRecoveryDocuments: () => invoke<DocumentRecord[]>("list_dirty_recovery_documents"),

  createBackup: () => invoke<BackupInfo>("create_backup"),
  listBackups: () => invoke<BackupInfo[]>("list_backups"),
  restoreBackup: (backupPath: string) => invoke<void>("restore_backup", { backupPath }),

  exportMarkdownFile: (path: string, contentMarkdown: string) =>
    invoke<void>("export_markdown_file", { path, contentMarkdown }),
  importMarkdownFile: (path: string) => invoke<string>("import_markdown_file", { path }),
  exportDocFile: (path: string, title: string, htmlBody: string) =>
    invoke<void>("export_doc_file", { path, title, htmlBody }),

  readImageAsDataUri: (path: string) =>
    invoke<ImageLoadResult>("read_image_as_data_uri", { path }),
  analyzeImageForDescriptor: (params: {
    documentId: string;
    sectionId: string | null;
    imageLabel: string;
    mimeType: string;
    base64Data: string;
  }) => invoke<ImageDescriptorRecord>("analyze_image_for_descriptor", params),
  saveManualImageDescriptor: (params: {
    documentId: string;
    sectionId: string | null;
    imageLabel: string;
    imageHash: string;
    hiddenDescriptor: string;
  }) => invoke<ImageDescriptorRecord>("save_manual_image_descriptor", params),
  listImageDescriptors: (documentId: string) =>
    invoke<ImageDescriptorRecord[]>("list_image_descriptors", { documentId }),
  deleteImageDescriptor: (id: string) => invoke<void>("delete_image_descriptor", { id }),
  updateImageDescriptor: (id: string, imageLabel: string, hiddenDescriptor: string) =>
    invoke<void>("update_image_descriptor", { id, imageLabel, hiddenDescriptor }),

  saveAlignmentReference: (params: {
    documentId: string;
    referenceDocumentId: string | null;
    title: string;
    alignmentNotes: string;
    excerptMarkdown: string;
    enabled: boolean;
  }) => invoke<AlignmentReference>("save_alignment_reference", params),
  listAlignmentReferences: (documentId: string) =>
    invoke<AlignmentReference[]>("list_alignment_references", { documentId }),
  toggleAlignmentReference: (id: string, enabled: boolean) =>
    invoke<void>("toggle_alignment_reference", { id, enabled }),
  deleteAlignmentReference: (id: string) => invoke<void>("delete_alignment_reference", { id }),

  addRejectionMemory: (params: {
    documentId: string | null;
    originalText: string;
    proposedText: string;
    reason: string;
  }) => invoke<RejectionMemory>("add_rejection_memory", params),
  listRejectionMemories: (documentId: string) =>
    invoke<RejectionMemory[]>("list_rejection_memories", { documentId }),

  parseDocumentForImport: (path: string) =>
    invoke<ImportedDocumentPreview>("parse_document_for_import", { path }),

  createSectionLink: (params: {
    workspaceId: string | null;
    sourceSectionId: string;
    targetSectionId: string;
    linkNote: string;
  }) => invoke<SectionLinkRecord>("create_section_link", params),
  listSectionLinks: (workspaceId: string | null = null) =>
    invoke<SectionLinkRecord[]>("list_section_links", { workspaceId }),
  clearSectionLinkFlag: (id: string) => invoke<void>("clear_section_link_flag", { id }),
  deleteSectionLink: (id: string) => invoke<void>("delete_section_link", { id }),
  suggestSectionLinks: (workspaceId: string | null = null, minSimilarity = 0.45) =>
    invoke<SuggestedSectionLink[]>("suggest_section_links", { workspaceId, minSimilarity }),
};
