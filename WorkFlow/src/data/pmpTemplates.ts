import { v4 as uuidv4 } from "uuid";
import type {
  PmpDeliverable,
  PmpPhase,
  PmpProject,
  RiskItem,
  ScheduleTask,
} from "../types/workflow";

export interface PmpPhaseMeta {
  id: PmpPhase;
  label: string;
  shortLabel: string;
  description: string;
}

export const PMP_PHASES: PmpPhaseMeta[] = [
  {
    id: "initiating",
    label: "1. Initiating",
    shortLabel: "Initiating",
    description: "Project Charter, Stakeholder Register & Business Case alignment.",
  },
  {
    id: "planning",
    label: "2. Planning",
    shortLabel: "Planning",
    description: "Scope (WBS), Schedule, Cost Baseline, Resource & Risk Plans.",
  },
  {
    id: "executing",
    label: "3. Executing",
    shortLabel: "Executing",
    description: "Deliverable execution, procurement, QA & stakeholder comms.",
  },
  {
    id: "monitoring_controlling",
    label: "4. Monitoring & Controlling",
    shortLabel: "M&C",
    description: "Integrated Change Control (CCB), EVM variance & gate tracking.",
  },
  {
    id: "closing",
    label: "5. Closing",
    shortLabel: "Closing",
    description: "Deliverable acceptance, operational handover & lessons learned.",
  },
];

export function createDefaultPmpDeliverables(projectId: string): PmpDeliverable[] {
  const now = new Date().toISOString();
  const defs: Array<Omit<PmpDeliverable, "id" | "project_id" | "updated_at">> = [
    {
      phase: "initiating",
      title: "Project Charter & Stakeholder Register",
      owner: "Project Manager",
      status: "in_progress",
      due_date: "",
      constraints_notes: "Requires Sponsor sign-off and alignment with Business Case.",
      content_markdown:
        "### 1. Project Purpose & Measurable Objectives\n- Objective:\n- Success Criteria:\n\n### 2. Authority & Key Stakeholders\n- Sponsor:\n- PM Authority & Escalation Path:",
    },
    {
      phase: "planning",
      title: "Scope, Schedule & Cost Baseline Plan",
      owner: "Project Manager",
      status: "not_started",
      due_date: "",
      constraints_notes: "Must include contingency reserve policy and critical-path dependencies.",
      content_markdown:
        "### 1. Scope Baseline (WBS)\n- In Scope:\n- Out of Scope:\n\n### 2. Cost & Contingency Assumptions\n- Baseline Budget:\n- Contingency Reserve:",
    },
    {
      phase: "planning",
      title: "Resource, Procurement & Quality Plan",
      owner: "Delivery Lead",
      status: "not_started",
      due_date: "",
      constraints_notes: "Verify FTE availability and long-lead vendor lead times.",
      content_markdown:
        "### 1. Resource & FTE Allocation\n- Core Team:\n- Specialist Contractors:\n\n### 2. Procurement & Quality Gates\n- Long-Lead Items:\n- Acceptance Standards:",
    },
    {
      phase: "executing",
      title: "Execution & Stakeholder Communications Log",
      owner: "Project Manager",
      status: "not_started",
      due_date: "",
      constraints_notes: "Maintain alignment with public/regulatory commitments.",
      content_markdown:
        "### 1. Deliverable Progress\n- Active Work Packages:\n\n### 2. Stakeholder Communications\n- Cadence & Commitments:",
    },
    {
      phase: "monitoring_controlling",
      title: "Integrated Change Control & Variance Report",
      owner: "CCB / PM",
      status: "not_started",
      due_date: "",
      constraints_notes: "No baseline change without formal CCB approval.",
      content_markdown:
        "### 1. Schedule & Cost Variance (EVM)\n- SPI / CPI Notes:\n\n### 2. Pending Change Requests\n- CR Log:",
    },
    {
      phase: "closing",
      title: "Final Acceptance, Handover & Lessons Learned",
      owner: "Operations & PM",
      status: "not_started",
      due_date: "",
      constraints_notes: "Requires operations readiness sign-off and punch-list closure.",
      content_markdown:
        "### 1. Deliverable Acceptance\n- Signed Acceptance Criteria:\n\n### 2. Operational Handover & Lessons Learned\n- Handover Owner:\n- Key Lessons:",
    },
  ];

  return defs.map((d) => ({
    id: uuidv4(),
    project_id: projectId,
    ...d,
    updated_at: now,
  }));
}

