# Responsible.ai Suite

> **Tagline:** *AI judgement, human authority — local-first, accountable tools for writing, governance, and delivery.*

The **Responsible.ai** suite is a family of local-first desktop applications built with **Tauri 2**, **React + TypeScript**, **Tailwind CSS**, **Rust**, and **SQLite**, supporting both **Google Gemini** and **local LM Studio** models.

Every application in the suite shares one non-negotiable engineering principle: **AI may critique, challenge, and illuminate—but the human always decides, authors, and signs off.**

---

## Repository Structure

This repository contains both the **all-in-one Unified Suite** and the **three standalone applications**:

- **[`Suite/`](Suite/README.md)** — **Responsible.ai Unified Suite** *(Recommended)*: Single desktop app with a Project Hub landing screen, persistent mode switcher (`Editor` | `DecisionRoom` | `WorkFlow`), unified `responsible_ai.sqlite` database, and 4 coordinated sample projects.
- **[`Editor/`](Editor/README.md)** — Standalone **Editorial Environment** (`editorial.sqlite`).
- **[`DecisionRoom/`](DecisionRoom/README.md)** — Standalone **DecisionRoom** governance app (`decision_room.sqlite`).
- **[`WorkFlow/`](WorkFlow/README.md)** — Standalone **WorkFlow** PMP workbench (`workflow.sqlite`).

| Unified Project Hub | In-Project Mode Switcher |
|---|---|
| ![Suite Project Hub](Suite/screenshots/Projects%20selection%20view.png) | ![Suite Unified UI](Suite/screenshots/unified%20ui.png) |

---

## Suite Architecture & Shared Context

The three applications store their data locally in SQLite and connect via **read-only SQLite bridges**—so your technical documents, governance decisions, and project delivery plans stay grounded in one another without cloud lock-in or silent AI edits:

```mermaid
flowchart LR
    E["Responsible.ai Editor\n(editorial.sqlite)"] -->|Read-Only Bridge| D["Responsible.ai DecisionRoom\n(decision_room.sqlite)"]
    E -->|Read-Only Bridge| W["Responsible.ai WorkFlow\n(workflow.sqlite)"]
    D -->|Read-Only Bridge| W
```

### Shared Responsible.ai Guardrails
- **Human Authority First:** AI never overwrites prose, selects decision options, changes project baselines, or triggers automatic interventions.
- **Deterministic Enforcement:** Scope locks, SHA-256 stale-suggestion checks, Iron-Triangle budget/contingency math, and audit logs are enforced deterministically by the application—never left to prompt compliance.
- **Prompt-Injection Defense:** Document text, governance records, and project data are wrapped in untrusted data boundaries (`<UNTRUSTED_DOCUMENT_DATA>`, `<UNTRUSTED_GOVERNANCE_DATA>`, `<UNTRUSTED_PROJECT_DATA>`) before model calls.
- **Local-First Privacy & Offline AI:** All data lives in local SQLite databases with integrity-verified online backups (`PRAGMA integrity_check`). API keys reside in the OS credential store (or a git-ignored local key file), and **LM Studio** enables 100% offline operation.

---

## Applications in the Suite

### 1. [Responsible.ai — Editor](Editor/README.md)
*Accountable, local-first document review with deterministic editing scope, word-level diff control, and cross-document linking.*

- **Human Authorship:** AI proposes word-level diffs strictly within the locked passage/section; out-of-scope edits are deterministically rejected by Rust.
- **Structured Review & Alignment:** 15+ review modes, Editorial & Alignment Contexts, Authorial Voice protection, and `Hostile but Fair` persona critiques.
- **Project Workspaces & Hybrid Search:** Link sections across documents via embedding similarity, search with Okapi BM25 / HyDE, and import/export `.md` and `.doc`.

| Editorial Environment | Word-Level Diff & Scope Control |
|---|---|
| ![Editor Full UI](Editor/screenshots/Full%20UI.png) | ![Editor Diff View](Editor/screenshots/Diff%20view%20of%20replacement%20text.png) |

---

