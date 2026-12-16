import { invoke } from "@tauri-apps/api/core";
import type {
  AppSettings,
  BackupInfo,
  DecisionChallenge,
  DecisionChallengeType,
  DecisionRecord,
  EditorMessage,
  EditorOperationType,
  EditorReviewItem,
  GovernanceMessage,
  PmChallenge,
  PmChallengeType,
  PmMessage,
  PmpDeliverable,
  ProjectOverview,
  RiskItem,
  ScheduleTask,
  SuiteDocument,
  SuiteSectionLink,
  UnifiedProject,
} from "../types/suite";

export const api = {
  // Unified Projects
  listProjectOverviews: () =>
    invoke<ProjectOverview[]>("list_project_overviews"),
  saveProject: (project: UnifiedProject) =>
    invoke<UnifiedProject>("save_project", { project }),
  deleteProject: (id: string) => invoke<void>("delete_project", { id }),
  importLegacyProjects: () => invoke<number>("import_legacy_projects"),

  // Editor
  listDocuments: (projectId: string) =>
    invoke<SuiteDocument[]>("list_documents", { projectId }),
  saveDocument: (document: SuiteDocument) =>
    invoke<SuiteDocument>("save_document", { document }),
  deleteDocument: (id: string) => invoke<void>("delete_document", { id }),
  listSectionLinks: (projectId: string) =>
    invoke<SuiteSectionLink[]>("list_section_links", { projectId }),
  saveSectionLink: (link: SuiteSectionLink) =>
    invoke<SuiteSectionLink>("save_section_link", { link }),
  deleteSectionLink: (id: string) =>
    invoke<void>("delete_section_link", { id }),
  listEditorReviewItems: (documentId: string) =>
    invoke<EditorReviewItem[]>("list_editor_review_items", { documentId }),
  updateEditorReviewStatus: (id: string, status: string) =>
    invoke<void>("update_editor_review_status", { id, status }),
  runEditorReview: (
    project: UnifiedProject,
    document: SuiteDocument,
    operationType: EditorOperationType
  ) =>
    invoke<EditorReviewItem[]>("run_editor_review", {
      project,
      document,
      operationType,
    }),
  listEditorMessages: (documentId: string) =>
    invoke<EditorMessage[]>("list_editor_messages", { documentId }),
  sendEditorMessage: (
    project: UnifiedProject,
    document: SuiteDocument,
    content: string
  ) => invoke<EditorMessage>("send_editor_message", { project, document, content }),

  // DecisionRoom
  listDecisions: (projectId: string) =>
    invoke<DecisionRecord[]>("list_decisions", { projectId }),
  saveDecision: (decision: DecisionRecord) =>
    invoke<DecisionRecord>("save_decision", { decision }),
  deleteDecision: (id: string) => invoke<void>("delete_decision", { id }),
  listDecisionChallenges: (decisionId: string) =>
    invoke<DecisionChallenge[]>("list_decision_challenges", { decisionId }),
  updateDecisionChallengeStatus: (id: string, status: string) =>
    invoke<void>("update_decision_challenge_status", { id, status }),
  runDecisionChallenge: (
    project: UnifiedProject,
    decision: DecisionRecord,
    challengeType: DecisionChallengeType
  ) =>
    invoke<DecisionChallenge[]>("run_decision_challenge", {
      project,
      decision,
      challengeType,
    }),
  listGovernanceMessages: (decisionId: string) =>
    invoke<GovernanceMessage[]>("list_governance_messages", { decisionId }),
  sendGovernanceMessage: (
    project: UnifiedProject,
    decision: DecisionRecord,
    content: string
  ) =>
    invoke<GovernanceMessage>("send_governance_message", {
      project,
      decision,
      content,
    }),

  // WorkFlow
  listDeliverables: (projectId: string) =>
    invoke<PmpDeliverable[]>("list_deliverables", { projectId }),
  saveDeliverable: (deliverable: PmpDeliverable) =>
    invoke<PmpDeliverable>("save_deliverable", { deliverable }),
  deleteDeliverable: (id: string) =>
    invoke<void>("delete_deliverable", { id }),
  listScheduleTasks: (projectId: string) =>
    invoke<ScheduleTask[]>("list_schedule_tasks", { projectId }),
  saveScheduleTask: (task: ScheduleTask) =>
    invoke<ScheduleTask>("save_schedule_task", { task }),
  deleteScheduleTask: (id: string) =>
    invoke<void>("delete_schedule_task", { id }),
  listRiskItems: (projectId: string) =>
    invoke<RiskItem[]>("list_risk_items", { projectId }),
  saveRiskItem: (item: RiskItem) => invoke<RiskItem>("save_risk_item", { item }),
  deleteRiskItem: (id: string) => invoke<void>("delete_risk_item", { id }),
  listPmChallenges: (projectId: string) =>
    invoke<PmChallenge[]>("list_pm_challenges", { projectId }),
  updatePmChallengeStatus: (id: string, status: string) =>
    invoke<void>("update_pm_challenge_status", { id, status }),
  runPmChallenge: (
    project: UnifiedProject,
    activeDeliverableId: string | null,
    challengeType: PmChallengeType
  ) =>
    invoke<PmChallenge[]>("run_pm_challenge", {
      project,
      activeDeliverableId,
      challengeType,
    }),
  listPmMessages: (projectId: string) =>
    invoke<PmMessage[]>("list_pm_messages", { projectId }),
  sendPmMessage: (project: UnifiedProject, content: string) =>
    invoke<PmMessage>("send_pm_message", { project, content }),

  // Settings & Backups
  getAppSettings: () => invoke<AppSettings>("get_app_settings"),
  saveAppSettings: (settings: AppSettings) =>
    invoke<void>("save_app_settings", { settings }),
  setGeminiApiKey: (apiKey: string) =>
    invoke<void>("set_gemini_api_key", { apiKey }),
  hasGeminiApiKey: () => invoke<boolean>("has_gemini_api_key"),
  deleteGeminiApiKey: () => invoke<void>("delete_gemini_api_key"),
  listLmStudioModels: (baseUrl: string) =>
    invoke<string[]>("list_lm_studio_models", { baseUrl }),
  createBackup: () => invoke<BackupInfo>("create_backup"),
  listBackups: () => invoke<BackupInfo[]>("list_backups"),
  restoreBackup: (backupPath: string) =>
    invoke<void>("restore_backup", { backupPath }),
};
