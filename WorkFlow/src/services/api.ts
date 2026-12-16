import { invoke } from "@tauri-apps/api/core";
import type {
  AppSettings,
  BackupInfo,
  DecisionRoomContextBundle,
  DecisionRoomSummary,
  EditorWorkspaceContextBundle,
  EditorWorkspaceSummary,
  PmChallenge,
  PmChallengeType,
  PmMessage,
  PmpDeliverable,
  PmpProject,
  RiskItem,
  ScheduleTask,
} from "../types/workflow";

export const api = {
  // Projects
  listProjects: () => invoke<PmpProject[]>("list_projects"),
  saveProject: (project: PmpProject) =>
    invoke<PmpProject>("save_project", { project }),
  deleteProject: (id: string) => invoke<void>("delete_project", { id }),

  // Deliverables
  listDeliverables: (projectId: string) =>
    invoke<PmpDeliverable[]>("list_deliverables", { projectId }),
  saveDeliverable: (deliverable: PmpDeliverable) =>
    invoke<PmpDeliverable>("save_deliverable", { deliverable }),
  deleteDeliverable: (id: string) =>
    invoke<void>("delete_deliverable", { id }),

  // Schedule Tasks
  listScheduleTasks: (projectId: string) =>
    invoke<ScheduleTask[]>("list_schedule_tasks", { projectId }),
  saveScheduleTask: (task: ScheduleTask) =>
    invoke<ScheduleTask>("save_schedule_task", { task }),
  deleteScheduleTask: (id: string) =>
    invoke<void>("delete_schedule_task", { id }),

  // Risk & Assumption Register
  listRiskItems: (projectId: string) =>
    invoke<RiskItem[]>("list_risk_items", { projectId }),
  saveRiskItem: (item: RiskItem) =>
    invoke<RiskItem>("save_risk_item", { item }),
  deleteRiskItem: (id: string) => invoke<void>("delete_risk_item", { id }),

  // AI PM Challenger & Deliberation
  listChallenges: (projectId: string) =>
    invoke<PmChallenge[]>("list_challenges", { projectId }),
  updateChallengeStatus: (id: string, status: string) =>
    invoke<void>("update_challenge_status", { id, status }),
  runPmChallenge: (
    project: PmpProject,
    activeDeliverableId: string | null,
    challengeType: PmChallengeType
  ) =>
    invoke<PmChallenge[]>("run_pm_challenge", {
      project,
      activeDeliverableId,
      challengeType,
    }),
  listMessages: (projectId: string) =>
    invoke<PmMessage[]>("list_messages", { projectId }),
  sendPmMessage: (project: PmpProject, content: string) =>
    invoke<PmMessage>("send_pm_message", { project, content }),

  // Bridges
  listEditorWorkspaces: () =>
    invoke<EditorWorkspaceSummary[]>("list_editor_workspaces"),
  loadEditorWorkspaceContext: (workspaceId: string) =>
    invoke<EditorWorkspaceContextBundle>("load_editor_workspace_context", {
      workspaceId,
    }),
  listDecisionRooms: () =>
    invoke<DecisionRoomSummary[]>("list_decision_rooms"),
  loadDecisionRoomContext: (roomId: string) =>
    invoke<DecisionRoomContextBundle>("load_decision_room_context", {
      roomId,
    }),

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