### 2. [Responsible.ai — DecisionRoom](DecisionRoom/README.md)
*Local-first project governance and decision-making with PMP lifecycle templates, protected dissent, and adversarial AI scrutiny.*

- **Human Decides:** Options Considered, Dissent & Minority Views, and Final Human Decision & Rationale are strictly human-authored.
- **PMP Governance Templates:** Six structured templates spanning *Project Pitch & Business Case*, *Project Charter*, *Management Plan & Baselines*, *Risk & Stakeholder Plan*, *Change Control / Phase Gate*, and *Close-Out & Lessons Learned*.
- **AI Governance Challenger:** Pre-Mortem Analysis, Assumption & Blind-Spot Audit, Option Stress-Test, Dissent Audit, and Consistency Checks grounded in linked **Editor** documents.

| DecisionRoom Governance Workspace | AI Governance Challenger |
|---|---|
| ![DecisionRoom Main UI](DecisionRoom/screenshots/Main%20UI.png) | ![DecisionRoom Challenges](DecisionRoom/screenshots/Sample%20challenges.png) |

---

### 3. [Responsible.ai — WorkFlow](WorkFlow/README.md)
*A PMP Project Manager's workbench for deliverables, WBS scheduling, and risk/cost/resource assumption challenges—with zero automatic AI interventions.*

- **5-Phase PMP Process Groups:** Manage deliverables across *Initiating*, *Planning*, *Executing*, *Monitoring & Controlling*, and *Closing*.
- **Graphical WBS & Schedule Timeline:** Edit WBS packages or switch to the **Graphical WBS Hierarchy Tree** and **Schedule Timeline (Gantt)** views.
- **Risks & 3×3 Heatmap:** Track risks and cost/schedule/resource assumptions with a visual **3×3 Probability × Impact Matrix** and category cost exposure bars.
- **Dual Suite Bridges:** Inspect and cross-check both **Editor** documents and **DecisionRoom** governance records when running AI PM Challenges.

| WorkFlow PMP Workbench | Graphical WBS Hierarchy | 3×3 Risk Heatmap |
|---|---|---|
| ![WorkFlow Main UI](WorkFlow/screenshots/Main%20UI.png) | ![WorkFlow Graphical WBS](WorkFlow/screenshots/WBS%20Graphical.png) | ![WorkFlow Risk Heatmap](WorkFlow/screenshots/Risk%20heatmap.png) |

---

## End-to-End Sample Suite: Northbridge BESS 2027

All three apps ship with a coordinated **Northbridge BESS 2027** sample project so you can test the full Responsible.ai lifecycle out of the box:

1. **Editor:** Load the 4-document *Northbridge BESS 2027 Suite* (Proposal, CFO Capital Allocation & Risk Memo, Oakridge Community Consultation Brief, and Grid Code Compliance Annex) with linked sections and alignment references.
2. **DecisionRoom:** Click **PMP Sample Suite** to generate the 6-stage governance records linked to the Editor workspace, exposing policy/tone conflicts as pre-mortem and option challenges.
3. **WorkFlow:** Click **PMP Sample Suite** to open the 5-phase PMP workbench, WBS schedule, and risk register—automatically linked to both the Editor workspace and DecisionRoom records.

---

## Getting Started

### Prerequisites
- **Node.js** (v20+) & **npm**
- **Rust** (`rustup` / `cargo` stable)
- **Windows:** Visual Studio Build Tools (MSVC) & Microsoft Edge WebView2

### Running Any App in Development
```powershell
# Unified Suite (recommended, port 1426)
cd Suite; npm install; npm run tauri dev

# Standalone Editor (port 1420)
cd Editor; npm install; npm run tauri dev

# DecisionRoom (port 1422)
cd DecisionRoom; npm install; npm run tauri dev

# WorkFlow (port 1424)
cd WorkFlow; npm install; npm run tauri dev
```

*(If `cargo` is not on your default PowerShell `PATH`, prepend `$env:Path = "$env:USERPROFILE\.cargo\bin;$env:Path"` first.)*
