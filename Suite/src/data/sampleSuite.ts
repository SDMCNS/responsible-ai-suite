import { v4 as uuidv4 } from "uuid";
import type {
  DecisionOption,
  DecisionRecord,
  PmpDeliverable,
  PmpPhase,
  RiskItem,
  ScheduleTask,
  SuiteDocument,
  SuiteSectionLink,
  UnifiedProject,
} from "../types/suite";

export const PMP_PHASES: Array<{
  id: PmpPhase;
  label: string;
  shortLabel: string;
}> = [
  { id: "initiating", label: "1. Initiating", shortLabel: "Initiating" },
  { id: "planning", label: "2. Planning", shortLabel: "Planning" },
  { id: "executing", label: "3. Executing", shortLabel: "Executing" },
  {
    id: "monitoring_controlling",
    label: "4. Monitoring & Controlling",
    shortLabel: "M&C",
  },
  { id: "closing", label: "5. Closing", shortLabel: "Closing" },
];

export interface GovernanceTemplateDef {
  id: string;
  stage: string;
  name: string;
  subtitle: string;
  defaultSummary: string;
  defaultContext: string;
  defaultOptions: Omit<DecisionOption, "id">[];
  defaultDissent: string;
}

export const GOVERNANCE_TEMPLATES: GovernanceTemplateDef[] = [
  {
    id: "pmp_pitch_business_case",
    stage: "1. Initiation — Pitch",
    name: "PMP Project Pitch & Business Case",
    subtitle: "Strategic need, problem statement, high-level ROI/NPV, and Go-to-Charter gate.",
    defaultSummary: "Approve business case and authorise initiation of Project Charter.",
    defaultContext:
      "### 1. Business Need & Strategic Alignment\n- Problem / Opportunity:\n- Strategic Goal Alignment:\n\n### 2. High-Level Financial & Benefits Estimate\n- Estimated CapEx / OpEx:\n- Target Payback / NPV:",
    defaultOptions: [
      { name: "Proceed to Project Charter", pros: "Authorises formal scoping", cons: "Commits initiation effort", cost_risk: "Low Initiation Cost", selected: false },
      { name: "Defer / Request Discovery", pros: "Avoids premature commitment", cons: "Delays benefits", cost_risk: "Schedule Delay", selected: false },
    ],
    defaultDissent: "Record any Sponsor or Finance reservations about business case assumptions.",
  },
  {
    id: "pmp_charter",
    stage: "2. Initiation — Charter",
    name: "PMP Project Charter",
    subtitle: "Formal project authorisation, PM authority, high-level scope & exit criteria.",
    defaultSummary: "Formally authorise the project and assign Project Manager authority.",
    defaultContext:
      "### 1. Project Purpose & Measurable Objectives\n- Success Criteria:\n\n### 2. High-Level Scope & Boundaries\n- In Scope:\n- Out of Scope:",
    defaultOptions: [
      { name: "Sign & Issue Charter", pros: "Establishes governance authority", cons: "Locks initial scope boundaries", cost_risk: "Governed by Phase Gates", selected: false },
      { name: "Revise Scope / Authority", pros: "Clarifies boundaries before kickoff", cons: "Minor kickoff delay", cost_risk: "Low", selected: false },
    ],
    defaultDissent: "Document any stakeholder objections to scope boundaries or authority limits.",
  },
  {
    id: "pmp_management_plan",
    stage: "3. Planning — Baselines",
    name: "PMP Project Management Plan & Baselines",
    subtitle: "Scope (WBS), Schedule, Cost Baseline, Contingency Reserve & Procurement.",
    defaultSummary: "Approve integrated Scope, Schedule, and Cost Baselines for execution.",
    defaultContext:
      "### 1. Cost Baseline & Contingency Reserve\n- Approved CapEx / OpEx:\n- Contingency Reserve (% & Governance Rule):\n\n### 2. Schedule & Procurement Approach\n- Critical Path Milestones:",
    defaultOptions: [
      { name: "Approve Baselines with Contingency", pros: "Compliant with treasury & quality gates", cons: "Requires reserve allocation", cost_risk: "Controlled", selected: false },
      { name: "Hold Baseline Approval", pros: "Prevents under-funded execution", cons: "Delays RFP / procurement", cost_risk: "Schedule Risk", selected: false },
    ],
    defaultDissent: "Record Treasury, Engineering, or Quality objections to baseline estimates.",
  },
  {
    id: "pmp_risk_stakeholder_plan",
    stage: "4. Planning — Risk & Stakeholders",
    name: "PMP Risk, Stakeholder & Communications Plan",
    subtitle: "Risk register, probability/impact, early-warning triggers & consultation.",
    defaultSummary: "Approve Risk Response Plan and Stakeholder Engagement commitments.",
    defaultContext:
      "### 1. Top Project Risks\n- Risk 1:\n\n### 2. Stakeholder Engagement & Consultation\n- Public Commitments:",
    defaultOptions: [
      { name: "Adopt Risk & Consultation Plan", pros: "Proactive mitigation & community trust", cons: "Adds consultation lead time", cost_risk: "Low Cost / High Trust", selected: false },
      { name: "Proceed Without Expanded Consultation", pros: "Faster short-term schedule", cons: "High permitting & backlash risk", cost_risk: "High Reputational Risk", selected: false },
    ],
    defaultDissent: "Record unresolved community, regulatory, or operational risk concerns.",
  },
  {
    id: "pmp_change_control_gate",
    stage: "5. Monitoring & Control — CCB / Gate",
    name: "PMP Change Control / Phase Gate Decision",
    subtitle: "Stage-gate release or formal Change Request impact on Scope, Cost, and Schedule.",
    defaultSummary: "Evaluate stage-gate readiness or Change Request impact and record CCB decision.",
    defaultContext:
      "### 1. Gate / Change Request Summary\n- Baseline Impact (Scope / Cost / Schedule):\n\n### 2. Readiness & Compliance Evidence\n- Gate Exit Criteria Met:",
    defaultOptions: [
      { name: "Approve Gate / Change Request", pros: "Unblocks next delivery phase", cons: "Commits phase capital", cost_risk: "Per Gate Cap", selected: false },
      { name: "Conditional Approval", pros: "Advances work with binding guardrails", cons: "Requires follow-up verification", cost_risk: "Managed", selected: false },
      { name: "Reject / Defer", pros: "Protects baseline integrity", cons: "Delays phase start", cost_risk: "Schedule Impact", selected: false },
    ],
    defaultDissent: "Record dissenting CCB votes, conditions, and minority positions.",
  },
  {
    id: "pmp_closeout",
    stage: "6. Closing — Handover & Lessons",
    name: "PMP Project Close-Out & Lessons Learned",
    subtitle: "Deliverable acceptance, budget variance, operational handover & lessons learned.",
    defaultSummary: "Confirm formal deliverable acceptance, operational handover, and project closure.",
    defaultContext:
      "### 1. Deliverable Acceptance & Baseline Variance\n- Planned vs. Actual Cost:\n\n### 2. Operational Handover & Lessons Learned\n- Handover Owner:",
    defaultOptions: [
      { name: "Approve Formal Closure & Handover", pros: "Releases project team & closes accounts", cons: "Transfers residual ops ownership", cost_risk: "Closed", selected: false },
    ],
    defaultDissent: "Note any unresolved punch-list items or conditional handover acceptances.",
  },
];

