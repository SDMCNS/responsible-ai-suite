use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use uuid::Uuid;

use crate::models::{
    AppSettings, DecisionChallenge, DecisionRecord, GovernanceMessage, GovernanceRoom,
};

pub struct Database {
    pub conn: Mutex<Connection>,
    pub db_path: PathBuf,
}

impl Database {
    pub fn open(db_path: &Path) -> Result<Self, String> {
        if let Some(parent) = db_path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
        conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             PRAGMA foreign_keys = ON;
             PRAGMA synchronous = NORMAL;",
        )
        .map_err(|e| e.to_string())?;
        let db = Self {
            conn: Mutex::new(conn),
            db_path: db_path.to_path_buf(),
        };
        db.migrate()?;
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
        db.migrate()?;
        Ok(db)
    }

    fn migrate(&self) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let now = Utc::now().to_rfc3339();
        conn.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS governance_rooms (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS decisions (
                id TEXT PRIMARY KEY,
                room_id TEXT NOT NULL REFERENCES governance_rooms(id) ON DELETE CASCADE,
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
                linked_editor_workspace_id TEXT,
                linked_editor_workspace_name TEXT,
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
                evidence_gap TEXT,
                status TEXT NOT NULL DEFAULT 'open',
                model_id TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS governance_messages (
                id TEXT PRIMARY KEY,
                decision_id TEXT NOT NULL REFERENCES decisions(id) ON DELETE CASCADE,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                model_id TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            ",
        )
        .map_err(|e| e.to_string())?;

        conn.execute(
            "INSERT OR IGNORE INTO governance_rooms (id, name, description, created_at)
             VALUES ('default-room', 'Executive Governance Room', 'Primary project governance and decision ledger', ?1)",
            params![now],
        )
        .map_err(|e| e.to_string())?;

        Ok(())
    }

    pub fn list_rooms(&self) -> Result<Vec<GovernanceRoom>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare("SELECT id, name, description, created_at FROM governance_rooms ORDER BY created_at ASC")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok(GovernanceRoom {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    description: row.get(2)?,
                    created_at: row.get(3)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn create_room(&self, name: &str, description: &str) -> Result<GovernanceRoom, String> {
        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO governance_rooms (id, name, description, created_at) VALUES (?1, ?2, ?3, ?4)",
            params![id, name, description, now],
        )
        .map_err(|e| e.to_string())?;
        Ok(GovernanceRoom {
            id,
            name: name.to_string(),
            description: description.to_string(),
            created_at: now,
        })
    }

    pub fn list_decisions(&self, room_id: Option<&str>) -> Result<Vec<DecisionRecord>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let sql = if room_id.is_some() {
            "SELECT id, room_id, template_type, title, status, owner, approver, decision_date, summary,
                    context_markdown, options_json, dissent_markdown, final_decision_markdown,
                    linked_editor_workspace_id, linked_editor_workspace_name, created_at, updated_at
             FROM decisions WHERE room_id = ?1 ORDER BY updated_at DESC"
        } else {
            "SELECT id, room_id, template_type, title, status, owner, approver, decision_date, summary,
                    context_markdown, options_json, dissent_markdown, final_decision_markdown,
                    linked_editor_workspace_id, linked_editor_workspace_name, created_at, updated_at
             FROM decisions ORDER BY updated_at DESC"
        };
        let mut stmt = conn.prepare(sql).map_err(|e| e.to_string())?;
        let map_row = |row: &rusqlite::Row| -> rusqlite::Result<DecisionRecord> {
            Ok(DecisionRecord {
                id: row.get(0)?,
                room_id: row.get(1)?,
                template_type: row.get(2)?,
                title: row.get(3)?,
                status: row.get(4)?,
                owner: row.get(5)?,
                approver: row.get(6)?,
                decision_date: row.get(7)?,
                summary: row.get(8)?,
                context_markdown: row.get(9)?,
                options_json: row.get(10)?,
                dissent_markdown: row.get(11)?,
                final_decision_markdown: row.get(12)?,
                linked_editor_workspace_id: row.get(13)?,
                linked_editor_workspace_name: row.get(14)?,
                created_at: row.get(15)?,
                updated_at: row.get(16)?,
            })
        };
        let mut out = Vec::new();
        if let Some(rid) = room_id {
            let rows = stmt.query_map(params![rid], map_row).map_err(|e| e.to_string())?;
            for r in rows {
                out.push(r.map_err(|e| e.to_string())?);
            }
        } else {
            let rows = stmt.query_map([], map_row).map_err(|e| e.to_string())?;
            for r in rows {
                out.push(r.map_err(|e| e.to_string())?);
            }
        }
        Ok(out)
    }

    pub fn save_decision(&self, rec: &DecisionRecord) -> Result<DecisionRecord, String> {
        let now = Utc::now().to_rfc3339();
        let id = if rec.id.is_empty() {
            Uuid::new_v4().to_string()
        } else {
            rec.id.clone()
        };
        let created = if rec.created_at.is_empty() {
            now.clone()
        } else {
            rec.created_at.clone()
        };
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO decisions (
                id, room_id, template_type, title, status, owner, approver, decision_date,
                summary, context_markdown, options_json, dissent_markdown, final_decision_markdown,
                linked_editor_workspace_id, linked_editor_workspace_name, created_at, updated_at
             ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17)
             ON CONFLICT(id) DO UPDATE SET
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
                linked_editor_workspace_id=excluded.linked_editor_workspace_id,
                linked_editor_workspace_name=excluded.linked_editor_workspace_name,
                updated_at=excluded.updated_at",
            params![
                id,
                rec.room_id,
                rec.template_type,
                rec.title,
                rec.status,
                rec.owner,
                rec.approver,
                rec.decision_date,
                rec.summary,
                rec.context_markdown,
                rec.options_json,
                rec.dissent_markdown,
                rec.final_decision_markdown,
                rec.linked_editor_workspace_id,
                rec.linked_editor_workspace_name,
                created,
                now
            ],
        )
        .map_err(|e| e.to_string())?;

        let mut saved = rec.clone();
        saved.id = id;
        saved.created_at = created;
        saved.updated_at = now;
        Ok(saved)
    }

    pub fn delete_decision(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM decisions WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn insert_challenges(
        &self,
        decision_id: &str,
        challenges: &[DecisionChallenge],
    ) -> Result<(), String> {
        let mut conn = self.conn.lock().map_err(|e| e.to_string())?;
        let tx = conn.transaction().map_err(|e| e.to_string())?;

        let mut existing = std::collections::HashSet::<String>::new();
        {
            let mut stmt = tx
                .prepare("SELECT LOWER(TRIM(title)) FROM decision_challenges WHERE decision_id = ?1 AND status != 'dismissed'")
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![decision_id], |r| r.get::<_, String>(0))
                .map_err(|e| e.to_string())?;
            for r in rows {
                existing.insert(r.map_err(|e| e.to_string())?);
            }
        }

        for c in challenges {
            let key = c.title.trim().to_lowercase();
            if existing.contains(&key) {
                continue;
            }
            existing.insert(key);
            tx.execute(
                "INSERT INTO decision_challenges (id, decision_id, challenge_type, severity, title, explanation, evidence_gap, status, model_id, created_at)
                 VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)",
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
                    c.created_at
                ],
            )
            .map_err(|e| e.to_string())?;
        }
        tx.commit().map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_challenges(&self, decision_id: &str) -> Result<Vec<DecisionChallenge>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, decision_id, challenge_type, severity, title, explanation, evidence_gap, status, model_id, created_at
                 FROM decision_challenges WHERE decision_id = ?1 ORDER BY created_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![decision_id], |row| {
                Ok(DecisionChallenge {
                    id: row.get(0)?,
                    decision_id: row.get(1)?,
                    challenge_type: row.get(2)?,
                    severity: row.get(3)?,
                    title: row.get(4)?,
                    explanation: row.get(5)?,
                    evidence_gap: row.get(6)?,
                    status: row.get(7)?,
                    model_id: row.get(8)?,
                    created_at: row.get(9)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn update_challenge_status(&self, id: &str, status: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE decision_challenges SET status = ?2 WHERE id = ?1",
            params![id, status],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn add_message(&self, msg: &GovernanceMessage) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO governance_messages (id, decision_id, role, content, model_id, created_at)
             VALUES (?1,?2,?3,?4,?5,?6)",
            params![msg.id, msg.decision_id, msg.role, msg.content, msg.model_id, msg.created_at],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_messages(&self, decision_id: &str) -> Result<Vec<GovernanceMessage>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, decision_id, role, content, model_id, created_at
                 FROM governance_messages WHERE decision_id = ?1 ORDER BY created_at ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![decision_id], |row| {
                Ok(GovernanceMessage {
                    id: row.get(0)?,
                    decision_id: row.get(1)?,
                    role: row.get(2)?,
                    content: row.get(3)?,
                    model_id: row.get(4)?,
                    created_at: row.get(5)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn get_app_settings(
        &self,
        default_editor_db: &str,
        default_backup_dir: &str,
    ) -> Result<AppSettings, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let raw: Option<String> = conn
            .query_row(
                "SELECT value FROM app_settings WHERE key = 'settings_json'",
                [],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;
        if let Some(json) = raw {
            if let Ok(parsed) = serde_json::from_str::<AppSettings>(&json) {
                return Ok(parsed);
            }
        }
        Ok(AppSettings {
            gemini_model: "gemini-3.5-flash-lite".to_string(),
            temperature: 0.2,
            max_output_tokens: 8192,
            editor_db_path: default_editor_db.to_string(),
            backup_directory: default_backup_dir.to_string(),
            backup_retention_count: 10,
            auto_backup_on_exit: true,
            llm_provider: "gemini".to_string(),
            lm_studio_base_url: "http://localhost:1234/v1".to_string(),
            lm_studio_model: "local-model".to_string(),
        })
    }

    pub fn save_app_settings(&self, settings: &AppSettings) -> Result<(), String> {
        let json = serde_json::to_string(settings).map_err(|e| e.to_string())?;
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO app_settings (key, value) VALUES ('settings_json', ?1)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![json],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn saves_decision_and_deduplicates_challenges() {
        let db = Database::open_in_memory().unwrap();
        let rec = DecisionRecord {
            id: String::new(),
            room_id: "default-room".into(),
            template_type: "capital_gate".into(),
            title: "Phase 1 Capital Gate".into(),
            status: "deliberation".into(),
            owner: "Chief Engineer".into(),
            approver: "Finance Committee".into(),
            decision_date: "2027-01-15".into(),
            summary: "Approve £14.5M Phase 1".into(),
            context_markdown: "Context".into(),
            options_json: "[]".into(),
            dissent_markdown: "Treasury noted contingency gap".into(),
            final_decision_markdown: "".into(),
            linked_editor_workspace_id: None,
            linked_editor_workspace_name: None,
            created_at: String::new(),
            updated_at: String::new(),
        };
        let saved = db.save_decision(&rec).unwrap();
        assert!(!saved.id.is_empty());

        let c1 = DecisionChallenge {
            id: Uuid::new_v4().to_string(),
            decision_id: saved.id.clone(),
            challenge_type: "pre_mortem".into(),
            severity: "major".into(),
            title: "Zero Contingency Risk".into(),
            explanation: "Missing 10% contingency".into(),
            evidence_gap: Some("Treasury Standing Orders".into()),
            status: "open".into(),
            model_id: "gemini-3.5-flash-lite".into(),
            created_at: Utc::now().to_rfc3339(),
        };
        let mut c2 = c1.clone();
        c2.id = Uuid::new_v4().to_string();

        db.insert_challenges(&saved.id, &[c1, c2]).unwrap();
        let listed = db.list_challenges(&saved.id).unwrap();
        assert_eq!(listed.len(), 1);
    }
}
