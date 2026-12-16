import { v4 as uuidv4 } from "uuid";
import type {
  DecisionOption,
  DecisionRecord,
  GovernanceTemplateType,
} from "../types/governance";

export interface GovernanceTemplateDef {
  id: GovernanceTemplateType;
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
      "### 1. Business Need & Strategic Alignment\n- Problem / Opportunity:\n- Strategic Goal Alignment:\n\n### 2. High-Level Financial & Benefits Estimate\n- Estimated CapEx / OpEx:\n- Target Payback / NPV / Cost Avoidance:\n- Key Assumptions & Constraints:",
    defaultOptions: [
      { name: "Proceed to Project Charter", pros: "Authorises formal scoping", cons: "Commits initiation effort", cost_risk: "Low Initiation Cost", selected: false },
      { name: "Defer / Request Discovery", pros: "Avoids premature commitment", cons: "Delays benefits", cost_risk: "Schedule Delay", selected: false },
    ],
    defaultDissent: "Record any Sponsor or Finance reservations about the business case assumptions.",
  },
  {
    id: "pmp_charter",
    stage: "2. Initiation — Charter",
    name: "PMP Project Charter",
    subtitle: "Formal project authorisation, PM authority, high-level scope, milestones & exit criteria.",
    defaultSummary: "Formally authorise the project and assign Project Manager authority.",
    defaultContext:
      "### 1. Project Purpose & Measurable Objectives\n- Success Criteria:\n\n### 2. High-Level Scope & Boundaries\n- In Scope:\n- Out of Scope:\n\n### 3. Authority & Key Milestones\n- Project Sponsor:\n- Project Manager & Budget Authority:\n- Summary Milestone Schedule:",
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
    subtitle: "Scope (WBS), Schedule, Cost Baseline, Contingency Reserve, Quality & Procurement.",
    defaultSummary: "Approve integrated Scope, Schedule, and Cost Baselines for execution.",
    defaultContext:
      "### 1. Scope Baseline (WBS Summary)\n- Work Packages:\n\n### 2. Cost Baseline & Contingency Reserve\n- Approved CapEx / OpEx:\n- Contingency Reserve (% & Governance Rule):\n\n### 3. Schedule, Quality & Procurement Approach\n- Critical Path Milestones:\n- Applicable Standards / Compliance:",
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
    subtitle: "Risk register, probability/impact, early-warning triggers, and stakeholder engagement.",
    defaultSummary: "Approve Risk Response Plan and Stakeholder Engagement commitments.",
    defaultContext:
      "### 1. Top Project Risks (Probability / Impact / Owner / Trigger)\n- Risk 1:\n- Risk 2:\n\n### 2. Stakeholder Engagement & Communications Matrix\n- High-Power / High-Interest Stakeholders:\n- Public Consultation & Transparency Commitments:",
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
      "### 1. Gate / Change Request Summary\n- Gate / CR Identifier:\n- Baseline Impact (Scope / Cost / Schedule / Risk):\n\n### 2. Readiness & Compliance Evidence\n- Gate Exit Criteria Met:\n- Outstanding Deviations:",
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
    subtitle: "Deliverable acceptance, budget variance, operational handover, and lessons learned.",
    defaultSummary: "Confirm formal deliverable acceptance, operational handover, and project closure.",
    defaultContext:
      "### 1. Deliverable Acceptance & Baseline Variance\n- Planned vs. Actual Cost:\n- Planned vs. Actual Schedule:\n\n### 2. Operational Handover & Support\n- Receiving Operations Team:\n- Open Punch-List / Warranty Items:\n\n### 3. Lessons Learned\n- What Worked:\n- What Must Change Next Time:",
    defaultOptions: [
      { name: "Approve Formal Closure & Handover", pros: "Releases project team & closes accounts", cons: "Transfers residual ops ownership", cost_risk: "Closed", selected: false },
      { name: "Conditional Close (Punch-List Open)", pros: "Allows ops use while tracking defects", cons: "Keeps governance open", cost_risk: "Minor Holdback", selected: false },
    ],
    defaultDissent: "Record any unresolved operational handover or acceptance objections.",
  },
];

export function createDecisionFromTemplate(
  roomId: string,
  templateId: GovernanceTemplateType,
  title: string
): DecisionRecord {
  const tpl =
    GOVERNANCE_TEMPLATES.find((t) => t.id === templateId) ?? GOVERNANCE_TEMPLATES[0];
  const options: DecisionOption[] = tpl.defaultOptions.map((o) => ({
    ...o,
    id: uuidv4(),
  }));
  return {
    id: "",
    room_id: roomId,
    template_type: tpl.id,
    title: title || tpl.name,
    status: "draft",
    owner: "",
    approver: "",
    decision_date: new Date().toISOString().slice(0, 10),
    summary: tpl.defaultSummary,
    context_markdown: tpl.defaultContext,
    options_json: JSON.stringify(options),
    dissent_markdown: tpl.defaultDissent,
    final_decision_markdown: "",
    linked_editor_workspace_id: null,
    linked_editor_workspace_name: null,
    created_at: "",
    updated_at: "",
  };
}

