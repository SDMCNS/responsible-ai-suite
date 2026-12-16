import { invoke } from "@tauri-apps/api/core";
import type {
  AppSettings,
  BackupInfo,
  ChallengeType,
  DecisionChallenge,
  DecisionRecord,
  EditorWorkspaceContextBundle,
  EditorWorkspaceSummary,
  GovernanceMessage,
  GovernanceRoom,
} from "../types/governance";

export const api = {
  listRooms: () => invoke<GovernanceRoom[]>("list_rooms"),
  createRoom: (name: string, description = "") =>
    invoke<GovernanceRoom>("create_room", { name, description }),

  listDecisions: (roomId: string | null = null) =>
    invoke<DecisionRecord[]>("list_decisions", { roomId }),
  saveDecision: (decision: DecisionRecord) =>
    invoke<DecisionRecord>("save_decision", { decision }),
  deleteDecision: (id: string) => invoke<void>("delete_decision", { id }),

  listChallenges: (decisionId: string) =>
    invoke<DecisionChallenge[]>("list_challenges", { decisionId }),
  updateChallengeStatus: (id: string, status: string) =>
    invoke<void>("update_challenge_status", { id, status }),
  runGovernanceChallenge: (decision: DecisionRecord, challengeType: ChallengeType) =>
    invoke<DecisionChallenge[]>("run_governance_challenge", { decision, challengeType }),

  listMessages: (decisionId: string) =>
    invoke<GovernanceMessage[]>("list_messages", { decisionId }),
  sendGovernanceMessage: (decision: DecisionRecord, userMessage: string) =>
    invoke<GovernanceMessage>("send_governance_message", { decision, userMessage }),

  listEditorWorkspaces: () =>
    invoke<EditorWorkspaceSummary[]>("list_editor_workspaces"),
  loadEditorWorkspaceContext: (workspaceId: string) =>
    invoke<EditorWorkspaceContextBundle>("load_editor_workspace_context", { workspaceId }),

  getAppSettings: () => invoke<AppSettings>("get_app_settings"),
  saveAppSettings: (settings: AppSettings) =>
    invoke<void>("save_app_settings", { settings }),
  setGeminiApiKey: (apiKey: string) => invoke<void>("set_gemini_api_key", { apiKey }),
  hasGeminiApiKey: () => invoke<boolean>("has_gemini_api_key"),
  deleteGeminiApiKey: () => invoke<void>("delete_gemini_api_key"),
  listLmStudioModels: (baseUrl: string) =>
    invoke<string[]>("list_lm_studio_models", { baseUrl }),
  testAiConnection: () => invoke<string>("test_ai_connection"),

  createBackup: () => invoke<BackupInfo>("create_backup"),
  listBackups: () => invoke<BackupInfo[]>("list_backups"),
  restoreBackup: (backupPath: string) => invoke<void>("restore_backup", { backupPath }),
  exportGovernanceFile: (path: string, content: string) =>
    invoke<void>("export_governance_file", { path, content }),
};
