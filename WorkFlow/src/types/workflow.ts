export type PmpPhase =
  | "initiating"
  | "planning"
  | "executing"
  | "monitoring_controlling"
  | "closing";

export type DeliverableStatus =
  | "not_started"
  | "in_progress"
  | "at_risk"
  | "in_review"
  | "completed";

export type TaskStatus = "planned" | "active" | "blocked" | "done";

export type RiskCategory =
  | "risk"
  | "cost_assumption"
  | "schedule_assumption"
  | "resource_assumption"
  | "constraint";

export type RiskLevel = "low" | "medium" | "high";
export type RiskStatus = "open" | "mitigated" | "escalated" | "closed";

export type PmChallengeType =
  | "risk_assumption_challenge"
  | "schedule_suggestion_review"
  | "cost_resource_challenge"
  | "pmp_phase_gate_audit";

export type PmTargetArea = "deliverable" | "schedule" | "risks" | "context";
export type ChallengeSeverity = "minor" | "moderate" | "major";
export type ChallengeStatus = "open" | "saved" | "addressed" | "dismissed";

export interface PmpProject {
  id: string;
  name: string;
  description: string;
  project_manager: string;
  sponsor: string;
  linked_editor_workspace_id: string | null;
  linked_editor_workspace_name: string | null;
  linked_decision_room_id: string | null;
  linked_decision_room_name: string | null;
  baseline_budget: number;
  contingency_reserve_pct: number;
  start_date: string;
  target_end_date: string;
  created_at: string;
  updated_at: string;
}

export interface PmpDeliverable {
  id: string;
  project_id: string;
  phase: PmpPhase;
  title: string;
  owner: string;
  status: DeliverableStatus;
  due_date: string;
  constraints_notes: string;
  content_markdown: string;
  updated_at: string;
}

export interface ScheduleTask {
  id: string;
  project_id: string;
  wbs_code: string;
  title: string;
  phase: PmpPhase;
  owner_role: string;
  duration_days: number;
  start_date: string;
  end_date: string;
  dependencies: string;
  estimated_cost: number;
  resource_allocation: string;
  progress_pct: number;
  status: TaskStatus;
  notes: string;
  updated_at: string;
}

export interface RiskItem {
  id: string;
  project_id: string;
  title: string;
  category: RiskCategory;
  probability: RiskLevel;
  impact: RiskLevel;
  cost_exposure: number;
  mitigation_plan: string;
  owner: string;
  status: RiskStatus;
  updated_at: string;
}

export interface PmChallenge {
  id: string;
  project_id: string;
  deliverable_id: string | null;
  challenge_type: PmChallengeType;
  target_area: PmTargetArea;
  title: string;
  severity: ChallengeSeverity;
  explanation: string;
  evidence_gap: string;
  suggested_action: string;
  status: ChallengeStatus;
  model_id: string;
  created_at: string;
}

export interface PmMessage {
  id: string;
  project_id: string;
  role: "user" | "assistant";
  content: string;
  model_id: string;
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
  editorial_objective: string;
  audience: string;
  alignment_notes: string;
  content_markdown: string;
}

export interface EditorWorkspaceContextBundle {
  workspace_id: string;
  workspace_name: string;
  documents: EditorDocumentExcerpt[];
}

export interface DecisionRoomSummary {
  id: string;
  name: string;
  description: string;
  decision_count: number;
}

export interface DecisionRecordExcerpt {
  id: string;
  title: string;
  template_type: string;
  status: string;
  owner: string;
  approver: string;
  decision_date: string;
  summary: string;
  context_markdown: string;
  dissent_markdown: string;
  final_decision_markdown: string;
  open_challenges_count: number;
}

export interface DecisionRoomContextBundle {
  room_id: string;
  room_name: string;
  decisions: DecisionRecordExcerpt[];
}

export interface AppSettings {
  ai_provider: "gemini" | "lm_studio";
  default_model: string;
  lm_studio_base_url: string;
  lm_studio_model: string;
  offline_mode: boolean;
  editor_db_path: string;
  decision_room_db_path: string;
  backup_directory: string;
  backup_retention_count: number;
  auto_backup_on_exit: boolean;
}

export interface BackupInfo {
  file_name: string;
  file_path: string;
  size_bytes: number;
  created_at: string;
  integrity_ok: boolean;
}
