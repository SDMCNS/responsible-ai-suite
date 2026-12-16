import type { EditorialContext } from "../types/editorial";

export const SAMPLE_WORKSPACE_NAME = "Northbridge BESS 2027 Suite";
export const SAMPLE_DOCUMENT_TITLE = "Grid-Scale Battery Storage Proposal (2027)";

export const SAMPLE_DOCUMENT_MARKDOWN = `# Grid-Scale Battery Storage: 2027 Municipal Deployment Proposal

## Executive Summary

The Northbridge Municipal Utility proposes a phased deployment of 120 MWh of grid-scale Battery Energy Storage Systems (BESS) across three substations between Q2 2027 and Q4 2028. As peak summer demand continues to outpace transmission upgrades, utility-scale storage offers the most cost-effective mechanism to stabilise local voltage, defer £42M in distribution line reinforcement, and integrate municipal solar generation.

This investment is guaranteed to eliminate all blackout risks across the northern wards by 2029. Approval of Phase 1 (£14.5M) will allow procurement to begin immediately, positioning Northbridge as a national leader in clean municipal infrastructure.

## 1. Strategic Context & Problem Statement

Over the past five years, Northbridge's peak residential and commercial load has grown by 4.1% annually, driven primarily by heat-pump adoption and commercial fleet electrification. Existing 33 kV feeders in the northern and eastern corridors now operate within 6% of thermal capacity during winter evening peaks.

### 1.1 Historical Grid Instability (2021–2026)

Between 2021 and 2026, the municipality recorded 19 unplanned feeder trips lasting longer than 45 minutes. Internal dispatch logs indicate that 70% of these events occurred during rapid cloud-transient drops in local solar output. Without dedicated BSU (Battery Storage Units) at the substation level, frequency deviations force automated load-shedding on industrial customers.

Every neighbouring municipality that has delayed storage procurement has suffered catastrophic commercial flight and rising insurance premiums.

## 2. Technical Architecture & Phased Rollout

The proposed architecture utilises lithium-iron-phosphate (LFP) containerised modules coupled with grid-forming, four-quadrant, sub-cycle synchronous inverter topologies capable of synthetic inertia emulation and bi-directional droop-curve frequency modulation. Each 40 MWh node interfaces with the 33 kV busbar via dual-winding step-up transformers equipped with harmonic-mitigating delta-wye vector groups and deterministic IEC 61850 goose-messaging protection relays.

- **Phase 1 (Q2 2027):** 40 MWh installation at Northbridge North Substation.
- **Phase 2 (Q1 2028):** 40 MWh installation at Eastgate Industrial Park.
- **Phase 3 (Q4 2028):** 40 MWh installation at Oakridge Distribution Hub.

## 3. Community Impact & Stakeholder Concerns

Residents who oppose the Oakridge Distribution Hub installation near Oakridge Park are simply ignoring basic physics and standing in the way of inevitable progress. The constant complaints about low-frequency transformer hum and visual screening are wildly exaggerated by a vocal minority who still expect uninterrupted electricity whenever they turn on their appliances.

Frankly, the Council has wasted enough time indulging unfounded anxieties about thermal runaway. LFP chemistry is safe, end of story, and delaying Phase 3 to hold yet another public consultation would be a complete failure of leadership.

## 4. Financial Case & Risk Assessment

| Phase | Location | Capacity | CapEx (£M) | Est. Annual OpEx (£k) |
|---|---|---|---|---|
| Phase 1 | Northbridge North | 40 MWh | 14.5 | 210 |
| Phase 2 | Eastgate Industrial | 40 MWh | 13.8 | 195 |
| Phase 3 | Oakridge Hub | 40 MWh | 13.2 | 195 |

Revenue stacking combines frequency-response ancillary contracts, peak-shaving tariff arbitrage, and deferred transmission capex. Because global lithium-ion cell prices fell by 12% last year, this project will definitely break even within 18 months of commissioning and requires no contingency reserve.

## 5. Governance, Safety & Regulatory Compliance

All three sites will be governed under a unified Safety & Environmental Management Plan compliant with UK Grid Code standards and Fire & Rescue Service operational guidance. Each containerised enclosure incorporates multi-stage off-gas detection, automated deflagration venting, and closed-loop water-mist suppression, with 24/7 telemetry mirrored to both the municipal control room and local emergency responders.

Independent acoustic modelling confirms that perimeter noise at the nearest residential boundary will remain below 34 dBA—well within night-time statutory limits—once acoustic baffling is installed along the eastern fence line.

## 6. Conclusion & Immediate Next Steps

In order to move forward in a truly synergistic and proactive manner at this critical juncture in time, it is imperative that the Committee gives its full and unwavering endorsement to the entirety of the aforementioned recommendations without undue delay. By leveraging best-in-class holistic energy paradigms, we can unlock transformative value-add outcomes for all relevant stakeholders across the board.

1. Approve £14.5M Phase 1 capital allocation from the Green Infrastructure Reserve.
2. Authorise the Chief Engineer to issue the Phase 1 Request for Proposals by 15 February 2027.
3. Mandate quarterly progress reporting to the Finance & Sustainability Committee.
`;

