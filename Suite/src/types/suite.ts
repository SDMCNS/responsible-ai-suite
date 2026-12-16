export type SuiteMode = "editor" | "decision" | "workflow";

export interface UnifiedProject {
  id: string;
  name: string;
  description: string;
  project_manager: string;
  sponsor: string;
  baseline_budget: number;
  contingency_reserve_pct: number;
  start_date: string;
  target_end_date: string;
  last_active_mode: SuiteMode;
  created_at: string;
  updated_at: string;
}

export interface ProjectOverview {
  project: UnifiedProject;
  doc_count: number;
  open_editor_items: number;
  decision_count: number;
  challenged_decisions: number;
  deliverable_count: number;
  task_count: number;
  avg_progress_pct: number;
  open_high_risks: number;
  open_pm_challenges: number;
}

// --- Editor ---
export interface SuiteDocument {
  id: string;
  project_id: string;
  title: string;
  content_markdown: string;
  objective: string;
  audience: string;
  alignment_notes: string;
  word_count: number;
  updated_at: string;
}

export interface SuiteSectionLink {
  id: string;
  project_id: string;
  source_doc_id: string;
  source_heading: string;
  target_doc_id: string;
  target_heading: string;
  reason: string;
  needs_review: boolean;
  created_at: string;
}

export type EditorOperationType =
  | "critical"
  | "tone_audience"
  | "alignment"
  | "alternative_wording"
  | "assertions";

export interface EditorReviewItem {
  id: string;
  project_id: string;
  document_id: string;
  operation_type: EditorOperationType;
  section_heading: string;
  severity: "minor" | "moderate" | "major";
  title: string;
  explanation: string;
  original_text: string;
  suggested_text: string;
  status: "open" | "saved" | "resolved" | "dismissed";
  model_id: string;
  created_at: string;
}

export interface EditorMessage {
  id: string;
  project_id: string;
  document_id: string;
  role: "user" | "assistant";
  content: string;
  model_id: string;
  created_at: string;
}

// --- DecisionRoom ---
export type DecisionStatus =
  | "draft"
  | "deliberation"
  | "challenged"
  | "approved"
  | "deferred"
  | "superseded";

export interface DecisionOption {
  id: string;
  name: string;
  pros: string;
  cons: string;
  cost_risk: string;
  selected: boolean;
}

export interface DecisionRecord {
  id: string;
  project_id: string;
  template_type: string;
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
  created_at: string;
  updated_at: string;
}

export type DecisionChallengeType =
  | "pre_mortem"
  | "assumption_audit"
  | "option_stress_test"
  | "dissent_audit"
  | "commitment_check";

export interface DecisionChallenge {
  id: string;
  decision_id: string;
  challenge_type: DecisionChallengeType;
  severity: "minor" | "moderate" | "major";
  title: string;
  explanation: string;
  evidence_gap: string;
  status: "open" | "saved" | "addressed" | "dismissed";
  model_id: string;
  created_at: string;
}

export interface GovernanceMessage {
  id: string;
  decision_id: string;
  role: "user" | "assistant";
  content: string;
  model_id: string;
  created_at: string;
}

// --- WorkFlow ---
export type PmpPhase =
  | "initiating"
  | "planning"
  | "executing"
  | "monitoring_controlling"
  | "closing";

export interface PmpDeliverable {
  id: string;
  project_id: string;
  phase: PmpPhase;
  title: string;
  owner: string;
  status: "not_started" | "in_progress" | "at_risk" | "in_review" | "completed";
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
  status: "planned" | "active" | "blocked" | "done";
  notes: string;
  updated_at: string;
}

export type RiskLevel = "low" | "medium" | "high";

export interface RiskItem {
  id: string;
  project_id: string;
  title: string;
  category:
    | "risk"
    | "cost_assumption"
    | "schedule_assumption"
    | "resource_assumption"
    | "constraint";
  probability: RiskLevel;
  impact: RiskLevel;
  cost_exposure: number;
  mitigation_plan: string;
  owner: string;
  status: "open" | "mitigated" | "escalated" | "closed";
  updated_at: string;
}

export type PmChallengeType =
  | "risk_assumption_challenge"
  | "schedule_suggestion_review"
  | "cost_resource_challenge"
  | "pmp_phase_gate_audit";

export type PmTargetArea = "deliverable" | "schedule" | "risks" | "context";

export interface PmChallenge {
  id: string;
  project_id: string;
  deliverable_id: string | null;
  challenge_type: PmChallengeType;
  target_area: PmTargetArea;
  title: string;
  severity: "minor" | "moderate" | "major";
  explanation: string;
  evidence_gap: string;
  suggested_action: string;
  status: "open" | "saved" | "addressed" | "dismissed";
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

export interface AppSettings {
  ai_provider: "gemini" | "lm_studio";
  default_model: string;
  lm_studio_base_url: string;
  lm_studio_model: string;
  offline_mode: boolean;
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