export function createDecisionFromTemplate(
  projectId: string,
  templateId: string,
  title: string
): DecisionRecord {
  const tpl =
    GOVERNANCE_TEMPLATES.find((t) => t.id === templateId) ?? GOVERNANCE_TEMPLATES[0];
  const now = new Date().toISOString();
  return {
    id: uuidv4(),
    project_id: projectId,
    template_type: tpl.id,
    title: title.trim() || tpl.name,
    status: "draft",
    owner: "Project Manager",
    approver: "Sponsor / Governance Board",
    decision_date: now.slice(0, 10),
    summary: tpl.defaultSummary,
    context_markdown: tpl.defaultContext,
    options_json: JSON.stringify(
      tpl.defaultOptions.map((o) => ({ id: uuidv4(), ...o }))
    ),
    dissent_markdown: tpl.defaultDissent,
    final_decision_markdown: "",
    created_at: now,
    updated_at: now,
  };
}

export function createNorthbridgeUnifiedBundle(): {
  project: UnifiedProject;
  documents: SuiteDocument[];
  sectionLinks: SuiteSectionLink[];
  decisions: DecisionRecord[];
  deliverables: PmpDeliverable[];
  tasks: ScheduleTask[];
  risks: RiskItem[];
} {
  const now = new Date().toISOString();
  const projectId = uuidv4();

  const project: UnifiedProject = {
    id: projectId,
    name: "Northbridge BESS 2027",
    description:
      "120 MWh Municipal Battery Energy Storage System across 3 phases — unified authoring, governance, and PMP delivery.",
    project_manager: "Alex Rivera, PMP",
    sponsor: "Executive Investment Board / CFO",
    baseline_budget: 14500000,
    contingency_reserve_pct: 10,
    start_date: "2027-01-15",
    target_end_date: "2027-12-15",
    last_active_mode: "editor",
    created_at: now,
    updated_at: now,
  };

  const docProposalId = uuidv4();
  const docCfoId = uuidv4();
  const docOakridgeId = uuidv4();
  const docGridId = uuidv4();

  const documents: SuiteDocument[] = [
    {
      id: docProposalId,
      project_id: projectId,
      title: "Grid-Scale Battery Storage Proposal (2027)",
      objective: "Secure Executive Investment Board approval for Phase 1–3 BESS rollout.",
      audience: "Executive Investment Board & Municipal Council",
      alignment_notes:
        "Must align with CFO 10% contingency rule and Oakridge respectful consultation tone.",
      word_count: 140,
      updated_at: now,
      content_markdown:
        "# Executive Summary\nNorthbridge proposes a 120 MWh Battery Energy Storage System (BESS) across three 33 kV substations. This investment is guaranteed to eliminate all blackout risks across the northern wards by 2029 with an 18-month payback.\n\n## Section 2: Capital Requirements\nPhase 1 requires £14.5M CapEx, which covers all EPC and equipment costs.\n\n## Section 3: Community Impact\nCritics of the Oakridge substation site are simply ignoring basic physics and represent a vocal minority delaying grid modernisation.",
    },
    {
      id: docCfoId,
      project_id: projectId,
      title: "CFO Capital Allocation & Risk Memo",
      objective: "Enforce Municipal Treasury Standing Orders on first-of-a-kind grid assets.",
      audience: "Project Sponsor & Investment Board",
      alignment_notes: "Binding 10% contingency reserve and 4.5-year minimum payback floor.",
      word_count: 95,
      updated_at: now,
      content_markdown:
        "# Capital Ceiling & Payback Assumptions\nUnder Municipal Treasury Standing Orders Section 12.4, all first-of-a-kind grid assets must carry a minimum 10% (£1.45M) ring-fenced capital contingency within the approved £14.5M Phase 1 CapEx ceiling. Realistic payback is 4.5 years—claims of 18-month breakeven are unsupported.",
    },
    {
      id: docOakridgeId,
      project_id: projectId,
      title: "Oakridge Community Consultation Brief",
      objective: "Establish constructive public engagement and acoustic transparency.",
      audience: "Oakridge Residents & Planning Committee",
      alignment_notes: "Mandatory two open-house demos and independent <42 dBA baseline survey.",
      word_count: 85,
      updated_at: now,
      content_markdown:
        "# Public Engagement Commitments\nNorthbridge commits to hosting two open-house technical demonstrations at Oakridge Community Hall, publishing independent acoustic baseline surveys (<42 dBA at boundary), and addressing resident safety questions transparently.",
    },
    {
      id: docGridId,
      project_id: projectId,
      title: "Grid Code & Fire Safety Compliance Annex",
      objective: "Define technical telemetry, UL 9540A, and 33 kV protection standards.",
      audience: "Grid Operations & HSE",
      alignment_notes: "Requires Grid Ops witness testing and 30-day reliability soak test.",
      word_count: 75,
      updated_at: now,
      content_markdown:
        "# Technical & Safety Guardrails\nAll LFP battery enclosures must hold UL 9540A thermal runaway certification. BESS cannot prevent upstream 132 kV transmission blackouts; performance is governed by measurable frequency-stabilisation SLAs (≥99.4% feeder availability).",
    },
  ];

  const sectionLinks: SuiteSectionLink[] = [
    {
      id: uuidv4(),
      project_id: projectId,
      source_doc_id: docProposalId,
      source_heading: "Section 2: Capital Requirements",
      target_doc_id: docCfoId,
      target_heading: "Capital Ceiling & Payback Assumptions",
      reason: "Phase 1 £14.5M CapEx figure must ring-fence 10% (£1.45M) contingency.",
      needs_review: true,
      created_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      source_doc_id: docProposalId,
      source_heading: "Section 3: Community Impact",
      target_doc_id: docOakridgeId,
      target_heading: "Public Engagement Commitments",
      reason: "Dismissive proposal language conflicts with Oakridge consultation commitments.",
      needs_review: true,
      created_at: now,
    },
  ];

  const decisions: DecisionRecord[] = [
    {
      id: uuidv4(),
      project_id: projectId,
      template_type: "pmp_pitch_business_case",
      title: "1. Project Pitch & Business Case — Northbridge BESS 2027",
      status: "approved",
      owner: "Director of Grid Strategy",
      approver: "Executive Investment Board",
      decision_date: "2027-01-10",
      summary: "Authorise Charter initiation for 120 MWh municipal BESS across three 33 kV substations.",
      context_markdown:
        "### 1. Business Need\nPeak demand rising 4.1% annually; 19 unplanned feeder trips (>45 min).\n\n### 2. High-Level Financial Estimate\nTotal £41.5M across 3 phases (Phase 1: £14.5M). Hyperbolic 'zero-blackout' claims must be downgraded to measurable SLAs.",
      options_json: JSON.stringify([
        { id: uuidv4(), name: "Proceed to Project Charter (Phase 1–3)", pros: "Captures £42M line deferral", cons: "Requires strict contingency discipline", cost_risk: "£14.5M Phase 1 Cap", selected: true },
        { id: uuidv4(), name: "Defer to 2028", pros: "Preserves short-term cash", cons: "Misses reliability window", cost_risk: "High Feeder Risk", selected: false },
      ]),
      dissent_markdown: "Grid Ops noted BESS cannot prevent upstream 132 kV transmission outages.",
      final_decision_markdown: "Approved for Charter initiation with measurable SLA framing.",
      created_at: now,
      updated_at: now,
    },
    {
      id: uuidv4(),
      project_id: projectId,
      template_type: "pmp_management_plan",
      title: "2. Phase 1 Cost Baseline & 10% Contingency Gate",
      status: "challenged",
      owner: "Alex Rivera, PMP",
      approver: "CFO / CCB",
      decision_date: "2027-02-15",
      summary: "Resolve £800k contingency shortfall inside the £14.5M Phase 1 CapEx ceiling.",
      context_markdown:
        "### Baseline Tension\nCurrent WBS task cost roll-up is £13.85M, leaving only £650k unallocated inside £14.5M vs. the mandatory £1.45M (10%) Treasury reserve.",
      options_json: JSON.stringify([
        { id: uuidv4(), name: "Re-baseline Scope to Free £800k Reserve", pros: "Meets Standing Orders Sec 12.4", cons: "Trims non-critical civil scope", cost_risk: "Compliant", selected: false },
        { id: uuidv4(), name: "Request Formal Board Uplift (+£800k)", pros: "Preserves full Phase 1 scope", cons: "Requires Board re-approval", cost_risk: "Medium Delay", selected: false },
      ]),
      dissent_markdown: "CFO objects to issuing RFP without full 10% ring-fenced contingency.",
      final_decision_markdown: "",
      created_at: now,
      updated_at: now,
    },
  ];

  const deliverables: PmpDeliverable[] = [
    {
      id: uuidv4(),
      project_id: projectId,
      phase: "initiating",
      title: "1.1 Phase 1 Project Charter & Stakeholder Matrix",
      owner: "Director of Grid Strategy / PM",
      status: "completed",
      due_date: "2027-02-01",
      constraints_notes: "CapEx ceiling £14.5M; Treasury Sec 12.4 requires 10% (£1.45M) reserve.",
      content_markdown:
        "### 1. Charter Mandate\nDeliver 40 MWh / 33 kV BESS at Substation North-A by Q4 2027 (≥99.4% availability).\n\n### 2. Scope Boundary\n- **In Scope:** Civil works, LFP enclosures, PCS inverters, 33 kV protection.\n- **Out of Scope:** Upstream 132 kV transmission upgrades.",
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
      constraints_notes: "WBS cost (£13.85M) leaves £650k headroom vs £1.45M mandatory reserve.",
      content_markdown:
        "### 1. Cost Baseline Tension\n- **Board CapEx Ceiling:** £14,500,000\n- **Current WBS Estimate:** £13,850,000\n- **Reserve Gap:** £800,000 shortfall against 10% policy.",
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
      constraints_notes: "Must honour open-house demos and <42 dBA acoustic baseline.",
      content_markdown:
        "### Community Commitments\n- Host two open-house demos.\n- Publish independent acoustic survey before planning submission.",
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
      constraints_notes: "120-day OEM inverter lead time without secondary supplier buffer.",
      content_markdown:
        "### Procurement Strategy\nIssue RFP for UL 9540A certified LFP containers and PCS inverters.",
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
      constraints_notes: "Requires Treasury reserve sign-off and Grid Ops witness test.",
      content_markdown: "### Gate Exit Criteria\nConfirm 10% contingency and SCADA dry-run.",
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
      constraints_notes: "30-day reliability soak test required before retention release.",
      content_markdown: "### Handover\n30-day continuous frequency-response soak test.",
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
      notes: "Utility review queue can slip +30d.",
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
      notes: "Single-source 120d OEM lead time.",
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
      notes: "Requires permitting clearance.",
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
      notes: "44 days float before 2027-12-15 target.",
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
      mitigation_plan: "Re-baseline Phase 1 scope or request Treasury waiver/uplift before RFP.",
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
      mitigation_plan: "Qualify secondary PCS supplier and add milestone LD clauses.",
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
      mitigation_plan: "Book Grid Ops commissioning engineers 90 days in advance.",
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
      mitigation_plan: "Execute open-house demos and acoustic transparency commitments.",
      owner: "Stakeholder Lead",
      status: "open",
      updated_at: now,
    },
  ];

  return {
    project,
    documents,
    sectionLinks,
    decisions,
    deliverables,
    tasks,
    risks,
  };
}

