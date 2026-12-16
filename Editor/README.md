# Responsible.ai — Editorial Environment

**Part of the Responsible.ai framework of applications for using AI responsibly and with accountability.**

A local-first desktop document editor built with **Tauri 2**, **React + TypeScript**, **Tailwind CSS**, **TipTap**, **Rust**, and **SQLite**, supporting both **Google Gemini** and **local LM Studio** models.

> **Core Philosophy:** The human remains the author. AI acts as an editor, critic, reviewer, and sounding board.  
> AI never owns the document, never silently alters meaning, and never applies a single change without explicit human approval.

![Full Editorial Environment UI](screenshots/Full%20UI.png)

---

## Responsible AI & Accountability Principles

This application is engineered so that **editorial judgement** belongs to AI while **permissions, scope boundaries, persistence, and change control** are enforced deterministically by the application:

1. **Human Authorship & User Authority:** AI never overwrites document text. Every proposed edit is presented as a word-level diff that the author must explicitly accept, edit, or reject.
2. **Review Context vs. Editing Scope:** AI may read the full document and editorial context to understand intent, while its editing authority remains strictly locked to a selected passage, paragraph, or section. Out-of-scope suggestions are deterministically rejected by the Rust backend and downgraded to read-only observations.
3. **Principle of Restraint:** AI is explicitly instructed that not every passage needs improvement—*"No change recommended."* is a first-class outcome.
4. **Factual Discipline & Prompt-Injection Defense:** Document content is wrapped as untrusted data (`<UNTRUSTED_DOCUMENT_DATA>`). AI is prohibited from inventing facts/citations or removing qualifications, and substantive changes in meaning are explicitly flagged.
5. **Full Auditability & Transparency:** Every review session records the exact model identifier, token usage, transmitted context summary, timestamp, and user decision in local SQLite.
6. **Stale-Suggestion Protection:** Every suggestion stores a SHA-256 hash of its original text. If the author edits the document before applying a suggestion, automatic application is blocked to prevent unsafe overwrites.
7. **Local-First Privacy:** All documents, contexts, version snapshots, and reviews live locally in SQLite. API keys are stored in the OS credential store (Windows Credential Manager / macOS Keychain / Linux Secret Service) or a git-ignored local key file—never in plaintext inside documents, settings, or SQLite. Offline mode works fully without internet, and local **LM Studio** models can be used for 100% offline AI reviews and embeddings.

---

## Key Features & Walkthrough

### 1. Three-Pane Editorial Workspace
- **Document Outline (Left):** Navigable H1–H6 hierarchy with expand/collapse, section status indicators, unresolved item counts, linked-section review flags, and one-click section scope locking.
- **Rich-Text Markdown Editor (Center):** TipTap editor supporting headings, lists, checklists, tables, blockquotes, code blocks, links, embedded images, debounced autosave, and crash recovery.
- **Contextual Editorial Assistant (Right):** Scope & permission controls, review configuration, observations, word-level diffs, and scoped editorial discussion.

### 2. Editorial & Alignment Context
Configure document purpose, target audience, communication approach, sensitivities, and constraints separately from document prose. Link **Alignment Reference Documents** so AI reviews flag contradictions, figure mismatches, or policy drift against existing approved documents.

| Editorial Context | Alignment Context |
|---|---|
| ![Editorial Context](screenshots/editorial%20context.png) | ![Alignment Context](screenshots/Alignment%20context.png) |

### 3. Style Guide & Authorial Voice
Define global or document-specific writing conventions (preferred terminology, acronyms, spelling, expressions to avoid) and optionally supply your own writing samples so AI preserves your natural voice. AI suggestions are never automatically added as voice training samples.

| Editorial Style Guide | User-Supplied Authorial Voice |
|---|---|
| ![Editorial Style Guide](screenshots/editorial%20style%20guide.png) | ![User Supplied Voice](screenshots/User%20supplied%20Voice.png) |

### 4. Structured Editorial Operations & Diff Review
Choose from **Structural**, **Rhetorical**, **Tone & Audience**, **Language & Clarity**, **Alternative Wording**, **Critical Review**, **Hostile but Fair Reviewer** (7 audience personas), **Argument Mapping**, **Unsubstantiated Assertion Detection**, **Whole-Document Coherence Review**, **Alignment Review**, **Socratic Pre-Writing Brief**, **Rushed Reader Skim Audit**, **Commitments Register**, and **Meaning-Drift Check**, plus an **Offline Deterministic Linter** (zero AI calls).