export const SAMPLE_CFO_MEMO_TITLE = "CFO Capital Allocation & Risk Memo";
export const SAMPLE_CFO_MEMO_MARKDOWN = `# CFO Capital Allocation & Risk Memo

## Capital Ceiling & Payback Assumptions

The Green Infrastructure Reserve has an authorised ceiling of **£14.5M** for Phase 1 (Northbridge North 40 MWh BESS). Any proposal assuming zero contingency reserve or a payback period shorter than **4.5 years** conflicts with Municipal Treasury Standing Orders (Section 12.4), which mandate a minimum 10% capital contingency (£1.45M) on first-of-a-kind grid assets.

## Procurement Gateways

Phase 2 (£13.8M) and Phase 3 (£13.2M) remain strictly conditional upon independent post-commissioning verification of Phase 1 frequency-response revenues and operating expenditure remaining within £210k/year.
`;

export const SAMPLE_COMMUNITY_BRIEF_TITLE = "Oakridge Community Consultation Brief";
export const SAMPLE_COMMUNITY_BRIEF_MARKDOWN = `# Oakridge Community Consultation Brief

## Oakridge Park Acoustic & Visual Mitigation

Northbridge Municipal Utility is committed to transparent, respectful engagement with Oakridge Park neighbours ahead of Phase 3 planning. Before any site works begin, the Utility will host two open-house acoustic demonstrations and publish independent baseline noise surveys.

## Safety & Emergency Access

All battery enclosures use lithium-iron-phosphate (LFP) chemistry with multi-stage off-gas detection and closed-loop water-mist suppression, keeping perimeter sound levels below 34 dBA at the nearest residential boundary.
`;

export const SAMPLE_SAFETY_ANNEX_TITLE = "Grid Code & Fire Safety Compliance Annex";
export const SAMPLE_SAFETY_ANNEX_MARKDOWN = `# Grid Code & Fire Safety Compliance Annex

## 33 kV Substation Interconnection

Each 40 MWh BESS node connects to the 33 kV municipal busbar through dual-winding step-up transformers and IEC 61850 protection relays, verified against G99 grid-forming fault-ride-through requirements.

## Thermal Runaway & Suppression Controls

Containerised LFP modules are spaced with 3-metre fire-rated separation, automated deflagration venting, and 24/7 telemetry mirrored directly to the County Fire & Rescue control room.
`;

export function buildSampleEditorialContext(documentId: string): EditorialContext {
  return {
    document_id: documentId,
    intended_objective:
      "Secure £14.5M Phase 1 capital approval from the Finance & Sustainability Committee for municipal battery storage.",
    problem_addressed:
      "Peak feeder congestion and solar cloud-transient frequency instability across Northbridge's northern and eastern wards.",
    desired_outcome:
      "Committee approval of Phase 1 procurement and a constructive public consultation plan for Phase 3.",
    decisions_supported:
      "Capital allocation from the Green Infrastructure Reserve and RFP authorisation for Q1 2027.",
    intended_readers:
      "Elected municipal councillors, Chief Financial Officer, and community representatives (mixed non-technical audience).",
    technical_knowledge:
      "Low to moderate engineering literacy; high financial and civic accountability scrutiny.",
    organisational_position:
      "Decision-making oversight committee with sceptical fiscal conservatives and vocal local ward councillors.",
    interests_concerns:
      "Taxpayer value, realistic payback timelines, fire safety near Oakridge Park, and avoiding reputational backlash.",
    document_type: "proposal",
    formality: "Formal public-sector committee paper",
    technical_depth: "Accessible to non-engineers; explain jargon plainly",
    directness: "Clear and candid about risks",
    diplomacy: "High — especially regarding Oakridge residents",
    persuasiveness: "Evidence-led, never overstated",
    desired_detail: "Concise executive framing with verifiable numbers",
    background_info:
      "Previous 2024 substation upgrade drew 400 resident objections due to poor early communication.",
    sensitivities:
      "Oakridge Park proximity, fire safety perceptions, and councillor sensitivity to unverified ROI promises.",
    constraints:
      "UK English spelling; cannot commit to zero blackout risk or unbudgeted contingency.",
    assumptions:
      "Grid Code compliance is mandatory; Phase 2 and 3 remain subject to Phase 1 commissioning review.",
    key_messages:
      "Phased risk-managed investment, measurable grid stability, transparent safety engineering.",
    terminology_preferences:
      "Use 'BESS' consistently (not 'BSU'). Use UK spelling (stabilise, utilise, organisation).",
    things_to_avoid:
      "Dismissive language toward residents, absolute guarantees ('guaranteed', 'definitely'), corporate buzzwords ('synergistic', 'holistic').",
    free_text:
      "Test different editorial modes across sections: Section 2 needs plain-English simplification; Section 3 needs diplomatic tone repair; Section 4 has a weak financial argument (and conflicts with the CFO Memo!); Section 5 is already strong; Section 6 needs de-jargoning.",
    updated_at: new Date().toISOString(),
  };
}
