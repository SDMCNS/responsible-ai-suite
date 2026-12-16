# Responsible.ai — WorkFlow

**Part of the Responsible.ai framework of applications for using AI responsibly and with accountability.**

A local-first desktop **PMP Project Management Workbench** built with **Tauri 2**, **React + TypeScript**, **Tailwind CSS**, **TipTap**, **Rust**, and **SQLite**, supporting both **Google Gemini** and **local LM Studio** models.

> **Core Philosophy:** The human Project Manager remains in full control of scope, schedule, budget, resources, and risk decisions. AI acts as an independent PMP challenger and advisory sounding board—never applying automatic interventions or modifying project baselines without human action.

![WorkFlow Main PMP Workbench UI](screenshots/Main%20UI.png)

---

## Responsible AI & Accountability Principles

WorkFlow is engineered so that **structured adversarial scrutiny** belongs to AI while **baselines, schedules, resource allocations, and risk decisions** remain deterministically under human control:

1. **Zero Automatic AI Interventions:** AI never modifies WBS tasks, durations, dependencies, budgets, deliverables, or risk ratings. Every AI output is strictly an advisory challenge or sounding-board response.
2. **Deterministic Iron-Triangle Calculations:** Scheduled cost roll-ups, contingency reserve headroom (`10%` vs. remaining budget), WBS progress percentages, and high-risk counts are computed deterministically by the application—never guessed by an LLM.
3. **Suite-Wide Grounding (Dual SQLite Bridges):** WorkFlow connects read-only to both **Responsible.ai Editor** (`editorial.sqlite`) and **Responsible.ai DecisionRoom** (`decision_room.sqlite`), allowing the AI PM Challenger to spot contradictions between project plans, technical/finance memos, and board governance dissent.
4. **Evidence Gaps & Advisory Suggestions:** Every challenge surfaces an explicit **Evidence Gap**, an **Advisory Suggestion**, severity (`major`, `moderate`, `minor`), status tracking (`Save`, `Addressed`, `Dismiss`, `Reopen`), and a **Jump to** link that navigates directly to the relevant workbench area.
5. **Prompt-Injection Defense:** Linked documents, governance records, and project data are wrapped as untrusted data (`<UNTRUSTED_PROJECT_DATA>`) before being sent to any model.
6. **Local-First Privacy:** All PMP projects, deliverables, WBS tasks, risks, and challenges live locally in SQLite (`workflow.sqlite`). API keys are stored in the OS credential store (Windows Credential Manager / macOS Keychain / Linux Secret Service) or a git-ignored local key file. Local **LM Studio** models can be used for 100% offline PM scrutiny.

---

## Key Features & Walkthrough

### 1. PMP 5-Phase Process Group Workbench
- **PMP Process Groups (Left):** Organizes deliverables across **1. Initiating**, **2. Planning**, **3. Executing**, **4. Monitoring & Controlling**, and **5. Closing**, with status indicators (`Not Started`, `In Progress`, `At Risk`, `In Review`, `Completed`).
- **Deliverables & Constraints (Center):** Rich-text Markdown editor (TipTap) with `H1`/`H2`/`H3`, formatting ribbon, `Pure MD` toggle, owner, due date, and gate constraint notes.
- **Deterministic Iron-Triangle Metrics:** Top-of-canvas cards track **Scheduled Cost**, **Headroom vs. Contingency Reserve**, **WBS Progress**, and **Open High Risks**.

### 2. Dual Read-Only SQLite Bridges (Editor + DecisionRoom)
Link any **Responsible.ai Editor** project workspace and **DecisionRoom** governance room directly to your PMP project. Open **Inspect Linked Context** to browse and read source documents and governance records (including Dissent and Final Human Decisions) without leaving WorkFlow.

![Linked Editor Documents and DecisionRoom Governance Records](screenshots/Documents%20in%20scope.png)

### 3. WBS & Schedule (Edit List, Graphical Hierarchy & Gantt Timeline)
Manage WBS codes, phases, durations, start/end dates, predecessor dependencies, estimated costs, resource allocations, and progress percentages. Switch seamlessly between the editable list and two graphical views:

| WBS & Schedule Edit List | Graphical WBS Hierarchy Tree |
|---|---|
| ![WBS Edit List](screenshots/WBS.png) | ![WBS Graphical Tree](screenshots/WBS%20Graphical.png) |

