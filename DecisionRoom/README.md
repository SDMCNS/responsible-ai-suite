# Responsible.ai — DecisionRoom

**Part of the Responsible.ai framework of applications for using AI responsibly and with accountability.**

A local-first desktop project governance and decision-making environment built with **Tauri 2**, **React + TypeScript**, **Tailwind CSS**, **TipTap**, **Rust**, and **SQLite**, supporting both **Google Gemini** and **local LM Studio** models.

> **Core Philosophy:** The human remains the decision-maker. AI acts as a pre-mortem analyst, assumption challenger, and dissent auditor—never voting, choosing an option, or writing the final decision for the human.

![DecisionRoom Main Workspace UI](screenshots/Main%20UI.png)

---

## Responsible AI & Accountability Principles

DecisionRoom is engineered so that **structured adversarial scrutiny** belongs to AI while **decision authority, option selection, dissent preservation, and persistence** remain deterministically under human control:

1. **Human Decision Authority:** AI never selects an option, changes a decision's status, or writes the `Final Human Decision, Conditions & Rationale` field. Those controls are strictly human-authored.
2. **Protected Dissent & Minority Views:** Counter-arguments, abstentions, and unresolved objections are recorded in a dedicated, protected section—and any AI challenge can be logged directly into Dissent with one click rather than silently dismissed.
3. **Adversarial Restraint & Evidence Gaps:** Challenges are categorized by severity (`major`, `moderate`, `minor`), tied to explicit **Evidence Gaps**, and can be marked `Save`, `Addressed`, `Dismiss`, or `Reopen` with full lifecycle tracking.
4. **Prompt-Injection Defense:** Linked project documents and decision records are wrapped as untrusted data (`<UNTRUSTED_GOVERNANCE_DATA>`) before being sent to any model, preventing embedded text from overriding governance instructions.
5. **Cross-Document Grounding (Editor Bridge):** DecisionRoom connects read-only to your **Responsible.ai Editor** SQLite database (`editorial.sqlite`) so governance scrutiny checks real project deliverables, memos, and consultation briefs for contradictions, policy breaches, and commitment drift.
6. **Local-First Privacy & Auditability:** All governance rooms, decision records, challenges, and deliberation threads live locally in SQLite (`decision_room.sqlite`). API keys are stored in the OS credential store (Windows Credential Manager / macOS Keychain / Linux Secret Service) or a git-ignored local key file—never in plaintext inside records or SQLite. Local **LM Studio** models can be used for 100% offline governance challenges.

---

## Key Features & Walkthrough

### 1. Three-Pane Governance Workspace
- **Decision Register (Left):** Room selector, status badges (`Draft`, `Deliberation`, `Challenged`, `Approved`, `Deferred`, `Superseded`), and linked Editor project indicators across the full project lifecycle.
- **Decision Record Canvas (Center):** Structured governance record featuring:
  - Owner / Driver, Approver / Body, and Decision Date metadata
  - **Linked Responsible.ai Editor Project** selector with an **Inspect Documents** drawer and click-to-read modal (Rendered or Raw Markdown)
  - **Decision Summary**
  - **Context, Constraints & Evidence** powered by a rich-text Markdown editor (TipTap) with `H1`/`H2`/`H3`, formatting ribbon, `Pure MD` toggle, and Undo/Redo
  - **Options Considered (Human Selection Only)** with pros, cons/risks, cost/risk profile, and explicit human selection
  - **Dissent & Minority Views (Protected Record)**
  - **Final Human Decision, Conditions & Rationale**
- **AI Governance Challenger (Right):** Adversarial review modes, severity-tagged challenge cards with **Jump to Section** links and fade-out highlighting, plus a **Deliberate** sounding-board thread.

### 2. PMP-Aligned Governance Templates
Create new governance records from built-in **Project Management Institute (PMP)** lifecycle templates—each pre-structured with stage-appropriate context prompts, option skeletons, and protected dissent sections:

1. **PMP Project Pitch & Business Case** *(1. Initiation — Pitch)*
2. **PMP Project Charter** *(2. Initiation — Charter)*
3. **PMP Project Management Plan & Baselines** *(3. Planning — Baselines)*
4. **PMP Risk, Stakeholder & Communications Plan** *(4. Planning — Risk & Stakeholders)*
5. **PMP Change Control / Phase Gate Decision** *(5. Monitoring & Control — CCB / Gate)*
6. **PMP Project Close-Out & Lessons Learned** *(6. Closing — Handover & Lessons)*

![PMP Governance Templates Modal](screenshots/Templates.png)

### 3. AI Governance Challenger & Section Jump Links
Run structured scrutiny modes against the active decision and its linked Editor project documents:
- **Pre-Mortem Analysis (18-Month Failure)**
- **Assumption & Blind-Spot Audit**
- **Option Stress-Test**
- **Dissent & Minority-View Audit**
- **Commitment & Editor Consistency Check**

| Pre-Mortem & Consistency Challenges | Option Stress-Test Challenges |
|---|---|
| ![Pre-Mortem Challenges](screenshots/Sample%20challenges.png) | ![Option Stress-Test Challenges](screenshots/Governance%20challenger.png) |

Each challenge surfaces an **Evidence Gap**, one-click **Log in Dissent**, status controls (`Save`, `Addressed`, `Dismiss`, `Reopen`), and a **Jump to Section** link that scrolls directly to the relevant section in the Decision Canvas and briefly highlights it.

### 4. Responsible.ai Editor SQLite Bridge
Link any workspace from **Responsible.ai — Editorial Environment** (`editorial.sqlite`) directly to a decision record. DecisionRoom inspects the workspace documents in read-only mode, displays them in the **Inspect Documents** panel with a full **Read** modal, and supplies their content as grounded context to the AI Governance Challenger.

### 5. Portable Exports, Settings & SQLite Online Backups
- **Markdown Export (`.md`):** Export any decision record—including its options, protected dissent, final human decision, and challenge log—as a clean portable Markdown file.
- **Model Providers:** Configure **Google Gemini** (`gemini-3.5-flash-lite`, `gemini-4-hydrogen`, `gemini-4-neon`, `gemini-4-carbon`) or **Local LM Studio** (`http://localhost:1234/v1`) for offline governance scrutiny.
- **SQLite Online Backups:** Create and restore integrity-verified (`PRAGMA integrity_check`) online SQLite backups with automatic retention pruning.

---

## Architecture

- **Frontend (`src/`):** React 19, TypeScript, Tailwind CSS v4, TipTap (`@tiptap/react` + GFM tables/task lists/underline), `marked` + `turndown` (Markdown portability), `lucide-react`.
- **Backend (`src-tauri/src/`):**
  - `db.rs` — SQLite persistence (`rusqlite` bundled, WAL mode, rooms, decision records, challenges, deliberation messages).
  - `editor_bridge.rs` — Read-only SQLite connector to `editorial.sqlite` for loading Editor workspaces and document excerpts.
  - `challenger.rs` — AI Governance Challenger orchestration, `<UNTRUSTED_GOVERNANCE_DATA>` prompt-injection wrapping, and deliberation chat.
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
Click **PMP Sample Suite** in the top toolbar to generate the 6-stage **Northbridge BESS 2027** governance suite (from *Project Pitch & Business Case* through *Project Close-Out & Lessons Learned*), pre-linked to the Northbridge BESS 2027 workspace in Responsible.ai Editor when present.
