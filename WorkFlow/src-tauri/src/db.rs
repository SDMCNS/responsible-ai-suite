use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use crate::models::{
    AppSettings, PmChallenge, PmMessage, PmpDeliverable, PmpProject, RiskItem, ScheduleTask,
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
            CREATE TABLE IF NOT EXISTS pmp_projects (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                project_manager TEXT NOT NULL DEFAULT '',
                sponsor TEXT NOT NULL DEFAULT '',
                linked_editor_workspace_id TEXT,
                linked_editor_workspace_name TEXT,
                linked_decision_room_id TEXT,
                linked_decision_room_name TEXT,
                baseline_budget REAL NOT NULL DEFAULT 0.0,
                contingency_reserve_pct REAL NOT NULL DEFAULT 10.0,
                start_date TEXT NOT NULL DEFAULT '',
                target_end_date TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS pmp_deliverables (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL,
                phase TEXT NOT NULL,
                title TEXT NOT NULL,
                owner TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'not_started',
                due_date TEXT NOT NULL DEFAULT '',
                constraints_notes TEXT NOT NULL DEFAULT '',
                content_markdown TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL,
                FOREIGN KEY (project_id) REFERENCES pmp_projects(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS schedule_tasks (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL,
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
                updated_at TEXT NOT NULL,
                FOREIGN KEY (project_id) REFERENCES pmp_projects(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS risk_items (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL,
                title TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'risk',
                probability TEXT NOT NULL DEFAULT 'medium',
                impact TEXT NOT NULL DEFAULT 'medium',
                cost_exposure REAL NOT NULL DEFAULT 0.0,
                mitigation_plan TEXT NOT NULL DEFAULT '',
                owner TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'open',
                updated_at TEXT NOT NULL,
                FOREIGN KEY (project_id) REFERENCES pmp_projects(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS pm_challenges (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL,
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
                created_at TEXT NOT NULL,
                FOREIGN KEY (project_id) REFERENCES pmp_projects(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS pm_messages (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                model_id TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                FOREIGN KEY (project_id) REFERENCES pmp_projects(id) ON DELETE CASCADE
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

    // --- Projects ---
    pub fn list_projects(&self) -> Result<Vec<PmpProject>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, name, description, project_manager, sponsor,
                        linked_editor_workspace_id, linked_editor_workspace_name,
                        linked_decision_room_id, linked_decision_room_name,
                        baseline_budget, contingency_reserve_pct,
                        start_date, target_end_date, created_at, updated_at
                 FROM pmp_projects ORDER BY updated_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |r| {
                Ok(PmpProject {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    description: r.get(2)?,
                    project_manager: r.get(3)?,
                    sponsor: r.get(4)?,
                    linked_editor_workspace_id: r.get(5)?,
                    linked_editor_workspace_name: r.get(6)?,
                    linked_decision_room_id: r.get(7)?,
                    linked_decision_room_name: r.get(8)?,
                    baseline_budget: r.get(9)?,
                    contingency_reserve_pct: r.get(10)?,
                    start_date: r.get(11)?,
                    target_end_date: r.get(12)?,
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

    pub fn save_project(&self, mut p: PmpProject) -> Result<PmpProject, String> {
        let now = Utc::now().to_rfc3339();
        if p.created_at.is_empty() {
            p.created_at = now.clone();
        }
        p.updated_at = now;
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO pmp_projects (
                id, name, description, project_manager, sponsor,
                linked_editor_workspace_id, linked_editor_workspace_name,
                linked_decision_room_id, linked_decision_room_name,
                baseline_budget, contingency_reserve_pct,
                start_date, target_end_date, created_at, updated_at
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)
            ON CONFLICT(id) DO UPDATE SET
                name=excluded.name,
                description=excluded.description,
                project_manager=excluded.project_manager,
                sponsor=excluded.sponsor,
                linked_editor_workspace_id=excluded.linked_editor_workspace_id,
                linked_editor_workspace_name=excluded.linked_editor_workspace_name,
                linked_decision_room_id=excluded.linked_decision_room_id,
                linked_decision_room_name=excluded.linked_decision_room_name,
                baseline_budget=excluded.baseline_budget,
                contingency_reserve_pct=excluded.contingency_reserve_pct,
                start_date=excluded.start_date,
                target_end_date=excluded.target_end_date,
                updated_at=excluded.updated_at",
            params![
                p.id,
                p.name,
                p.description,
                p.project_manager,
                p.sponsor,
                p.linked_editor_workspace_id,
                p.linked_editor_workspace_name,
                p.linked_decision_room_id,
                p.linked_decision_room_name,
                p.baseline_budget,
                p.contingency_reserve_pct,
                p.start_date,
                p.target_end_date,
                p.created_at,
                p.updated_at,
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(p)
    }

    pub fn delete_project(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM pmp_projects WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    // --- Deliverables ---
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

    // --- Schedule Tasks ---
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

    // --- Risk & Assumption Items ---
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

    // --- AI PM Challenges ---
    pub fn list_challenges(&self, project_id: &str) -> Result<Vec<PmChallenge>, String> {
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

    pub fn insert_challenges(&self, items: &[PmChallenge]) -> Result<(), String> {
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

    pub fn update_challenge_status(&self, id: &str, status: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE pm_challenges SET status = ?1 WHERE id = ?2",
            params![status, id],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    // --- Deliberation Messages ---
    pub fn list_messages(&self, project_id: &str) -> Result<Vec<PmMessage>, String> {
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

    pub fn insert_message(&self, m: &PmMessage) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO pm_messages (id, project_id, role, content, model_id, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![m.id, m.project_id, m.role, m.content, m.model_id, m.created_at],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    // --- Settings ---
    pub fn get_app_settings(
        &self,
        default_editor_db: &str,
        default_decision_room_db: &str,
        default_backup_dir: &str,
    ) -> Result<AppSettings, String> {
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
                if parsed.editor_db_path.trim().is_empty() {
                    parsed.editor_db_path = default_editor_db.to_string();
                }
                if parsed.decision_room_db_path.trim().is_empty() {
                    parsed.decision_room_db_path = default_decision_room_db.to_string();
                }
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
            editor_db_path: default_editor_db.to_string(),
            decision_room_db_path: default_decision_room_db.to_string(),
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
    fn project_deliverable_task_risk_roundtrip() {
        let db = Database::open_in_memory().expect("in-memory db");
        let proj = PmpProject {
            id: "p1".into(),
            name: "Northbridge BESS".into(),
            description: "PMP Delivery".into(),
            project_manager: "Alex Rivera".into(),
            sponsor: "CFO".into(),
            linked_editor_workspace_id: None,
            linked_editor_workspace_name: None,
            linked_decision_room_id: None,
            linked_decision_room_name: None,
            baseline_budget: 14_500_000.0,
            contingency_reserve_pct: 10.0,
            start_date: "2027-01-15".into(),
            target_end_date: "2027-11-30".into(),
            created_at: "".into(),
            updated_at: "".into(),
        };
        db.save_project(proj).expect("save project");

        let deliv = PmpDeliverable {
            id: "d1".into(),
            project_id: "p1".into(),
            phase: "initiating".into(),
            title: "Project Charter".into(),
            owner: "PM".into(),
            status: "in_progress".into(),
            due_date: "2027-02-01".into(),
            constraints_notes: "10% reserve required".into(),
            content_markdown: "### Scope\nPhase 1 BESS".into(),
            updated_at: "".into(),
        };
        db.save_deliverable(deliv).expect("save deliverable");

        let task = ScheduleTask {
            id: "t1".into(),
            project_id: "p1".into(),
            wbs_code: "1.1".into(),
            title: "Charter Sign-off".into(),
            phase: "initiating".into(),
            owner_role: "Sponsor".into(),
            duration_days: 10,
            start_date: "2027-01-15".into(),
            end_date: "2027-01-29".into(),
            dependencies: "".into(),
            estimated_cost: 25_000.0,
            resource_allocation: "1 FTE PM".into(),
            progress_pct: 50,
            status: "active".into(),
            notes: "".into(),
            updated_at: "".into(),
        };
        db.save_schedule_task(task).expect("save task");

        let risk = RiskItem {
            id: "r1".into(),
            project_id: "p1".into(),
            title: "Grid Interconnect Delay".into(),
            category: "risk".into(),
            probability: "high".into(),
            impact: "high".into(),
            cost_exposure: 500_000.0,
            mitigation_plan: "Early utility pre-filing".into(),
            owner: "Grid Lead".into(),
            status: "open".into(),
            updated_at: "".into(),
        };
        db.save_risk_item(risk).expect("save risk");

        assert_eq!(db.list_projects().unwrap().len(), 1);
        assert_eq!(db.list_deliverables("p1").unwrap().len(), 1);
        assert_eq!(db.list_schedule_tasks("p1").unwrap().len(), 1);
        assert_eq!(db.list_risk_items("p1").unwrap().len(), 1);
    }
}