![Schedule Timeline Gantt View](screenshots/Timeline%20Graphic.png)

### 4. Risks & Assumptions Register + 3×3 Risk Heatmap
Track **Risks**, **Cost Assumptions**, **Schedule Assumptions**, **Resource Assumptions**, and **Constraints** with probability, impact, cost exposure, owner, and mitigation plans—or switch to **Risk Matrix** for a 3×3 Probability × Impact heatmap and category exposure breakdown:

| Risks & Assumptions Register | 3×3 Risk Heatmap & Cost Exposure |
|---|---|
| ![Risks and Assumptions List](screenshots/Risks.png) | ![Risk Heatmap](screenshots/Risk%20heatmap.png) |

### 5. AI PM Challenger & Sounding Board
Run structured PMP scrutiny modes against the project, its linked Editor documents, and DecisionRoom governance records:
- **Risk & Assumption Challenge**
- **Schedule & Sequencing Advisory**
- **Cost, Resourcing & Time Challenge**
- **PMP Phase & Deliverable Gate Audit**
- **PM Sounding Board** (deliberation chat grounded in project context)

| Cross-Document Governance & Context Challenges | Schedule, Cost & Lead-Time Challenges |
|---|---|
| ![AI PM Challenger Cross-Document](screenshots/Challenged.png) | ![AI PM Challenger WBS and Risk](screenshots/Screenshot%202026-12-16%20121018.png) |

### 6. Exports, Settings & SQLite Online Backups
- **Markdown Export (`.md`):** Export the full PMP project, deliverables, WBS schedule, and risk register as portable Markdown.
- **Model Providers:** Configure **Google Gemini** (`gemini-4-hydrogen`, `gemini-3.5-flash-lite`, `gemini-4-neon`, `gemini-4-carbon`) or **Local LM Studio** (`http://localhost:1234/v1`).
- **SQLite Online Backups:** Integrity-verified (`PRAGMA integrity_check`) online SQLite backups with automatic retention pruning and restore.

---

## Architecture

- **Frontend (`src/`):** React 19, TypeScript, Tailwind CSS v4, TipTap (`@tiptap/react` + GFM tables/task lists/underline), `marked` + `turndown`, `lucide-react`.
- **Backend (`src-tauri/src/`):**
  - `db.rs` — SQLite persistence (`rusqlite` bundled, WAL mode, `pmp_projects`, `pmp_deliverables`, `schedule_tasks`, `risk_items`, `pm_challenges`, `pm_messages`).
  - `bridges.rs` — Read-only SQLite connectors to `editorial.sqlite` (Editor) and `decision_room.sqlite` (DecisionRoom).
  - `challenger.rs` — AI PM Challenger orchestration, `<UNTRUSTED_PROJECT_DATA>` prompt-injection wrapping, and PM Sounding Board deliberation.
  - `gemini.rs` — Google Gemini `generateContent` client.
  - `lm_studio.rs` — OpenAI-compatible local LM Studio chat client.
  - `security.rs` — OS credential store (`keyring`) and git-ignored local key file autoloading.
  - `backup.rs` — SQLite online backup (`rusqlite::backup::Backup`), integrity verification, retention pruning, and restore.
  - `models.rs`, `commands.rs`, `lib.rs`, `main.rs` — Tauri IPC commands and domain models.

---

## Getting Started

### Prerequisites
- **Node.js** (v20+) & **npm**
- **Rust** (`rustup` / `cargo` stable)
- **Windows:** Visual Studio Build Tools (MSVC) & Microsoft Edge WebView2

### Installation & Development
```powershell
npm install
npm run tauri dev
```

*(If `cargo` is not on your default PowerShell `PATH`, prepend it first: `$env:Path = "$env:USERPROFILE\.cargo\bin;$env:Path"`.)*

### Running Tests & Building
```powershell
# Frontend type-check & production bundle
npm run build

# Rust backend unit tests
cd src-tauri
cargo test

# Standalone desktop installer
npm run tauri build
```

### Sample PMP Project Suite
Click **PMP Sample Suite** in the top bar to load the **Northbridge BESS 2027 — Phase 1 PMP Workbench**, complete with 5-phase deliverables, 7 WBS schedule packages, 4 risk/cost/schedule/resource assumptions, and automatic linking to the Northbridge sample projects in **Responsible.ai Editor** and **DecisionRoom**.
