use chrono::Utc;
use rusqlite::{params, Connection, OpenFlags, OptionalExtension};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use uuid::Uuid;

use crate::models::{
    AppSettings, DecisionChallenge, DecisionRecord, EditorMessage, EditorReviewItem,
    GovernanceMessage, PmChallenge, PmMessage, PmpDeliverable, ProjectOverview, RiskItem,
    ScheduleTask, SuiteDocument, SuiteSectionLink, UnifiedProject,
};

pub struct Database {
    pub conn: Mutex<Connection>,
    pub db_path: PathBuf,
}

impl Database {
    pub fn open(path: &Path) -> Result<Self, String> {
        if let Some(parent) = path.parent() {
            if !parent.as_os_str().is_empty() {
                std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
            }
        }
        let conn = Connection::open(path).map_err(|e| e.to_string())?;
        conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             PRAGMA synchronous = NORMAL;
             PRAGMA foreign_keys = ON;",
        )
        .map_err(|e| e.to_string())?;
        let db = Self {
            conn: Mutex::new(conn),
            db_path: path.to_path_buf(),
        };
        db.init_schema()?;
        Ok(db)
    }

    pub fn open_in_memory() -> Result<Self, String> {
        let conn = Connection::open_in_memory().map_err(|e| e.to_string())?;
        conn.execute_batch("PRAGMA foreign_keys = ON;")
            .map_err(|e| e.to_string())?;
        let db = Self {
            conn: Mutex::new(conn),
            db_path: PathBuf::from(":memory:"),
        };
        db.init_schema()?;
        Ok(db)
    }

    fn init_schema(&self) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                project_manager TEXT NOT NULL DEFAULT '',
                sponsor TEXT NOT NULL DEFAULT '',
                baseline_budget REAL NOT NULL DEFAULT 0.0,
                contingency_reserve_pct REAL NOT NULL DEFAULT 10.0,
                start_date TEXT NOT NULL DEFAULT '',
                target_end_date TEXT NOT NULL DEFAULT '',
                last_active_mode TEXT NOT NULL DEFAULT 'editor',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            -- Editor Domain
            CREATE TABLE IF NOT EXISTS suite_documents (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                content_markdown TEXT NOT NULL DEFAULT '',
                objective TEXT NOT NULL DEFAULT '',
                audience TEXT NOT NULL DEFAULT '',
                alignment_notes TEXT NOT NULL DEFAULT '',
                word_count INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS suite_section_links (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                source_doc_id TEXT NOT NULL REFERENCES suite_documents(id) ON DELETE CASCADE,
                source_heading TEXT NOT NULL DEFAULT '',
                target_doc_id TEXT NOT NULL REFERENCES suite_documents(id) ON DELETE CASCADE,
                target_heading TEXT NOT NULL DEFAULT '',
                reason TEXT NOT NULL DEFAULT '',
                needs_review INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS editor_review_items (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                document_id TEXT NOT NULL REFERENCES suite_documents(id) ON DELETE CASCADE,
                operation_type TEXT NOT NULL,
                section_heading TEXT NOT NULL DEFAULT '',
                severity TEXT NOT NULL,
                title TEXT NOT NULL,
                explanation TEXT NOT NULL,
                original_text TEXT NOT NULL DEFAULT '',
                suggested_text TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'open',
                model_id TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS editor_messages (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                document_id TEXT NOT NULL REFERENCES suite_documents(id) ON DELETE CASCADE,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                model_id TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            -- DecisionRoom Domain
            CREATE TABLE IF NOT EXISTS decisions (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                template_type TEXT NOT NULL,
                title TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'draft',
                owner TEXT NOT NULL DEFAULT '',
                approver TEXT NOT NULL DEFAULT '',
                decision_date TEXT NOT NULL DEFAULT '',
                summary TEXT NOT NULL DEFAULT '',
                context_markdown TEXT NOT NULL DEFAULT '',
                options_json TEXT NOT NULL DEFAULT '[]',
                dissent_markdown TEXT NOT NULL DEFAULT '',
                final_decision_markdown TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS decision_challenges (
                id TEXT PRIMARY KEY,
                decision_id TEXT NOT NULL REFERENCES decisions(id) ON DELETE CASCADE,
                challenge_type TEXT NOT NULL,
                severity TEXT NOT NULL,
                title TEXT NOT NULL,
                explanation TEXT NOT NULL,
                evidence_gap TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'open',
                model_id TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS governance_messages (
                id TEXT PRIMARY KEY,
                decision_id TEXT NOT NULL REFERENCES decisions(id) ON DELETE CASCADE,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                model_id TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            -- WorkFlow Domain
            CREATE TABLE IF NOT EXISTS pmp_deliverables (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                phase TEXT NOT NULL,
                title TEXT NOT NULL,
                owner TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'not_started',
                due_date TEXT NOT NULL DEFAULT '',
                constraints_notes TEXT NOT NULL DEFAULT '',
                content_markdown TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS schedule_tasks (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                wbs_code TEXT NOT NULL DEFAULT '',
                title TEXT NOT NULL,
                phase TEXT NOT NULL,
                owner_role TEXT NOT NULL DEFAULT '',
                duration_days INTEGER NOT NULL DEFAULT 5,
                start_date TEXT NOT NULL DEFAULT '',
                end_date TEXT NOT NULL DEFAULT '',
                dependencies TEXT NOT NULL DEFAULT '',
                estimated_cost REAL NOT NULL DEFAULT 0.0,
                resource_allocation TEXT NOT NULL DEFAULT '',
                progress_pct INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'planned',
                notes TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS risk_items (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'risk',
                probability TEXT NOT NULL DEFAULT 'medium',
                impact TEXT NOT NULL DEFAULT 'medium',
                cost_exposure REAL NOT NULL DEFAULT 0.0,
                mitigation_plan TEXT NOT NULL DEFAULT '',
                owner TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'open',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS pm_challenges (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                deliverable_id TEXT,
                challenge_type TEXT NOT NULL,
                target_area TEXT NOT NULL DEFAULT 'context',
                title TEXT NOT NULL,
                severity TEXT NOT NULL,
                explanation TEXT NOT NULL,
                evidence_gap TEXT NOT NULL DEFAULT '',
                suggested_action TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'open',
                model_id TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS pm_messages (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                model_id TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            ",
        )
        .map_err(|e| e.to_string())?;

        Ok(())
    }

    // --- Unified Projects & Overviews ---
    pub fn list_project_overviews(&self) -> Result<Vec<ProjectOverview>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT p.id, p.name, p.description, p.project_manager, p.sponsor,
                        p.baseline_budget, p.contingency_reserve_pct, p.start_date, p.target_end_date,
                        p.last_active_mode, p.created_at, p.updated_at,
                        (SELECT COUNT(*) FROM suite_documents d WHERE d.project_id = p.id),
                        (SELECT COUNT(*) FROM editor_review_items r WHERE r.project_id = p.id AND r.status IN ('open', 'saved')),
                        (SELECT COUNT(*) FROM decisions dec WHERE dec.project_id = p.id),
                        (SELECT COUNT(*) FROM decisions dec WHERE dec.project_id = p.id AND dec.status = 'challenged'),
                        (SELECT COUNT(*) FROM pmp_deliverables deliv WHERE deliv.project_id = p.id),
                        (SELECT COUNT(*) FROM schedule_tasks t WHERE t.project_id = p.id),
                        COALESCE((SELECT CAST(ROUND(AVG(t.progress_pct)) AS INTEGER) FROM schedule_tasks t WHERE t.project_id = p.id), 0),
                        (SELECT COUNT(*) FROM risk_items rk WHERE rk.project_id = p.id AND rk.status != 'closed' AND (rk.impact = 'high' OR rk.probability = 'high')),
                        (SELECT COUNT(*) FROM pm_challenges pmc WHERE pmc.project_id = p.id AND pmc.status IN ('open', 'saved'))
                 FROM projects p
                 ORDER BY p.updated_at DESC",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], |r| {
                Ok(ProjectOverview {
                    project: UnifiedProject {
                        id: r.get(0)?,
                        name: r.get(1)?,
                        description: r.get(2)?,
                        project_manager: r.get(3)?,
                        sponsor: r.get(4)?,
                        baseline_budget: r.get(5)?,
                        contingency_reserve_pct: r.get(6)?,
                        start_date: r.get(7)?,
                        target_end_date: r.get(8)?,
                        last_active_mode: r.get(9)?,
                        created_at: r.get(10)?,
                        updated_at: r.get(11)?,
                    },
                    doc_count: r.get(12)?,
                    open_editor_items: r.get(13)?,
                    decision_count: r.get(14)?,
                    challenged_decisions: r.get(15)?,
                    deliverable_count: r.get(16)?,
                    task_count: r.get(17)?,
                    avg_progress_pct: r.get(18)?,
                    open_high_risks: r.get(19)?,
                    open_pm_challenges: r.get(20)?,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn save_project(&self, mut p: UnifiedProject) -> Result<UnifiedProject, String> {
        let now = Utc::now().to_rfc3339();
        if p.created_at.is_empty() {
            p.created_at = now.clone();
        }
        p.updated_at = now;
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO projects (
                id, name, description, project_manager, sponsor,
                baseline_budget, contingency_reserve_pct, start_date, target_end_date,
                last_active_mode, created_at, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
             ON CONFLICT(id) DO UPDATE SET
                name=excluded.name,
                description=excluded.description,
                project_manager=excluded.project_manager,
                sponsor=excluded.sponsor,
                baseline_budget=excluded.baseline_budget,
                contingency_reserve_pct=excluded.contingency_reserve_pct,
                start_date=excluded.start_date,
                target_end_date=excluded.target_end_date,
                last_active_mode=excluded.last_active_mode,
                updated_at=excluded.updated_at",
            params![
                p.id,
                p.name,
                p.description,
                p.project_manager,
                p.sponsor,
                p.baseline_budget,
                p.contingency_reserve_pct,
                p.start_date,
                p.target_end_date,
                p.last_active_mode,
                p.created_at,
                p.updated_at,
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(p)
    }

    pub fn delete_project(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM projects WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    // --- Editor Domain ---
    pub fn list_documents(&self, project_id: &str) -> Result<Vec<SuiteDocument>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, project_id, title, content_markdown, objective, audience,
                        alignment_notes, word_count, updated_at
                 FROM suite_documents WHERE project_id = ?1 ORDER BY title ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![project_id], |r| {
                Ok(SuiteDocument {
                    id: r.get(0)?,
                    project_id: r.get(1)?,
                    title: r.get(2)?,
                    content_markdown: r.get(3)?,
                    objective: r.get(4)?,
                    audience: r.get(5)?,
                    alignment_notes: r.get(6)?,
                    word_count: r.get(7)?,
                    updated_at: r.get(8)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn save_document(&self, mut d: SuiteDocument) -> Result<SuiteDocument, String> {
        d.word_count = d.content_markdown.split_whitespace().count() as i64;
        d.updated_at = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO suite_documents (
                id, project_id, title, content_markdown, objective, audience,
                alignment_notes, word_count, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
             ON CONFLICT(id) DO UPDATE SET
                title=excluded.title,
                content_markdown=excluded.content_markdown,
                objective=excluded.objective,
                audience=excluded.audience,
                alignment_notes=excluded.alignment_notes,
                word_count=excluded.word_count,
                updated_at=excluded.updated_at",
            params![
                d.id,
                d.project_id,
                d.title,
                d.content_markdown,
                d.objective,
                d.audience,
                d.alignment_notes,
                d.word_count,
                d.updated_at,
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(d)
    }

    pub fn delete_document(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM suite_documents WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_section_links(&self, project_id: &str) -> Result<Vec<SuiteSectionLink>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, project_id, source_doc_id, source_heading, target_doc_id,
                        target_heading, reason, needs_review, created_at
                 FROM suite_section_links WHERE project_id = ?1 ORDER BY created_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![project_id], |r| {
                Ok(SuiteSectionLink {
                    id: r.get(0)?,
                    project_id: r.get(1)?,
                    source_doc_id: r.get(2)?,
                    source_heading: r.get(3)?,
                    target_doc_id: r.get(4)?,
                    target_heading: r.get(5)?,
                    reason: r.get(6)?,
                    needs_review: r.get::<_, i64>(7)? != 0,
                    created_at: r.get(8)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn save_section_link(&self, l: SuiteSectionLink) -> Result<SuiteSectionLink, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO suite_section_links (
                id, project_id, source_doc_id, source_heading, target_doc_id,
                target_heading, reason, needs_review, created_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
             ON CONFLICT(id) DO UPDATE SET
                needs_review=excluded.needs_review,
                reason=excluded.reason",
            params![
                l.id,
                l.project_id,
                l.source_doc_id,
                l.source_heading,
                l.target_doc_id,
                l.target_heading,
                l.reason,
                if l.needs_review { 1 } else { 0 },
                l.created_at,
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(l)
    }

    pub fn delete_section_link(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM suite_section_links WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_editor_review_items(&self, doc_id: &str) -> Result<Vec<EditorReviewItem>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, project_id, document_id, operation_type, section_heading,
                        severity, title, explanation, original_text, suggested_text,
                        status, model_id, created_at
                 FROM editor_review_items WHERE document_id = ?1 ORDER BY created_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![doc_id], |r| {
                Ok(EditorReviewItem {
                    id: r.get(0)?,
                    project_id: r.get(1)?,
                    document_id: r.get(2)?,
                    operation_type: r.get(3)?,
                    section_heading: r.get(4)?,
                    severity: r.get(5)?,
                    title: r.get(6)?,
                    explanation: r.get(7)?,
                    original_text: r.get(8)?,
                    suggested_text: r.get(9)?,
                    status: r.get(10)?,
                    model_id: r.get(11)?,
                    created_at: r.get(12)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn insert_editor_review_items(&self, items: &[EditorReviewItem]) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        for it in items {
            conn.execute(
                "INSERT INTO editor_review_items (
                    id, project_id, document_id, operation_type, section_heading,
                    severity, title, explanation, original_text, suggested_text,
                    status, model_id, created_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
                params![
                    it.id,
                    it.project_id,
                    it.document_id,
                    it.operation_type,
                    it.section_heading,
                    it.severity,
                    it.title,
                    it.explanation,
                    it.original_text,
                    it.suggested_text,
                    it.status,
                    it.model_id,
                    it.created_at,
                ],
            )
            .map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub fn update_editor_review_status(&self, id: &str, status: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE editor_review_items SET status = ?1 WHERE id = ?2",
            params![status, id],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_editor_messages(&self, doc_id: &str) -> Result<Vec<EditorMessage>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, project_id, document_id, role, content, model_id, created_at
                 FROM editor_messages WHERE document_id = ?1 ORDER BY created_at ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![doc_id], |r| {
                Ok(EditorMessage {
                    id: r.get(0)?,
                    project_id: r.get(1)?,
                    document_id: r.get(2)?,
                    role: r.get(3)?,
                    content: r.get(4)?,
                    model_id: r.get(5)?,
                    created_at: r.get(6)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn insert_editor_message(&self, m: &EditorMessage) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO editor_messages (id, project_id, document_id, role, content, model_id, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![m.id, m.project_id, m.document_id, m.role, m.content, m.model_id, m.created_at],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    // --- DecisionRoom Domain ---
    pub fn list_decisions(&self, project_id: &str) -> Result<Vec<DecisionRecord>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, project_id, template_type, title, status, owner, approver,
                        decision_date, summary, context_markdown, options_json,
                        dissent_markdown, final_decision_markdown, created_at, updated_at
                 FROM decisions WHERE project_id = ?1 ORDER BY created_at ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![project_id], |r| {
                Ok(DecisionRecord {
                    id: r.get(0)?,
                    project_id: r.get(1)?,
                    template_type: r.get(2)?,
                    title: r.get(3)?,
                    status: r.get(4)?,
                    owner: r.get(5)?,
                    approver: r.get(6)?,
                    decision_date: r.get(7)?,
                    summary: r.get(8)?,
                    context_markdown: r.get(9)?,
                    options_json: r.get(10)?,
                    dissent_markdown: r.get(11)?,
                    final_decision_markdown: r.get(12)?,
                    created_at: r.get(13)?,
                    updated_at: r.get(14)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn save_decision(&self, mut d: DecisionRecord) -> Result<DecisionRecord, String> {
        let now = Utc::now().to_rfc3339();
        if d.created_at.is_empty() {
            d.created_at = now.clone();
        }
        d.updated_at = now;
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO decisions (
                id, project_id, template_type, title, status, owner, approver,
                decision_date, summary, context_markdown, options_json,
                dissent_markdown, final_decision_markdown, created_at, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)
             ON CONFLICT(id) DO UPDATE SET
                template_type=excluded.template_type,
                title=excluded.title,
                status=excluded.status,
                owner=excluded.owner,
                approver=excluded.approver,
                decision_date=excluded.decision_date,
                summary=excluded.summary,
                context_markdown=excluded.context_markdown,
                options_json=excluded.options_json,
                dissent_markdown=excluded.dissent_markdown,
                final_decision_markdown=excluded.final_decision_markdown,
                updated_at=excluded.updated_at",
            params![
                d.id,
                d.project_id,
                d.template_type,
                d.title,
                d.status,
                d.owner,
                d.approver,
                d.decision_date,
                d.summary,
                d.context_markdown,
                d.options_json,
                d.dissent_markdown,
                d.final_decision_markdown,
                d.created_at,
                d.updated_at,
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(d)
    }

    pub fn delete_decision(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM decisions WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_decision_challenges(&self, decision_id: &str) -> Result<Vec<DecisionChallenge>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, decision_id, challenge_type, severity, title, explanation,
                        evidence_gap, status, model_id, created_at
                 FROM decision_challenges WHERE decision_id = ?1 ORDER BY created_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![decision_id], |r| {
                Ok(DecisionChallenge {
                    id: r.get(0)?,
                    decision_id: r.get(1)?,
                    challenge_type: r.get(2)?,
                    severity: r.get(3)?,
                    title: r.get(4)?,
                    explanation: r.get(5)?,
                    evidence_gap: r.get(6)?,
                    status: r.get(7)?,
                    model_id: r.get(8)?,
                    created_at: r.get(9)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn insert_decision_challenges(&self, items: &[DecisionChallenge]) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        for c in items {
            conn.execute(
                "INSERT INTO decision_challenges (
                    id, decision_id, challenge_type, severity, title, explanation,
                    evidence_gap, status, model_id, created_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
                params![
                    c.id,
                    c.decision_id,
                    c.challenge_type,
                    c.severity,
                    c.title,
                    c.explanation,
                    c.evidence_gap,
                    c.status,
                    c.model_id,
                    c.created_at,
                ],
            )
            .map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub fn update_decision_challenge_status(&self, id: &str, status: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE decision_challenges SET status = ?1 WHERE id = ?2",
            params![status, id],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_governance_messages(&self, decision_id: &str) -> Result<Vec<GovernanceMessage>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, decision_id, role, content, model_id, created_at
                 FROM governance_messages WHERE decision_id = ?1 ORDER BY created_at ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![decision_id], |r| {
                Ok(GovernanceMessage {
                    id: r.get(0)?,
                    decision_id: r.get(1)?,
                    role: r.get(2)?,
                    content: r.get(3)?,
                    model_id: r.get(4)?,
                    created_at: r.get(5)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn insert_governance_message(&self, m: &GovernanceMessage) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO governance_messages (id, decision_id, role, content, model_id, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![m.id, m.decision_id, m.role, m.content, m.model_id, m.created_at],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    // --- WorkFlow Domain ---
    pub fn list_deliverables(&self, project_id: &str) -> Result<Vec<PmpDeliverable>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, project_id, phase, title, owner, status, due_date,
                        constraints_notes, content_markdown, updated_at
                 FROM pmp_deliverables WHERE project_id = ?1
                 ORDER BY CASE phase
                    WHEN 'initiating' THEN 1
                    WHEN 'planning' THEN 2
                    WHEN 'executing' THEN 3
                    WHEN 'monitoring_controlling' THEN 4
                    WHEN 'closing' THEN 5
                    ELSE 6 END, title ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![project_id], |r| {
                Ok(PmpDeliverable {
                    id: r.get(0)?,
                    project_id: r.get(1)?,
                    phase: r.get(2)?,
                    title: r.get(3)?,
                    owner: r.get(4)?,
                    status: r.get(5)?,
                    due_date: r.get(6)?,
                    constraints_notes: r.get(7)?,
                    content_markdown: r.get(8)?,
                    updated_at: r.get(9)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn save_deliverable(&self, mut d: PmpDeliverable) -> Result<PmpDeliverable, String> {
        d.updated_at = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO pmp_deliverables (
                id, project_id, phase, title, owner, status, due_date,
                constraints_notes, content_markdown, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
             ON CONFLICT(id) DO UPDATE SET
                phase=excluded.phase,
                title=excluded.title,
                owner=excluded.owner,
                status=excluded.status,
                due_date=excluded.due_date,
                constraints_notes=excluded.constraints_notes,
                content_markdown=excluded.content_markdown,
                updated_at=excluded.updated_at",
            params![
                d.id,
                d.project_id,
                d.phase,
                d.title,
                d.owner,
                d.status,
                d.due_date,
                d.constraints_notes,
                d.content_markdown,
                d.updated_at,
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(d)
    }

    pub fn delete_deliverable(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM pmp_deliverables WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_schedule_tasks(&self, project_id: &str) -> Result<Vec<ScheduleTask>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, project_id, wbs_code, title, phase, owner_role, duration_days,
                        start_date, end_date, dependencies, estimated_cost,
                        resource_allocation, progress_pct, status, notes, updated_at
                 FROM schedule_tasks WHERE project_id = ?1
                 ORDER BY wbs_code ASC, start_date ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![project_id], |r| {
                Ok(ScheduleTask {
                    id: r.get(0)?,
                    project_id: r.get(1)?,
                    wbs_code: r.get(2)?,
                    title: r.get(3)?,
                    phase: r.get(4)?,
                    owner_role: r.get(5)?,
                    duration_days: r.get(6)?,
                    start_date: r.get(7)?,
                    end_date: r.get(8)?,
                    dependencies: r.get(9)?,
                    estimated_cost: r.get(10)?,
                    resource_allocation: r.get(11)?,
                    progress_pct: r.get(12)?,
                    status: r.get(13)?,
                    notes: r.get(14)?,
                    updated_at: r.get(15)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn save_schedule_task(&self, mut t: ScheduleTask) -> Result<ScheduleTask, String> {
        t.updated_at = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO schedule_tasks (
                id, project_id, wbs_code, title, phase, owner_role, duration_days,
                start_date, end_date, dependencies, estimated_cost,
                resource_allocation, progress_pct, status, notes, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)
             ON CONFLICT(id) DO UPDATE SET
                wbs_code=excluded.wbs_code,
                title=excluded.title,
                phase=excluded.phase,
                owner_role=excluded.owner_role,
                duration_days=excluded.duration_days,
                start_date=excluded.start_date,
                end_date=excluded.end_date,
                dependencies=excluded.dependencies,
                estimated_cost=excluded.estimated_cost,
                resource_allocation=excluded.resource_allocation,
                progress_pct=excluded.progress_pct,
                status=excluded.status,
                notes=excluded.notes,
                updated_at=excluded.updated_at",
            params![
                t.id,
                t.project_id,
                t.wbs_code,
                t.title,
                t.phase,
                t.owner_role,
                t.duration_days,
                t.start_date,
                t.end_date,
                t.dependencies,
                t.estimated_cost,
                t.resource_allocation,
                t.progress_pct,
                t.status,
                t.notes,
                t.updated_at,
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(t)
    }

    pub fn delete_schedule_task(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM schedule_tasks WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_risk_items(&self, project_id: &str) -> Result<Vec<RiskItem>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, project_id, title, category, probability, impact,
                        cost_exposure, mitigation_plan, owner, status, updated_at
                 FROM risk_items WHERE project_id = ?1 ORDER BY updated_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![project_id], |r| {
                Ok(RiskItem {
                    id: r.get(0)?,
                    project_id: r.get(1)?,
                    title: r.get(2)?,
                    category: r.get(3)?,
                    probability: r.get(4)?,
                    impact: r.get(5)?,
                    cost_exposure: r.get(6)?,
                    mitigation_plan: r.get(7)?,
                    owner: r.get(8)?,
                    status: r.get(9)?,
                    updated_at: r.get(10)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn save_risk_item(&self, mut item: RiskItem) -> Result<RiskItem, String> {
        item.updated_at = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO risk_items (
                id, project_id, title, category, probability, impact,
                cost_exposure, mitigation_plan, owner, status, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
             ON CONFLICT(id) DO UPDATE SET
                title=excluded.title,
                category=excluded.category,
                probability=excluded.probability,
                impact=excluded.impact,
                cost_exposure=excluded.cost_exposure,
                mitigation_plan=excluded.mitigation_plan,
                owner=excluded.owner,
                status=excluded.status,
                updated_at=excluded.updated_at",
            params![
                item.id,
                item.project_id,
                item.title,
                item.category,
                item.probability,
                item.impact,
                item.cost_exposure,
                item.mitigation_plan,
                item.owner,
                item.status,
                item.updated_at,
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(item)
    }

    pub fn delete_risk_item(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM risk_items WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_pm_challenges(&self, project_id: &str) -> Result<Vec<PmChallenge>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, project_id, deliverable_id, challenge_type, target_area,
                        title, severity, explanation, evidence_gap, suggested_action,
                        status, model_id, created_at
                 FROM pm_challenges WHERE project_id = ?1 ORDER BY created_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![project_id], |r| {
                Ok(PmChallenge {
                    id: r.get(0)?,
                    project_id: r.get(1)?,
                    deliverable_id: r.get(2)?,
                    challenge_type: r.get(3)?,
                    target_area: r.get(4)?,
                    title: r.get(5)?,
                    severity: r.get(6)?,
                    explanation: r.get(7)?,
                    evidence_gap: r.get(8)?,
                    suggested_action: r.get(9)?,
                    status: r.get(10)?,
                    model_id: r.get(11)?,
                    created_at: r.get(12)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn insert_pm_challenges(&self, items: &[PmChallenge]) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        for c in items {
            conn.execute(
                "INSERT INTO pm_challenges (
                    id, project_id, deliverable_id, challenge_type, target_area,
                    title, severity, explanation, evidence_gap, suggested_action,
                    status, model_id, created_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
                params![
                    c.id,
                    c.project_id,
                    c.deliverable_id,
                    c.challenge_type,
                    c.target_area,
                    c.title,
                    c.severity,
                    c.explanation,
                    c.evidence_gap,
                    c.suggested_action,
                    c.status,
                    c.model_id,
                    c.created_at,
                ],
            )
            .map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub fn update_pm_challenge_status(&self, id: &str, status: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE pm_challenges SET status = ?1 WHERE id = ?2",
            params![status, id],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_pm_messages(&self, project_id: &str) -> Result<Vec<PmMessage>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, project_id, role, content, model_id, created_at
                 FROM pm_messages WHERE project_id = ?1 ORDER BY created_at ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![project_id], |r| {
                Ok(PmMessage {
                    id: r.get(0)?,
                    project_id: r.get(1)?,
                    role: r.get(2)?,
                    content: r.get(3)?,
                    model_id: r.get(4)?,
                    created_at: r.get(5)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn insert_pm_message(&self, m: &PmMessage) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO pm_messages (id, project_id, role, content, model_id, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![m.id, m.project_id, m.role, m.content, m.model_id, m.created_at],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    // --- Optional Legacy Import from standalone Editor / DecisionRoom / WorkFlow DBs ---
    pub fn import_legacy_if_available(
        &self,
        editor_db: &Path,
        dr_db: &Path,
        wf_db: &Path,
    ) -> Result<usize, String> {
        let mut imported_count = 0usize;
        if wf_db.exists() {
            if let Ok(src) = Connection::open_with_flags(wf_db, OpenFlags::SQLITE_OPEN_READ_ONLY) {
                let mut stmt = src
                    .prepare(
                        "SELECT id, name, description, project_manager, sponsor,
                                baseline_budget, contingency_reserve_pct, start_date, target_end_date,
                                created_at, updated_at, linked_editor_workspace_id, linked_decision_room_id
                         FROM pmp_projects",
                    )
                    .ok();
                if let Some(ref mut s) = stmt {
                    if let Ok(rows) = s.query_map([], |r| {
                        Ok((
                            UnifiedProject {
                                id: r.get(0)?,
                                name: r.get(1)?,
                                description: r.get(2)?,
                                project_manager: r.get(3)?,
                                sponsor: r.get(4)?,
                                baseline_budget: r.get(5)?,
                                contingency_reserve_pct: r.get(6)?,
                                start_date: r.get(7)?,
                                target_end_date: r.get(8)?,
                                last_active_mode: "workflow".to_string(),
                                created_at: r.get(9)?,
                                updated_at: r.get(10)?,
                            },
                            r.get::<_, Option<String>>(11)?,
                            r.get::<_, Option<String>>(12)?,
                        ))
                    }) {
                        for item in rows.flatten() {
                            let (proj, ed_ws_id, dr_room_id) = item;
                            let pid = proj.id.clone();
                            let _ = self.save_project(proj);
                            imported_count += 1;

                            if let Some(ws_id) = ed_ws_id {
                                if editor_db.exists() {
                                    let _ = self.import_editor_docs_for_project(&pid, editor_db, &ws_id);
                                }
                            }
                            if let Some(room_id) = dr_room_id {
                                if dr_db.exists() {
                                    let _ = self.import_dr_decisions_for_project(&pid, dr_db, &room_id);
                                }
                            }
                        }
                    }
                }
            }
        }
        Ok(imported_count)
    }

    fn import_editor_docs_for_project(
        &self,
        project_id: &str,
        editor_db: &Path,
        ws_id: &str,
    ) -> Result<(), String> {
        let src = Connection::open_with_flags(editor_db, OpenFlags::SQLITE_OPEN_READ_ONLY)
            .map_err(|e| e.to_string())?;
        let mut stmt = src
            .prepare(
                "SELECT d.title, d.content_markdown,
                        COALESCE(ec.intended_objective, ''),
                        COALESCE(ec.intended_readers, ''),
                        COALESCE(ec.sensitivities, ''),
                        d.word_count, d.updated_at
                 FROM documents d
                 LEFT JOIN editorial_contexts ec ON ec.document_id = d.id
                 WHERE d.workspace_id = ?1",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![ws_id], |r| {
                Ok(SuiteDocument {
                    id: Uuid::new_v4().to_string(),
                    project_id: project_id.to_string(),
                    title: r.get(0)?,
                    content_markdown: r.get(1)?,
                    objective: r.get(2)?,
                    audience: r.get(3)?,
                    alignment_notes: r.get(4)?,
                    word_count: r.get(5)?,
                    updated_at: r.get(6)?,
                })
            })
            .map_err(|e| e.to_string())?;
        for doc in rows.flatten() {
            let _ = self.save_document(doc);
        }
        Ok(())
    }

    fn import_dr_decisions_for_project(
        &self,
        project_id: &str,
        dr_db: &Path,
        room_id: &str,
    ) -> Result<(), String> {
        let src = Connection::open_with_flags(dr_db, OpenFlags::SQLITE_OPEN_READ_ONLY)
            .map_err(|e| e.to_string())?;
        let mut stmt = src
            .prepare(
                "SELECT template_type, title, status, owner, approver, decision_date,
                        summary, context_markdown, options_json, dissent_markdown,
                        final_decision_markdown, created_at, updated_at
                 FROM decisions WHERE room_id = ?1",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![room_id], |r| {
                Ok(DecisionRecord {
                    id: Uuid::new_v4().to_string(),
                    project_id: project_id.to_string(),
                    template_type: r.get(0)?,
                    title: r.get(1)?,
                    status: r.get(2)?,
                    owner: r.get(3)?,
                    approver: r.get(4)?,
                    decision_date: r.get(5)?,
                    summary: r.get(6)?,
                    context_markdown: r.get(7)?,
                    options_json: r.get(8)?,
                    dissent_markdown: r.get(9)?,
                    final_decision_markdown: r.get(10)?,
                    created_at: r.get(11)?,
                    updated_at: r.get(12)?,
                })
            })
            .map_err(|e| e.to_string())?;
        for dec in rows.flatten() {
            let _ = self.save_decision(dec);
        }
        Ok(())
    }

    // --- Settings ---
    pub fn get_app_settings(&self, default_backup_dir: &str) -> Result<AppSettings, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let raw: Option<String> = conn
            .query_row(
                "SELECT value FROM app_settings WHERE key = 'app_settings'",
                [],
                |r| r.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;
        if let Some(json_str) = raw {
            if let Ok(mut parsed) = serde_json::from_str::<AppSettings>(&json_str) {
                if parsed.backup_directory.trim().is_empty() {
                    parsed.backup_directory = default_backup_dir.to_string();
                }
                return Ok(parsed);
            }
        }
        Ok(AppSettings {
            ai_provider: "gemini".to_string(),
            default_model: "gemini-4-hydrogen".to_string(),
            lm_studio_base_url: "http://localhost:1234/v1".to_string(),
            lm_studio_model: String::new(),
            offline_mode: false,
            backup_directory: default_backup_dir.to_string(),
            backup_retention_count: 10,
            auto_backup_on_exit: true,
        })
    }

    pub fn save_app_settings(&self, settings: &AppSettings) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let json_str = serde_json::to_string(settings).map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO app_settings (key, value) VALUES ('app_settings', ?1)
             ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            params![json_str],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unified_project_across_all_three_modes() {
        let db = Database::open_in_memory().expect("open in-memory");
        let proj = UnifiedProject {
            id: "u1".into(),
            name: "Northbridge BESS 2027".into(),
            description: "Unified project".into(),
            project_manager: "Alex Rivera".into(),
            sponsor: "CFO".into(),
            baseline_budget: 14_500_000.0,
            contingency_reserve_pct: 10.0,
            start_date: "2027-01-15".into(),
            target_end_date: "2027-12-15".into(),
            last_active_mode: "editor".into(),
            created_at: "".into(),
            updated_at: "".into(),
        };
        db.save_project(proj).unwrap();

        db.save_document(SuiteDocument {
            id: "doc1".into(),
            project_id: "u1".into(),
            title: "Proposal".into(),
            content_markdown: "# Proposal\n40 MWh BESS".into(),
            objective: "Board approval".into(),
            audience: "Board".into(),
            alignment_notes: "10% contingency".into(),
            word_count: 0,
            updated_at: "".into(),
        })
        .unwrap();

        db.save_decision(DecisionRecord {
            id: "dec1".into(),
            project_id: "u1".into(),
            template_type: "pmp_charter".into(),
            title: "Charter Approval".into(),
            status: "challenged".into(),
            owner: "PM".into(),
            approver: "Board".into(),
            decision_date: "2027-01-20".into(),
            summary: "Authorise Charter".into(),
            context_markdown: "Context".into(),
            options_json: "[]".into(),
            dissent_markdown: "".into(),
            final_decision_markdown: "".into(),
            created_at: "".into(),
            updated_at: "".into(),
        })
        .unwrap();

        db.save_schedule_task(ScheduleTask {
            id: "t1".into(),
            project_id: "u1".into(),
            wbs_code: "1.1".into(),
            title: "Charter".into(),
            phase: "initiating".into(),
            owner_role: "PM".into(),
            duration_days: 15,
            start_date: "2027-01-15".into(),
            end_date: "2027-01-30".into(),
            dependencies: "".into(),
            estimated_cost: 50_000.0,
            resource_allocation: "1 FTE".into(),
            progress_pct: 100,
            status: "done".into(),
            notes: "".into(),
            updated_at: "".into(),
        })
        .unwrap();

        let overviews = db.list_project_overviews().unwrap();
        assert_eq!(overviews.len(), 1);
        assert_eq!(overviews[0].doc_count, 1);
        assert_eq!(overviews[0].decision_count, 1);
        assert_eq!(overviews[0].challenged_decisions, 1);
        assert_eq!(overviews[0].task_count, 1);
        assert_eq!(overviews[0].avg_progress_pct, 100);
    }
}