/**
 * Builds the complete 6-stage PMP governance suite for the existing
 * Northbridge BESS 2027 test case, ready to link to the Editor workspace.
 */
export function createNorthbridgePmpSuite(
  roomId: string,
  editorWorkspaceId: string | null,
  editorWorkspaceName: string | null
): DecisionRecord[] {
  const base = (
    template_type: GovernanceTemplateType,
    title: string,
    status: DecisionRecord["status"],
    owner: string,
    approver: string,
    decision_date: string,
    summary: string,
    context_markdown: string,
    options: Omit<DecisionOption, "id">[],
    dissent_markdown: string,
    final_decision_markdown: string
  ): DecisionRecord => ({
    id: "",
    room_id: roomId,
    template_type,
    title,
    status,
    owner,
    approver,
    decision_date,
    summary,
    context_markdown,
    options_json: JSON.stringify(options.map((o) => ({ ...o, id: uuidv4() }))),
    dissent_markdown,
    final_decision_markdown,
    linked_editor_workspace_id: editorWorkspaceId,
    linked_editor_workspace_name: editorWorkspaceName,
    created_at: "",
    updated_at: "",
  });

  return [
    base(
      "pmp_pitch_business_case",
      "1. Project Pitch & Business Case — Northbridge BESS 2027",
      "approved",
      "Director of Grid Strategy",
      "Executive Investment Board",
      "2026-11-15",
      "Authorise Charter initiation for 120 MWh municipal Battery Energy Storage Systems (BESS) across three 33 kV substations.",
      `### 1. Business Need & Strategic Alignment
- **Load Growth:** Peak residential/commercial demand rising 4.1% annually (heat pumps & fleet electrification).
- **Reliability Gap:** 19 unplanned feeder trips (>45 min) between 2021–2026; 70% linked to solar cloud-transients.
- **Capital Avoidance:** Defers £42M in 33 kV distribution line reinforcement.

### 2. High-Level Financial Estimate
- **Total Programme Estimate:** £41.5M across 3 phases (Phase 1: £14.5M, Phase 2: £13.8M, Phase 3: £13.2M).
- **Note:** Proposal claim of "eliminating all blackout risks" must be downgraded in the Charter to measurable frequency-stabilisation SLAs.`,
      [
        { name: "Proceed to Project Charter (Phased 3-Site BESS)", pros: "Defers £42M transmission upgrade", cons: "Requires £41.5M multi-year capital", cost_risk: "£41.5M / Phased Gates", selected: true },
        { name: "Traditional 33 kV Copper Reinforcement", pros: "Familiar technology", cons: "£42M upfront, no ancillary revenue", cost_risk: "£42M / Low Ancillary ROI", selected: false },
      ],
      "Grid Ops noted that BESS cannot eliminate upstream transmission blackouts—only local feeder stability.",
      "Approved to proceed to formal Project Charter. Claims of 'zero blackout risk' prohibited in all formal governance records."
    ),
    base(
      "pmp_charter",
      "2. Project Charter — Northbridge Municipal 120 MWh BESS",
      "challenged",
      "Chief Engineer (PM)",
      "Finance & Sustainability Committee",
      "2026-12-10",
      "Formally charter the Northbridge BESS 2027 programme with Phase 1 authority capped at £14.5M.",
      `### 1. Project Purpose & Measurable Objectives
- Deploy 40 MWh LFP BESS at Northbridge North (Phase 1, Q2 2027), Eastgate (Phase 2, Q1 2028), and Oakridge (Phase 3, Q4 2028).
- Maintain perimeter acoustic levels <34 dBA at nearest residential boundary.

### 2. Scope & Authority Limits
- **In Scope:** 33 kV substation interconnection, LFP containerised modules, IEC 61850 protection, UK Grid Code & Fire & Rescue telemetry.
- **Out of Scope:** Unconditional commitment to Phase 2/3 prior to Phase 1 revenue verification.
- **PM Budget Authority:** £14.5M Phase 1 cap (subject to Treasury Standing Orders).`,
      [
        { name: "Issue Charter with Stage-Gate Authority", pros: "Empowers Phase 1 RFP by Feb 2027", cons: "Requires Gate 2 approval for Eastgate & Oakridge", cost_risk: "Capped at £14.5M", selected: false },
        { name: "Grant Full 3-Phase Authority Now", pros: "Single procurement", cons: "Violates CFO Memo procurement gateways", cost_risk: "High Policy Breach", selected: false },
      ],
      "Terminology inconsistency spotted in Proposal Sec 1.1 ('BSU' vs 'BESS') — Charter mandates 'BESS' across all deliverables.",
      ""
    ),
    base(
      "pmp_management_plan",
      "3. Project Management Plan & Baselines (Scope, Cost, Schedule)",
      "challenged",
      "Chief Engineer (PM)",
      "CFO & PMO",
      "2027-01-10",
      "Establish Cost, Schedule, and Quality Baselines for Phase 1–3 delivery.",
      `### 1. Cost Baseline & Treasury Conflict
- **Proposal Sec 4 Claim:** 18-month breakeven with **0% contingency reserve**.
- **CFO Memo Requirement:** Treasury Standing Orders (Sec 12.4) mandate **10% minimum contingency (£1.45M)** and a **4.5-year payback floor**.

### 2. Schedule Baseline
- Phase 1 RFP: 15 Feb 2027 → Commissioning: Q2 2027
- Phase 2: Q1 2028 | Phase 3: Q4 2028

### 3. Quality & Technical Standards
- UK Grid Code G99 fault-ride-through, LFP chemistry, 3m fire-rated separation, closed-loop water-mist suppression.`,
      [
        { name: "Re-baseline Phase 1 with 10% Contingency (£15.95M) & 4.5-yr Payback", pros: "Fully compliant with Treasury Standing Orders", cons: "Requires £1.45M reserve allocation", cost_risk: "£15.95M / Low Audit Risk", selected: false },
        { name: "Submit Proposal Baseline as Written (0% Contingency)", pros: "Lower headline CapEx", cons: "Direct contradiction with CFO Memo", cost_risk: "High Governance Failure", selected: false },
      ],
      "CFO formally objects to the 18-month breakeven claim and zero-contingency assumption in Proposal Section 4.",
      ""
    ),
    base(
      "pmp_risk_stakeholder_plan",
      "4. Risk, Stakeholder & Oakridge Consultation Plan",
      "deliberation",
      "Stakeholder & Safety Lead",
      "Sustainability Committee",
      "2027-01-20",
      "Govern thermal runaway, acoustic compliance (<34 dBA), and Oakridge Park public consultation.",
      `### 1. Top Risks
- **R1 (Community Opposition):** Previous 2024 substation upgrade drew 400 resident objections. Proposal Sec 3 currently uses dismissive language toward Oakridge residents.
- **R2 (Acoustic Compliance):** Perimeter noise must remain <34 dBA night-time limit via eastern fence baffling.
- **R3 (Thermal Runaway):** Mitigated via LFP chemistry, off-gas detection, deflagration venting, and 24/7 Fire & Rescue telemetry.

### 2. Consultation Commitments (per Community Brief)
- Host 2 open-house acoustic demonstrations and publish independent baseline noise surveys prior to Phase 3 site works.`,
      [
        { name: "Mandate 2 Open-House Acoustic Demos & Rewrite Proposal Sec 3", pros: "Aligns with Community Brief & reduces permitting delay", cons: "Adds 6 weeks to Phase 3 prep", cost_risk: "Low Cost / High Trust", selected: false },
        { name: "Skip Additional Consultation", pros: "Saves 6 weeks", cons: "High risk of judicial review / 400+ objections", cost_risk: "High Schedule Risk", selected: false },
      ],
      "Oakridge Ward Councillor insists Proposal Section 3 be rewritten to remove confrontational tone before committee distribution.",
      ""
    ),
    base(
      "pmp_change_control_gate",
      "5. Phase 1 Gate Release Decision (£14.5M Procurement)",
      "deliberation",
      "Chief Engineer (PM)",
      "Finance & Sustainability Committee",
      "2027-02-01",
      "Stage-gate decision to release Phase 1 (£14.5M + £1.45M contingency) RFP by 15 February 2027.",
      `### Gate 1 Exit Criteria
1. Proposal Sec 4 financial case reconciled with CFO Memo (10% contingency + 4.5-year payback).
2. Proposal Sec 3 aligned with Oakridge Community Consultation Brief.
3. G99 & Fire & Rescue telemetry specifications signed off in Safety Annex.`,
      [
        { name: "Conditional Gate 1 Approval (Subject to Sec 3 & Sec 4 Revisions)", pros: "Meets 15 Feb 2027 RFP deadline with guardrails", cons: "Requires document sign-off within 10 days", cost_risk: "£15.95M Capped", selected: false },
        { name: "Defer Gate 1 to Q2 2027", pros: "All revisions completed prior to vote", cons: "Misses 15 Feb 2027 RFP window", cost_risk: "Schedule Slip", selected: false },
      ],
      "Committee awaits corrected financial payback table and updated Oakridge engagement text.",
      ""
    ),
    base(
      "pmp_closeout",
      "6. Project Close-Out, Handover & Lessons Learned (Phase 1–3)",
      "draft",
      "Chief Engineer (PM)",
      "Utility Operations & Finance Committee",
      "2028-12-15",
      "Close-out checklist for deliverable acceptance, operational telemetry handover, and Gate 2/3 variance review.",
      `### 1. Acceptance & Handover Criteria
- Independent post-commissioning verification of Phase 1 frequency-response revenues and OpEx (<=£210k/yr).
- Acoustic verification (<34 dBA) signed off at all three perimeters.
- 24/7 telemetry operational in Municipal Control Room and County Fire & Rescue.

### 2. Lessons Learned Prompt
- Capture effectiveness of early acoustic demos and cross-document alignment checks.`,
      [
        { name: "Full Operational Handover & Closure", pros: "Closes capital project cleanly", cons: "Requires all punch-list items closed", cost_risk: "Closed", selected: false },
      ],
      "To be populated during project close-out.",
      ""
    ),
  ];
}