export function createNorthbridgePmpProjectBundle(): {
  project: PmpProject;
  deliverables: PmpDeliverable[];
  tasks: ScheduleTask[];
  risks: RiskItem[];
} {
  const now = new Date().toISOString();
  const projectId = uuidv4();

  const project: PmpProject = {
    id: projectId,
    name: "Northbridge BESS 2027 — Phase 1 PMP Workbench",
    description:
      "PMP delivery workbench for Phase 1 (40 MWh / 33 kV Substation BESS) linking Editor technical/finance docs and DecisionRoom governance records.",
    project_manager: "Alex Rivera, PMP",
    sponsor: "Executive Investment Board / CFO",
    linked_editor_workspace_id: null,
    linked_editor_workspace_name: null,
    linked_decision_room_id: null,
    linked_decision_room_name: null,
    baseline_budget: 14500000,
    contingency_reserve_pct: 10,
    start_date: "2027-01-15",
    target_end_date: "2027-12-15",
    created_at: now,
    updated_at: now,
  };

  const deliverables: PmpDeliverable[] = [
    {
      id: uuidv4(),
      project_id: projectId,
      phase: "initiating",
      title: "1.1 Phase 1 Project Charter & Stakeholder Matrix",
      owner: "Director of Grid Strategy / PM",
      status: "completed",
      due_date: "2027-02-01",
      constraints_notes:
        "CapEx ceiling £14.5M; Municipal Treasury Standing Orders Sec 12.4 requires 10% (£1.45M) contingency.",
      content_markdown:
        "### 1. Charter Mandate\nDeliver 40 MWh / 33 kV BESS at Substation North-A by Q4 2027 to achieve ≥99.4% feeder availability.\n\n### 2. Governance Boundary\n- **In Scope:** Civil works, LFP battery enclosures, inverter/transformer skids, 33 kV protection relay integration.\n- **Out of Scope:** Upstream 132 kV transmission upgrades.\n- **Note:** All hyperbolic 'zero-blackout' claims must be replaced with measurable frequency-stabilisation SLAs.",
      updated_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      phase: "planning",
      title: "2.1 Integrated Scope, Schedule & Cost Baseline",
      owner: "Alex Rivera, PMP",
      status: "at_risk",
      due_date: "2027-03-01",
      constraints_notes:
        "Task cost roll-up (£13.85M) leaves only £650k unallocated inside £14.5M cap—below the mandatory £1.45M (10%) reserve.",
      content_markdown:
        "### 1. Cost Baseline Tension\n- **Board CapEx Ceiling:** £14,500,000\n- **Current WBS Estimate:** £13,850,000\n- **Gap:** Only £650,000 remains vs. £1,450,000 mandatory 10% contingency.\n\n### 2. Schedule Critical Path\n1. Grid Interconnect Application (45d)\n2. Transformer & Inverter Procurement (120d lead time)\n3. Site Civil & Commissioning (90d)",
      updated_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      phase: "planning",
      title: "2.2 Oakridge Community & Permitting Plan",
      owner: "Stakeholder Lead",
      status: "in_review",
      due_date: "2027-02-20",
      constraints_notes:
        "Must honour open-house demos, baseline noise surveys, and neutral consultation tone.",
      content_markdown:
        "### 1. Community Commitments\n- Host two open-house technical demonstrations prior to planning submission.\n- Publish independent acoustic baseline (<42 dBA at boundary).\n- Maintain respectful engagement across all public briefs.",
      updated_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      phase: "executing",
      title: "3.1 EPC Procurement & Long-Lead Equipment",
      owner: "Procurement Lead",
      status: "in_progress",
      due_date: "2027-08-15",
      constraints_notes:
        "Single-source inverter lead time assumed at 120 days without secondary vendor buffer.",
      content_markdown:
        "### 1. Procurement Strategy\n- Issue RFP for LFP battery containers + PCS inverters.\n- Require UL 9540A thermal runaway test certification prior to Factory Acceptance Test (FAT).",
      updated_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      phase: "monitoring_controlling",
      title: "4.1 CCB Phase Gate & EVM Control Log",
      owner: "Alex Rivera, PMP",
      status: "not_started",
      due_date: "2027-09-30",
      constraints_notes:
        "Gate release requires Treasury contingency sign-off and Grid Ops relay-test witness.",
      content_markdown:
        "### 1. Gate Exit Criteria\n- Confirmed 10% contingency reserve allocation.\n- Zero unresolved major governance dissent.\n- Grid Ops SCADA telemetry dry-run passed.",
      updated_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      phase: "closing",
      title: "5.1 Commissioning Handover & Closure Report",
      owner: "Grid Operations & PM",
      status: "not_started",
      due_date: "2027-12-15",
      constraints_notes:
        "30-day reliability soak test required before final retention release.",
      content_markdown:
        "### 1. Handover Checklist\n- 30-day continuous frequency-response soak test.\n- As-built drawings & O&M manuals transferred to Grid Ops.",
      updated_at: now,
    },
  ];

  const tasks: ScheduleTask[] = [
    {
      id: uuidv4(),
      project_id: projectId,
      wbs_code: "1.1",
      title: "Charter & Stakeholder Sign-Off",
      phase: "initiating",
      owner_role: "Sponsor / PM",
      duration_days: 15,
      start_date: "2027-01-15",
      end_date: "2027-01-30",
      dependencies: "",
      estimated_cost: 50000,
      resource_allocation: "1 FTE PM, 0.5 FTE Legal",
      progress_pct: 100,
      status: "done",
      notes: "Signed by Executive Investment Board.",
      updated_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      wbs_code: "2.1",
      title: "Grid Interconnect & Protection Study",
      phase: "planning",
      owner_role: "Lead Grid Engineer",
      duration_days: 45,
      start_date: "2027-02-01",
      end_date: "2027-03-18",
      dependencies: "1.1",
      estimated_cost: 320000,
      resource_allocation: "2 FTE Grid Eng",
      progress_pct: 60,
      status: "active",
      notes: "Utility review queue can slip +30d if protection settings require iteration.",
      updated_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      wbs_code: "2.2",
      title: "Oakridge Acoustic Survey & Consultation",
      phase: "planning",
      owner_role: "Stakeholder Lead",
      duration_days: 30,
      start_date: "2027-02-01",
      end_date: "2027-03-03",
      dependencies: "1.1",
      estimated_cost: 180000,
      resource_allocation: "1 FTE Comms, Acoustic Consultant",
      progress_pct: 40,
      status: "active",
      notes: "Two open-house sessions scheduled.",
      updated_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      wbs_code: "3.1",
      title: "LFP Battery & PCS Inverter Procurement",
      phase: "executing",
      owner_role: "Procurement / EPC",
      duration_days: 120,
      start_date: "2027-03-19",
      end_date: "2027-07-17",
      dependencies: "2.1",
      estimated_cost: 8900000,
      resource_allocation: "1.5 FTE Procurement, EPC Vendor",
      progress_pct: 10,
      status: "planned",
      notes: "Assumes 120-day OEM factory lead time with no shipping delay.",
      updated_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      wbs_code: "3.2",
      title: "Substation Civil Works & Fire Suppression",
      phase: "executing",
      owner_role: "Civil / Safety Lead",
      duration_days: 75,
      start_date: "2027-05-01",
      end_date: "2027-07-15",
      dependencies: "2.2",
      estimated_cost: 2950000,
      resource_allocation: "Civil Contractor, 1 FTE HSE",
      progress_pct: 0,
      status: "planned",
      notes: "Overlaps with equipment delivery; requires permitting clearance.",
      updated_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      wbs_code: "4.1",
      title: "Site Integration, SCADA & Witness Testing",
      phase: "monitoring_controlling",
      owner_role: "Grid Ops / Commissioning",
      duration_days: 60,
      start_date: "2027-07-18",
      end_date: "2027-09-16",
      dependencies: "3.1, 3.2",
      estimated_cost: 1250000,
      resource_allocation: "2 FTE Grid Ops, EPC Commissioning",
      progress_pct: 0,
      status: "planned",
      notes: "Requires Grid Ops witness sign-off.",
      updated_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      wbs_code: "5.1",
      title: "30-Day Reliability Soak & Ops Handover",
      phase: "closing",
      owner_role: "Operations & PM",
      duration_days: 45,
      start_date: "2027-09-17",
      end_date: "2027-11-01",
      dependencies: "4.1",
      estimated_cost: 200000,
      resource_allocation: "1 FTE PM, 1 FTE Ops",
      progress_pct: 0,
      status: "planned",
      notes: "Leaves 44 days float before 2027-12-15 target end.",
      updated_at: now,
    },
  ];

  const risks: RiskItem[] = [
    {
      id: uuidv4(),
      project_id: projectId,
      title: "Contingency Reserve Shortfall vs. £14.5M CapEx Ceiling",
      category: "cost_assumption",
      probability: "high",
      impact: "high",
      cost_exposure: 800000,
      mitigation_plan:
        "Re-baseline Phase 1 scope or request formal Treasury waiver/uplift before RFP award.",
      owner: "Sponsor / CFO",
      status: "escalated",
      updated_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      title: "OEM Inverter & Transformer Lead-Time Slippage (>120 days)",
      category: "schedule_assumption",
      probability: "medium",
      impact: "high",
      cost_exposure: 650000,
      mitigation_plan:
        "Qualify secondary PCS supplier and insert liquidated-damages milestone clauses.",
      owner: "Procurement Lead",
      status: "open",
      updated_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      title: "Grid Ops Witness Testing Resource Bottleneck (Q3 2027)",
      category: "resource_assumption",
      probability: "medium",
      impact: "medium",
      cost_exposure: 250000,
      mitigation_plan:
        "Book Grid Ops commissioning engineers 90 days in advance and lock SCADA test window.",
      owner: "Lead Grid Engineer",
      status: "open",
      updated_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      title: "Oakridge Permitting Delay from Community Opposition",
      category: "risk",
      probability: "medium",
      impact: "high",
      cost_exposure: 420000,
      mitigation_plan:
        "Execute open-house demos and acoustic transparency commitments prior to formal filing.",
      owner: "Stakeholder Lead",
      status: "open",
      updated_at: now,
    },
  ];

  return { project, deliverables, tasks, risks };
}
