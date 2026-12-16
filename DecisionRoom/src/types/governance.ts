export type GovernanceTemplateType =
  | "pmp_pitch_business_case"
  | "pmp_charter"
  | "pmp_management_plan"
  | "pmp_risk_stakeholder_plan"
  | "pmp_change_control_gate"
  | "pmp_closeout"
  | "daci"
  | "adr"
  | "capital_gate"
  | "pre_mortem"
  | "board_resolution";

export type DecisionStatus =
  | "draft"
  | "deliberation"
  | "challenged"
  | "approved"
  | "deferred"
  | "superseded";

export type ChallengeType =
  | "pre_mortem"
  | "assumption_audit"
  | "option_stress_test"
  | "dissent_audit"
  | "commitment_check";

export interface DecisionOption {
  id: string;
  name: string;
  pros: string;
  cons: string;
  cost_risk: string;
  selected: boolean;
}

export interface GovernanceRoom {
  id: string;
  name: string;
  description: string;
  created_at: string;
}

export interface DecisionRecord {
  id: string;
  room_id: string;
  template_type: GovernanceTemplateType;
  title: string;
  status: DecisionStatus;
  owner: string;
  approver: string;
  decision_date: string;
  summary: string;
  context_markdown: string;
  options_json: string;
  dissent_markdown: string;
  final_decision_markdown: string;
  linked_editor_workspace_id: string | null;
  linked_editor_workspace_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface DecisionChallenge {
  id: string;
  decision_id: string;
  challenge_type: ChallengeType;
  severity: "info" | "minor" | "moderate" | "major";
  title: string;
  explanation: string;
  evidence_gap: string | null;
  status: "open" | "saved" | "addressed" | "dismissed";
  model_id: string;
  created_at: string;
}

export interface GovernanceMessage {
  id: string;
  decision_id: string;
  role: "user" | "assistant";
  content: string;
  model_id: string | null;
  created_at: string;
}

export interface EditorWorkspaceSummary {
  id: string;
  name: string;
  description: string;
  document_count: number;
}

export interface EditorDocumentExcerpt {
  id: string;
  title: string;
  word_count: number;
  content_markdown: string;
  editorial_objective: string;
  target_audience: string;
  sensitivities: string;
}

export interface EditorWorkspaceContextBundle {
  workspace_id: string;
  workspace_name: string;
  documents: EditorDocumentExcerpt[];
  flagged_links_count: number;
}

export interface AppSettings {
  gemini_model: string;
  temperature: number;
  max_output_tokens: number;
  editor_db_path: string;
  backup_directory: string;
  backup_retention_count: number;
  auto_backup_on_exit: boolean;
  llm_provider: "gemini" | "lm_studio";
  lm_studio_base_url: string;
  lm_studio_model: string;
}

export interface BackupInfo {
  file_name: string;
  file_path: string;
  size_bytes: number;
  created_at: string;
  integrity_ok: boolean;
}
