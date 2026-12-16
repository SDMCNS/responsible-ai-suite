# Responsible.ai — Unified Suite

> **Tagline:** *AI judgement, human authority — local-first, accountable tools for writing, governance, and delivery.*

The **Responsible.ai Unified Suite** brings **Editor**, **DecisionRoom**, and **WorkFlow** together into a single desktop application backed by one local SQLite database (`responsible_ai.sqlite`). Select a project once on the landing screen and switch seamlessly between authoring, governance, and PMP delivery—with zero manual cross-app linking.

![Project Hub Selection View](screenshots/Projects%20selection%20view.png)

---

## Key Capabilities

### 1. Project Hub (Landing Screen)
- **Live Cross-Mode Health:** Every project card summarizes **Editor** documents & open reviews, **DecisionRoom** decisions & challenged records, and **WorkFlow** WBS progress & high risks.
- **Direct Launch or Resume:** Open a project in its last active mode or jump straight into **Editor**, **DecisionRoom**, or **WorkFlow**.
- **Legacy DB Importer:** Click **Import Legacy DBs** to bring over existing projects from standalone `editorial.sqlite`, `decision_room.sqlite`, and `workflow.sqlite` databases.

### 2. Persistent Mode Switcher & Seamless Context
Once inside a project, the persistent top bar lets you switch between **Editor**, **DecisionRoom**, and **WorkFlow** while keeping the same project active, or click **← Projects** to save and return to the Project Hub.

![Unified Suite Workspace UI](screenshots/unified%20ui.png)

- **Editor Mode:** Multi-document project workspace, cross-document section links, TipTap rich Markdown editor, word-level diff accept/reject, and Editorial Assistant grounded in sibling docs and DecisionRoom records.
- **DecisionRoom Mode:** PMP governance templates, protected Dissent & Final Human Decision sections, section-jump challenges, and **Read / Open in Editor** links for project documents.
- **WorkFlow Mode:** 5-phase PMP deliverables, deterministic Iron-Triangle metrics, WBS & Schedule (Edit List, Graphical WBS Hierarchy Tree, and Gantt Timeline), Risks & Assumptions (Edit List and 3×3 Heatmap), AI PM Challenger, and **Open in Editor / Open in DecisionRoom** links.

### 3. Coordinated 4-Project Sample Suite
Click **Load Sample Projects (4)** on the Project Hub to load four end-to-end sample projects across all three modes:
1. **Northbridge BESS 2027** *(Energy / Municipal Infrastructure)*
2. **St. Jude Clinical AI Triage Rollout** *(Healthcare / Regulatory)*
3. **Apex Core Banking Cloud Migration** *(FinTech / Enterprise IT)*
4. **Harbourview Autonomous Port Crane Retrofit** *(Industrial / Robotics & Safety)*

### 4. Shared AI Providers, Security & SQLite Backups
- **AI Providers:** Supports **Google Gemini** (`gemini-4-hydrogen`, `gemini-3.5-flash-lite`, `gemini-4-neon`, `gemini-4-carbon`) and **Local LM Studio** (`http://localhost:1234/v1`) with Strict Offline Mode.
- **Security & Backups:** OS keyring API key storage (with git-ignored local key file autoloading), `<UNTRUSTED_*_DATA>` prompt-injection wrapping, and integrity-verified (`PRAGMA integrity_check`) SQLite online backups.

---

## Getting Started

### Prerequisites
- **Node.js** (v20+) & **npm**
- **Rust** (`rustup` / `cargo` stable)
- **Windows:** Visual Studio Build Tools (MSVC) & Microsoft Edge WebView2

### Running in Development
```powershell
$env:Path = "$env:USERPROFILE\.cargo\bin;$env:Path"
npm install
npm run tauri dev
```

### Building & Testing
```powershell
npm run build
cd src-tauri; cargo test
npm run tauri build
```