| Editorial Assistant Review Panel | Example Review Observation |
|---|---|
| ![Editorial Assistant Review Panel](screenshots/editorial%20Assistant%20review%20panel%20example.png) | ![Example Review Item](screenshots/Example%20%20review%20item.png) |

| Alternative Wording & Diff View | Replacement Text Suggestions |
|---|---|
| ![Diff View of Replacement Text](screenshots/Diff%20view%20of%20replacement%20text.png) | ![Replacement Text Suggestions](screenshots/Replacement%20text%20suggestions.png) |

Clicking any observation or diff card jumps directly to that section (or matching passage) in the editor and briefly highlights it with a configurable fade-out highlighter:

![Highlighting on Jump to Section](screenshots/highlighting%20on%20focus.png)

### 5. Editorial Dashboard & Outstanding Items
Track review status, open observations, pending/accepted/rejected suggestions, and unresolved factual assertions across every section—without pressuring authors to accept AI suggestions.

| Document-Level Dashboard | Reviews & Outstanding Items Modal |
|---|---|
| ![Review Dashboard](screenshots/Review%20dashboard.png) | ![Outstanding Items List](screenshots/Outstaniing%20items%20list.png) |

### 6. Project Workspaces & Linked Sections Across Documents
Organise documents into **Project Workspaces** (folders) with a dedicated **Workspace Manager** and one-button **Export Project** (`.workspace.json`) / **Import Workspace** support. Link related sections across documents manually or via **section-level embedding similarity** with a side-by-side **Compare** popup. Modifying any linked section automatically flags its partner(s) for review.

![Linking Sections Modal](screenshots/Linking%20sections%20modal.png)

### 7. Search (BM25, HyDE & Image Descriptors), Importer & Exports
- **Hybrid Search:** Offline **Okapi BM25**, **HyDE (Hypothetical Document Embeddings)**, and **Hybrid** section search.
- **Image Embedding & Hidden Search Text:** Embed images with optional Gemini Vision hidden descriptor text (stored in SQLite and indexed for search), with click-to-edit/delete and full **Undo/Redo** support.
- **Interactive Document Importer:** Import `.doc`, `.docx`, `.md`, and `.txt` files with suggested sectioning and interactive heading/merge/split controls.
- **Portable Exports:** Export standard `.md` Markdown or Word-compatible `.doc` files.
- **Command Palette:** Press `Ctrl+K` for keyboard-first navigation across sections, scopes, search, and modals.

### 8. Settings, Local LM Studio & SQLite Online Backups
Configure **Google Gemini** (`gemini-3.5-flash-lite`, `gemini-4-hydrogen`, `gemini-4-neon`, `gemini-4-carbon`, `gemini-embedding-001`) or **Local LM Studio** (`http://localhost:1234/v1`) for both chat and embeddings, test connections, and manage integrity-verified SQLite online backups.

![Editorial Assistant Settings](screenshots/Editorial%20assistant%20settings.png)

---

## Architecture

- **Frontend (`src/`):** React 19, TypeScript, Tailwind CSS v4, TipTap, `marked` + `turndown` (Markdown portability), `diff` (word/line diffs).
- **Backend (`src-tauri/src/`):**
  - `db.rs` — SQLite persistence (`rusqlite` bundled, WAL mode, transactional saves, crash recovery).
  - `scope.rs` — Deterministic editing-scope enforcement & SHA-256 stale-suggestion detection.
  - `security.rs` — OS credential store (`keyring`) + git-ignored local key file autoloading.
  - `gemini.rs` — Gemini `generateContent`, `batchEmbedContents`, and multimodal Vision client.
  - `lm_studio.rs` — OpenAI-compatible local LM Studio chat & embeddings client.
  - `orchestrator.rs` — Central AI orchestration, prompt-injection boundaries, alignment injection, and rejection memory.
  - `search.rs` — Local Okapi BM25, HyDE, Hybrid fusion, and embedding-based section link discovery.
  - `importer.rs` — `.docx` (OOXML), `.doc` (HTML/text), `.md`, and `.txt` parser with heuristic sectioning.
  - `backup.rs` — SQLite online backup (`rusqlite::backup::Backup`), `PRAGMA integrity_check`, retention pruning, and restore.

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
# Frontend unit tests & production bundle
npm test
npm run build

# Rust backend unit tests
cd src-tauri
cargo test

# Standalone desktop installer
npm run tauri build
```

### Sample Project Suite
On first launch—or anytime via the **Sample Project** button in the top bar—you can load the 4-document **Northbridge BESS 2027 Suite**, complete with pre-configured Editorial Context, Alignment References, and Linked Sections demonstrating cross-document review and change-propagation flagging.