export type UnifiedProjectBundle = ReturnType<typeof createNorthbridgeUnifiedBundle>;

export function createAllSampleSuiteBundles(): UnifiedProjectBundle[] {
  const now = new Date().toISOString();

  // 2. Healthcare / Regulatory: St. Jude Clinical AI Triage Rollout
  const medId = uuidv4();
  const medDoc1 = uuidv4();
  const medDoc2 = uuidv4();
  const medDoc3 = uuidv4();
  const medBundle: UnifiedProjectBundle = {
    project: {
      id: medId,
      name: "St. Jude Clinical AI Triage Rollout",
      description:
        "ED sepsis & acuity triage decision-support rollout across 4 hospital campuses with FDA SaMD and Nursing Safety guardrails.",
      project_manager: "Dr. Maya Lin, PMP",
      sponsor: "Chief Medical Officer",
      baseline_budget: 2800000,
      contingency_reserve_pct: 15,
      start_date: "2027-02-01",
      target_end_date: "2027-10-30",
      last_active_mode: "workflow",
      created_at: now,
      updated_at: now,
    },
    documents: [
      {
        id: medDoc1,
        project_id: medId,
        title: "Clinical AI Triage Pilot Proposal",
        objective: "Obtain CMO and Clinical Safety Board sign-off for ED shadow-mode trial.",
        audience: "Clinical Safety Board & Hospital Executives",
        alignment_notes: "Must align with FDA SaMD human-in-the-loop rules and nursing workload cap.",
        word_count: 85,
        updated_at: now,
        content_markdown:
          "# Clinical Objective\nDeploy AI acuity scoring in Emergency Departments to flag early sepsis 45 minutes faster.\n\n## Section 2: Accuracy Claim\nVendor benchmarks show 98% sensitivity across all patient cohorts, eliminating missed sepsis escalations.\n\n## Section 3: Nursing Workflow\nAlerts will auto-page attending physicians and add a mandatory 3-field override form for triage nurses.",
      },
      {
        id: medDoc2,
        project_id: medId,
        title: "FDA SaMD & Clinical Safety Memo",
        objective: "Enforce non-autonomous clinical decision support and subgroup bias auditing.",
        audience: "IRB, Legal & Clinical Informatics",
        alignment_notes: "Prohibits autonomous triage routing; requires rural & elderly cohort validation.",
        word_count: 72,
        updated_at: now,
        content_markdown:
          "# Regulatory & Safety Guardrails\nVendor 98% sensitivity was measured on a single urban dataset. Deployment requires local shadow-mode validation across geriatric and rural transfer cohorts. The system must remain purely advisory—clinicians retain full triage authority.",
      },
      {
        id: medDoc3,
        project_id: medId,
        title: "Nursing Workflow & Alert-Fatigue Brief",
        objective: "Prevent triage bottleneck and cognitive overload during peak ED shifts.",
        audience: "Chief Nursing Officer & ED Charge Nurses",
        alignment_notes: "Zero extra mandatory clicks during Code Blue / Level-1 trauma.",
        word_count: 58,
        updated_at: now,
        content_markdown:
          "# Triage Nurse Constraints\nED nurses already process 18–24 patients/hour at peak. Adding a mandatory 3-field override form will increase door-to-bed latency and trigger alert fatigue. Overrides must be one-tap optional.",
      },
    ],
    sectionLinks: [
      {
        id: uuidv4(),
        project_id: medId,
        source_doc_id: medDoc1,
        source_heading: "Section 2: Accuracy Claim",
        target_doc_id: medDoc2,
        target_heading: "Regulatory & Safety Guardrails",
        reason: "98% sensitivity claim conflicts with unvalidated local subgroup requirement.",
        needs_review: true,
        created_at: now,
      },
      {
        id: uuidv4(),
        project_id: medId,
        source_doc_id: medDoc1,
        source_heading: "Section 3: Nursing Workflow",
        target_doc_id: medDoc3,
        target_heading: "Triage Nurse Constraints",
        reason: "Mandatory 3-field override form violates nursing alert-fatigue guardrail.",
        needs_review: true,
        created_at: now,
      },
    ],
    decisions: [
      {
        id: uuidv4(),
        project_id: medId,
        template_type: "pmp_charter",
        title: "1. Clinical AI Pilot Charter & Shadow-Mode Gate",
        status: "approved",
        owner: "Dr. Maya Lin, PMP",
        approver: "Chief Medical Officer",
        decision_date: "2027-02-05",
        summary: "Authorise 90-day silent shadow-mode trial with zero live clinical routing.",
        context_markdown: "### Scope\nSilent logging in EHR only; no nurse popups during shadow phase.",
        options_json: JSON.stringify([
          { id: uuidv4(), name: "90-Day Shadow-Mode Trial First", pros: "Validates local bias safely", cons: "Delays live go-live by 90d", cost_risk: "Low Clinical Risk", selected: true },
          { id: uuidv4(), name: "Immediate Live Rollout", pros: "Faster headline timeline", cons: "Unvalidated subgroup bias", cost_risk: "High Patient Risk", selected: false },
        ]),
        dissent_markdown: "Emergency Nursing Union requested explicit one-tap dismiss commitment before Phase 2.",
        final_decision_markdown: "Approved for shadow-mode only; live alerts gated on subgroup audit.",
        created_at: now,
        updated_at: now,
      },
      {
        id: uuidv4(),
        project_id: medId,
        template_type: "pmp_change_control_gate",
        title: "2. Live Alert UX & Subgroup Bias Gate",
        status: "challenged",
        owner: "Clinical Informatics Lead",
        approver: "Clinical Safety Board",
        decision_date: "2027-05-15",
        summary: "Approve live nurse-facing alert UX and geriatric sensitivity threshold.",
        context_markdown: "### Open Tension\nProposal still specifies a 3-field mandatory override vs. CNO one-tap rule.",
        options_json: JSON.stringify([
          { id: uuidv4(), name: "One-Tap Advisory Banner", pros: "Meets nursing latency SLA", cons: "Less structured override telemetry", cost_risk: "Controlled", selected: false },
        ]),
        dissent_markdown: "CNO will veto go-live if mandatory 3-field form remains.",
        final_decision_markdown: "",
        created_at: now,
        updated_at: now,
      },
    ],
    deliverables: [
      {
        id: uuidv4(),
        project_id: medId,
        phase: "initiating",
        title: "1.1 Clinical AI Charter & IRB Submission",
        owner: "Dr. Maya Lin, PMP",
        status: "completed",
        due_date: "2027-02-15",
        constraints_notes: "Advisory-only SaMD classification; 15% contingency reserve.",
        content_markdown: "### Charter\nShadow-mode validation across 4 campuses.",
        updated_at: now,
      },
      {
        id: uuidv4(),
        project_id: medId,
        phase: "planning",
        title: "2.1 EHR FHIR Integration & Subgroup Validation Plan",
        owner: "Clinical Informatics Lead",
        status: "in_progress",
        due_date: "2027-03-20",
        constraints_notes: "Must test geriatric (>75) and rural transfer cohorts.",
        content_markdown: "### Validation\nMinimum 2,500 historical encounters before live gate.",
        updated_at: now,
      },
      {
        id: uuidv4(),
        project_id: medId,
        phase: "executing",
        title: "3.1 Shadow-Mode Trial & Nurse Co-Design",
        owner: "ED Nursing Lead",
        status: "in_progress",
        due_date: "2027-06-30",
        constraints_notes: "Alert false-positive rate must stay <8%.",
        content_markdown: "### Co-Design\nWeekly shift feedback sessions with triage nurses.",
        updated_at: now,
      },
      {
        id: uuidv4(),
        project_id: medId,
        phase: "monitoring_controlling",
        title: "4.1 Clinical Safety & Drift Monitoring Log",
        owner: "CMO Safety Committee",
        status: "not_started",
        due_date: "2027-08-30",
        constraints_notes: "Weekly sensitivity/specificity drift dashboard.",
        content_markdown: "### Monitoring\nAutomated weekly subgroup calibration check.",
        updated_at: now,
      },
      {
        id: uuidv4(),
        project_id: medId,
        phase: "closing",
        title: "5.1 Multi-Campus Handover & Audit Closure",
        owner: "Dr. Maya Lin, PMP",
        status: "not_started",
        due_date: "2027-10-30",
        constraints_notes: "IRB final closure report & O&M runbook.",
        content_markdown: "### Closure\nTransfer ongoing model governance to Clinical Informatics.",
        updated_at: now,
      },
    ],
    tasks: [
      { id: uuidv4(), project_id: medId, wbs_code: "1.1", title: "IRB & Safety Charter Approval", phase: "initiating", owner_role: "PM / CMO", duration_days: 20, start_date: "2027-02-01", end_date: "2027-02-21", dependencies: "", estimated_cost: 90000, resource_allocation: "1 FTE PM, 0.5 FTE Legal", progress_pct: 100, status: "done", notes: "IRB expedited approval granted.", updated_at: now },
      { id: uuidv4(), project_id: medId, wbs_code: "2.1", title: "EHR HL7/FHIR Pipeline & Sandbox", phase: "planning", owner_role: "Integration Eng", duration_days: 40, start_date: "2027-02-22", end_date: "2027-04-03", dependencies: "1.1", estimated_cost: 620000, resource_allocation: "2 FTE FHIR Eng", progress_pct: 65, status: "active", notes: "Vendor FHIR sandbox rate-limited.", updated_at: now },
      { id: uuidv4(), project_id: medId, wbs_code: "3.1", title: "90-Day Shadow-Mode Trial & Bias Audit", phase: "executing", owner_role: "Clinical Data Sci", duration_days: 90, start_date: "2027-04-04", end_date: "2027-07-03", dependencies: "2.1", estimated_cost: 950000, resource_allocation: "2 FTE Data Sci, 1 FTE RN Lead", progress_pct: 20, status: "active", notes: "Testing rural & geriatric cohorts.", updated_at: now },
      { id: uuidv4(), project_id: medId, wbs_code: "4.1", title: "Nurse Training & Live UX Gate", phase: "monitoring_controlling", owner_role: "CNO / Informatics", duration_days: 35, start_date: "2027-07-04", end_date: "2027-08-08", dependencies: "3.1", estimated_cost: 410000, resource_allocation: "4 FTE Nurse Educators", progress_pct: 0, status: "planned", notes: "Gated on Safety Board sign-off.", updated_at: now },
      { id: uuidv4(), project_id: medId, wbs_code: "5.1", title: "4-Campus Rollout & Handover", phase: "closing", owner_role: "Operations & PM", duration_days: 45, start_date: "2027-08-09", end_date: "2027-09-23", dependencies: "4.1", estimated_cost: 340000, resource_allocation: "1 FTE PM, 2 FTE Ops", progress_pct: 0, status: "planned", notes: "Leaves 37d buffer before 2027-10-30.", updated_at: now },
    ],
    risks: [
      { id: uuidv4(), project_id: medId, title: "Subgroup Sensitivity Drop in Geriatric/Rural Cohorts", category: "risk", probability: "medium", impact: "high", cost_exposure: 380000, mitigation_plan: "Re-calibrate thresholds during 90-day shadow trial prior to live alerts.", owner: "Clinical Data Sci", status: "escalated", updated_at: now },
      { id: uuidv4(), project_id: medId, title: "EHR Vendor FHIR API Rate-Limit Bottleneck", category: "schedule_assumption", probability: "high", impact: "medium", cost_exposure: 190000, mitigation_plan: "Negotiate dedicated bulk-FHIR throughput tier before April.", owner: "Integration Eng", status: "open", updated_at: now },
      { id: uuidv4(), project_id: medId, title: "ED Nurse Alert Fatigue During Peak Shifts", category: "resource_assumption", probability: "medium", impact: "high", cost_exposure: 240000, mitigation_plan: "Enforce one-tap optional dismiss and <8% false-positive cap.", owner: "ED Nursing Lead", status: "open", updated_at: now },
    ],
  };

  // 3. FinTech / Enterprise IT: Apex Core Banking Cloud Migration
  const bankId = uuidv4();
  const bankDoc1 = uuidv4();
  const bankDoc2 = uuidv4();
  const bankBundle: UnifiedProjectBundle = {
    project: {
      id: bankId,
      name: "Apex Core Banking Cloud Migration",
      description:
        "Migrate retail core ledger from on-prem mainframe to multi-region cloud with DORA & PCI-DSS operational resilience.",
      project_manager: "Marcus Vance, PMP",
      sponsor: "CTO & Chief Risk Officer",
      baseline_budget: 9200000,
      contingency_reserve_pct: 12,
      start_date: "2027-01-10",
      target_end_date: "2027-11-20",
      last_active_mode: "decision",
      created_at: now,
      updated_at: now,
    },
    documents: [
      {
        id: bankDoc1,
        project_id: bankId,
        title: "Core Ledger Migration Blueprint",
        objective: "Define cloud target architecture and cutover sequence.",
        audience: "CTO, Architecture Board & Delivery Teams",
        alignment_notes: "Must satisfy DORA 4-hour rollback SLA.",
        word_count: 70,
        updated_at: now,
        content_markdown:
          "# Migration Strategy\nMove 4.2M retail accounts to Cloud SQL + Kafka ledger.\n\n## Section 2: Cutover Plan\nExecute a single-weekend Big-Bang cutover in September 2027 and decommission the mainframe immediately on Monday morning.",
      },
      {
        id: bankDoc2,
        project_id: bankId,
        title: "DORA & PCI-DSS Resilience Directive",
        objective: "Enforce regulatory operational resilience and rollback SLAs.",
        audience: "Chief Risk Officer & Internal Audit",
        alignment_notes: "Prohibits irreversible cutovers without 30-day parallel dual-run.",
        word_count: 62,
        updated_at: now,
        content_markdown:
          "# Binding Regulatory Guardrails\nUnder DORA Operational Resilience rules, core payment ledgers require a minimum 30-day parallel dual-run reconciliation and a tested <4-hour rollback path. Immediate mainframe decommissioning is prohibited.",
      },
    ],
    sectionLinks: [
      {
        id: uuidv4(),
        project_id: bankId,
        source_doc_id: bankDoc1,
        source_heading: "Section 2: Cutover Plan",
        target_doc_id: bankDoc2,
        target_heading: "Binding Regulatory Guardrails",
        reason: "Big-Bang cutover & immediate mainframe shutdown violates 30-day dual-run rule.",
        needs_review: true,
        created_at: now,
      },
    ],
    decisions: [
      {
        id: uuidv4(),
        project_id: bankId,
        template_type: "pmp_management_plan",
        title: "1. Multi-Region Landing Zone & KMS Approval",
        status: "approved",
        owner: "Marcus Vance, PMP",
        approver: "CTO",
        decision_date: "2027-01-25",
        summary: "Approve active-active multi-region cloud landing zone with customer-managed HSM keys.",
        context_markdown: "### Security Baseline\nZero-trust VPC, HSM key rotation every 90 days.",
        options_json: JSON.stringify([
          { id: uuidv4(), name: "Active-Active Multi-Region + HSM", pros: "Meets PCI-DSS & DORA", cons: "Higher cloud run-rate", cost_risk: "Approved", selected: true },
        ]),
        dissent_markdown: "",
        final_decision_markdown: "Approved for Phase 2 build.",
        created_at: now,
        updated_at: now,
      },
      {
        id: uuidv4(),
        project_id: bankId,
        template_type: "pmp_change_control_gate",
        title: "2. Big-Bang vs. Parallel Dual-Run Cutover Gate",
        status: "challenged",
        owner: "Marcus Vance, PMP",
        approver: "CTO & Chief Risk Officer",
        decision_date: "2027-06-01",
        summary: "Resolve conflict between Big-Bang cutover schedule and DORA 30-day dual-run mandate.",
        context_markdown: "### Cutover Conflict\nBig-Bang saves £420k in mainframe lease fees but violates DORA rollback SLA.",
        options_json: JSON.stringify([
          { id: uuidv4(), name: "30-Day Parallel Dual-Run + Phased Cohort Cutover", pros: "Fully DORA compliant, <4h rollback", cons: "+£420k mainframe overlap cost", cost_risk: "Compliant", selected: false },
          { id: uuidv4(), name: "Single-Weekend Big-Bang Cutover", pros: "Saves £420k lease", cons: "Violates DORA Sec 4.2", cost_risk: "Regulatory Breach", selected: false },
        ]),
        dissent_markdown: "CRO formally objects to any cutover plan lacking 30-day shadow reconciliation.",
        final_decision_markdown: "",
        created_at: now,
        updated_at: now,
      },
    ],
    deliverables: [
      { id: uuidv4(), project_id: bankId, phase: "initiating", title: "1.1 Migration Charter & Regulatory Scope", owner: "Marcus Vance, PMP", status: "completed", due_date: "2027-01-30", constraints_notes: "DORA & PCI-DSS 4.0 mandatory.", content_markdown: "### Scope\n4.2M retail accounts + real-time ledger.", updated_at: now },
      { id: uuidv4(), project_id: bankId, phase: "planning", title: "2.1 CDC Replication & Dual-Run Baseline", owner: "Lead Architect", status: "at_risk", due_date: "2027-03-15", constraints_notes: "Requires +£420k mainframe overlap budget.", content_markdown: "### Replication\nSub-second CDC from DB2 to Cloud SQL.", updated_at: now },
      { id: uuidv4(), project_id: bankId, phase: "executing", title: "3.1 Cloud Ledger Build & Reconciliation Engine", owner: "Platform Lead", status: "in_progress", due_date: "2027-07-15", constraints_notes: "Zero penny-drift tolerance.", content_markdown: "### Reconciliation\nAutomated nightly hash-total parity check.", updated_at: now },
      { id: uuidv4(), project_id: bankId, phase: "monitoring_controlling", title: "4.1 Cutover Dress Rehearsal & Rollback Drill", owner: "SRE & CRO", status: "not_started", due_date: "2027-09-15", constraints_notes: "Must prove <4-hour rollback.", content_markdown: "### Drill\nFull chaos-day rollback test.", updated_at: now },
      { id: uuidv4(), project_id: bankId, phase: "closing", title: "5.1 Mainframe Decommission & Audit Sign-Off", owner: "CTO & PM", status: "not_started", due_date: "2027-11-20", constraints_notes: "Only after 30-day clean dual-run.", content_markdown: "### Closure\nArchive immutable audit logs.", updated_at: now },
    ],
    tasks: [
      { id: uuidv4(), project_id: bankId, wbs_code: "1.1", title: "Landing Zone, VPC & HSM Setup", phase: "initiating", owner_role: "Cloud Sec", duration_days: 30, start_date: "2027-01-10", end_date: "2027-02-09", dependencies: "", estimated_cost: 850000, resource_allocation: "3 FTE Cloud Sec", progress_pct: 100, status: "done", notes: "Passed PCI pre-audit.", updated_at: now },
      { id: uuidv4(), project_id: bankId, wbs_code: "2.1", title: "Mainframe CDC & Schema Mapping", phase: "planning", owner_role: "Data / Mainframe", duration_days: 60, start_date: "2027-02-10", end_date: "2027-04-11", dependencies: "1.1", estimated_cost: 1950000, resource_allocation: "2 FTE COBOL, 3 FTE Data Eng", progress_pct: 55, status: "active", notes: "Only 2 COBOL DBAs available.", updated_at: now },
      { id: uuidv4(), project_id: bankId, wbs_code: "3.1", title: "Cloud Ledger & Payment API Build", phase: "executing", owner_role: "Core Eng", duration_days: 95, start_date: "2027-04-12", end_date: "2027-07-16", dependencies: "2.1", estimated_cost: 3400000, resource_allocation: "6 FTE Backend", progress_pct: 15, status: "active", notes: "Parallel squad delivery.", updated_at: now },
      { id: uuidv4(), project_id: bankId, wbs_code: "4.1", title: "30-Day Dual-Run & Rollback Rehearsal", phase: "monitoring_controlling", owner_role: "SRE / Risk", duration_days: 45, start_date: "2027-07-17", end_date: "2027-08-31", dependencies: "3.1", estimated_cost: 1650000, resource_allocation: "4 FTE SRE, 1 FTE Risk", progress_pct: 0, status: "planned", notes: "Blocked until Cutover Gate decision.", updated_at: now },
      { id: uuidv4(), project_id: bankId, wbs_code: "5.1", title: "Phased Cohort Cutover & Decommission", phase: "closing", owner_role: "CTO / PM", duration_days: 40, start_date: "2027-09-01", end_date: "2027-10-11", dependencies: "4.1", estimated_cost: 720000, resource_allocation: "2 FTE PM, 4 FTE Ops", progress_pct: 0, status: "planned", notes: "40d float before target end.", updated_at: now },
    ],
    risks: [
      { id: uuidv4(), project_id: bankId, title: "Mainframe COBOL DBA Single-Point-of-Failure Bottleneck", category: "resource_assumption", probability: "high", impact: "high", cost_exposure: 950000, mitigation_plan: "Cross-train 2 senior DB engineers and retain external mainframe SME.", owner: "Marcus Vance, PMP", status: "escalated", updated_at: now },
      { id: uuidv4(), project_id: bankId, title: "Unbudgeted Mainframe Lease Overlap (+£420k) for Dual-Run", category: "cost_assumption", probability: "high", impact: "medium", cost_exposure: 420000, mitigation_plan: "Draw from 12% contingency or secure CRO/CFO lease extension.", owner: "CTO", status: "open", updated_at: now },
      { id: uuidv4(), project_id: bankId, title: "Cloud Egress & Cross-Region Replication Cost Spike", category: "cost_assumption", probability: "medium", impact: "medium", cost_exposure: 310000, mitigation_plan: "Apply delta compression on CDC streams and cap non-prod replay.", owner: "Platform Lead", status: "open", updated_at: now },
    ],
  };

  // 4. Industrial / Robotics & Safety: Harbourview Autonomous Port Crane Retrofit
  const portId = uuidv4();
  const portDoc1 = uuidv4();
  const portDoc2 = uuidv4();
  const portBundle: UnifiedProjectBundle = {
    project: {
      id: portId,
      name: "Harbourview Autonomous Port Crane Retrofit",
      description:
        "Semi-autonomous LiDAR/PLC retrofit for 6 ship-to-shore quay cranes with Maritime Union human-in-the-loop safety agreement.",
      project_manager: "Elena Rostova, PMP",
      sponsor: "VP Port Operations",
      baseline_budget: 6400000,
      contingency_reserve_pct: 10,
      start_date: "2027-03-01",
      target_end_date: "2027-12-20",
      last_active_mode: "editor",
      created_at: now,
      updated_at: now,
    },
    documents: [
      {
        id: portDoc1,
        project_id: portId,
        title: "Quay Crane Automation Business Case",
        objective: "Increase container moves/hour by 22% across Berth 4–6.",
        audience: "Port Authority Board",
        alignment_notes: "Must honour Maritime Union zero-layoff & manual override pact.",
        word_count: 68,
        updated_at: now,
        content_markdown:
          "# Business Case\nRetrofitting 6 ship-to-shore cranes with LiDAR anti-collision and automated spreader positioning.\n\n## Section 2: Staffing & Operations\nFully uncrewed crane operation will reduce operator headcount by 40% in Year 1.",
      },
      {
        id: portDoc2,
        project_id: portId,
        title: "Maritime Union & Safety Agreement",
        objective: "Codify human-in-the-loop safety and workforce transition commitments.",
        audience: "Maritime Workers Union & HSE",
        alignment_notes: "Prohibits uncrewed operation during fog/high-wind; guarantees zero layoffs.",
        word_count: 55,
        updated_at: now,
        content_markdown:
          "# Binding Workforce & Safety Pact\nEvery crane must retain a certified remote/cab operator with instant physical E-stop and manual override. Zero involuntary redundancies are permitted; operators transition to remote supervisory desks.",
      },
    ],
    sectionLinks: [
      {
        id: uuidv4(),
        project_id: portId,
        source_doc_id: portDoc1,
        source_heading: "Section 2: Staffing & Operations",
        target_doc_id: portDoc2,
        target_heading: "Binding Workforce & Safety Pact",
        reason: "Business case 40% headcount reduction directly violates Union zero-layoff pact.",
        needs_review: true,
        created_at: now,
      },
    ],
    decisions: [
      {
        id: uuidv4(),
        project_id: portId,
        template_type: "pmp_charter",
        title: "1. Crane Retrofit Charter & Berth 4 Outage Window",
        status: "approved",
        owner: "Elena Rostova, PMP",
        approver: "VP Port Operations",
        decision_date: "2027-03-05",
        summary: "Authorise staggered 1-crane-at-a-time retrofit to keep 5 of 6 cranes operational.",
        context_markdown: "### Constraint\nNever take more than 1 berth crane offline simultaneously.",
        options_json: JSON.stringify([
          { id: uuidv4(), name: "Staggered Single-Crane Retrofit", pros: "Preserves 83% berth capacity", cons: "Longer total calendar duration", cost_risk: "Low Vessel Delay", selected: true },
        ]),
        dissent_markdown: "Harbourmaster warned peak Q3 shipping season allows zero berth slippage.",
        final_decision_markdown: "Approved with staggered berth schedule.",
        created_at: now,
        updated_at: now,
      },
      {
        id: uuidv4(),
        project_id: portId,
        template_type: "pmp_risk_stakeholder_plan",
        title: "2. Heavy Fog LiDAR Fallback & Remote Override Gate",
        status: "deliberation",
        owner: "Safety & Controls Lead",
        approver: "Port Safety Committee",
        decision_date: "2027-04-15",
        summary: "Mandate automatic fallback to manual operator control when visibility <150m.",
        context_markdown: "### Sensor Limitation\nSalt-spray and coastal fog attenuate 905nm LiDAR.",
        options_json: JSON.stringify([
          { id: uuidv4(), name: "Dual Radar + LiDAR with <150m Manual Handover", pros: "High safety margin", cons: "+£180k radar sensors", cost_risk: "Controlled", selected: false },
        ]),
        dissent_markdown: "Union safety rep requires physical dead-man pedal in remote console.",
        final_decision_markdown: "",
        created_at: now,
        updated_at: now,
      },
    ],
    deliverables: [
      { id: uuidv4(), project_id: portId, phase: "initiating", title: "1.1 Port Automation Charter & Union Accord", owner: "Elena Rostova, PMP", status: "completed", due_date: "2027-03-15", constraints_notes: "Zero-layoff & manual override mandatory.", content_markdown: "### Charter\n6 cranes upgraded with staggered berth outages.", updated_at: now },
      { id: uuidv4(), project_id: portId, phase: "planning", title: "2.1 Berth Outage Schedule & Sensor Spec", owner: "Controls Lead", status: "in_progress", due_date: "2027-04-20", constraints_notes: "Max 1 crane offline at a time.", content_markdown: "### Spec\nIP67 marine-grade LiDAR + mmWave radar.", updated_at: now },
      { id: uuidv4(), project_id: portId, phase: "executing", title: "3.1 PLC Retrofit & Remote Console Install", owner: "Robotics EPC", status: "not_started", due_date: "2027-09-30", constraints_notes: "Requires crane OEM PLC interface key.", content_markdown: "### Retrofit\nInstall edge compute cabinet + E-stop loop.", updated_at: now },
      { id: uuidv4(), project_id: portId, phase: "monitoring_controlling", title: "4.1 Operator Certification & Fog-Mode Trials", owner: "HSE & Union Lead", status: "not_started", due_date: "2027-11-15", constraints_notes: "100% operator sign-off required.", content_markdown: "### Trials\nSimulated fog handover drills.", updated_at: now },
      { id: uuidv4(), project_id: portId, phase: "closing", title: "5.1 Live Vessel Acceptance & Handover", owner: "VP Port Ops & PM", status: "not_started", due_date: "2027-12-20", constraints_notes: "14-day live vessel throughput verification.", content_markdown: "### Closure\nConfirm ≥22% move-rate gain safely.", updated_at: now },
    ],
    tasks: [
      { id: uuidv4(), project_id: portId, wbs_code: "1.1", title: "Crane PLC Survey & Union Safety Accord", phase: "initiating", owner_role: "PM / Union Rep", duration_days: 20, start_date: "2027-03-01", end_date: "2027-03-21", dependencies: "", estimated_cost: 180000, resource_allocation: "1 FTE PM, 1 FTE Controls", progress_pct: 100, status: "done", notes: "Accord signed.", updated_at: now },
      { id: uuidv4(), project_id: portId, wbs_code: "2.1", title: "Marine LiDAR & mmWave Radar Procurement", phase: "planning", owner_role: "Procurement", duration_days: 65, start_date: "2027-03-22", end_date: "2027-05-26", dependencies: "1.1", estimated_cost: 1850000, resource_allocation: "1 FTE Procurement", progress_pct: 35, status: "active", notes: "IP67 marine enclosures.", updated_at: now },
      { id: uuidv4(), project_id: portId, wbs_code: "3.1", title: "Staggered Crane Retrofit (Cranes 1–6)", phase: "executing", owner_role: "Robotics EPC", duration_days: 120, start_date: "2027-05-27", end_date: "2027-09-24", dependencies: "2.1", estimated_cost: 2900000, resource_allocation: "4 FTE Millwrights, 2 FTE PLC", progress_pct: 0, status: "planned", notes: "1 crane offline at a time.", updated_at: now },
      { id: uuidv4(), project_id: portId, wbs_code: "4.1", title: "Remote Console & Operator Certification", phase: "monitoring_controlling", owner_role: "HSE / Ops", duration_days: 45, start_date: "2027-09-25", end_date: "2027-11-09", dependencies: "3.1", estimated_cost: 520000, resource_allocation: "2 FTE Trainers, 12 Operators", progress_pct: 0, status: "planned", notes: "Includes fog-mode E-stop drill.", updated_at: now },
      { id: uuidv4(), project_id: portId, wbs_code: "5.1", title: "Live Vessel Acceptance & Handover", phase: "closing", owner_role: "Port Ops & PM", duration_days: 30, start_date: "2027-11-10", end_date: "2027-12-10", dependencies: "4.1", estimated_cost: 280000, resource_allocation: "1 FTE PM, 2 FTE Ops", progress_pct: 0, status: "planned", notes: "10d buffer before 2027-12-20.", updated_at: now },
    ],
    risks: [
      { id: uuidv4(), project_id: portId, title: "Coastal Fog & Salt-Spray LiDAR Attenuation", category: "risk", probability: "high", impact: "high", cost_exposure: 360000, mitigation_plan: "Pair LiDAR with mmWave radar and enforce <150m manual operator handover.", owner: "Controls Lead", status: "escalated", updated_at: now },
      { id: uuidv4(), project_id: portId, title: "Crane OEM Proprietary PLC Firmware Lock-In", category: "constraint", probability: "medium", impact: "high", cost_exposure: 450000, mitigation_plan: "Escrow PLC interface protocol documentation before deposit payment.", owner: "Procurement", status: "open", updated_at: now },
      { id: uuidv4(), project_id: portId, title: "Q3 Peak Shipping Berth Outage Window Slippage", category: "schedule_assumption", probability: "medium", impact: "medium", cost_exposure: 290000, mitigation_plan: "Lock berth maintenance slots 60 days ahead with Harbourmaster.", owner: "Elena Rostova, PMP", status: "open", updated_at: now },
    ],
  };

  return [createNorthbridgeUnifiedBundle(), medBundle, bankBundle, portBundle];
}
