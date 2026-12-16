use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use uuid::Uuid;

use crate::models::{
    AlignmentReference, AppSettings, DashboardSummary, DashboardTotals, DocumentRecord,
    DocumentSection, EditorialContext, EditorialMessage, EditorialObservation, EditorialSuggestion,
    ImageDescriptorRecord, RejectionMemory, ReviewSessionRecord, SearchResultItem,
    SectionDashboardRow, SectionEmbeddingRecord, SectionLinkRecord, SectionUpsert,
    SectionWithDocTitle, StyleGuide, VersionSnapshot, VoiceSample, WorkspaceExportBundle,
    WorkspaceRecord,
};
use crate::scope::hash_text;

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
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS schema_migrations (
                version INTEGER PRIMARY KEY,
                applied_at TEXT NOT NULL
            );",
        )
        .map_err(|e| e.to_string())?;

        let current_version: i64 = conn
            .query_row(
                "SELECT COALESCE(MAX(version), 0) FROM schema_migrations",
                [],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        if current_version < 1 {
            conn.execute_batch(
                "
                CREATE TABLE IF NOT EXISTS documents (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    content_markdown TEXT NOT NULL,
                    file_path TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    word_count INTEGER NOT NULL DEFAULT 0,
                    autosave_dirty INTEGER NOT NULL DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS sections (
                    id TEXT PRIMARY KEY,
                    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
                    parent_id TEXT,
                    heading_level INTEGER NOT NULL,
                    heading_text TEXT NOT NULL,
                    order_index INTEGER NOT NULL,
                    content_markdown TEXT NOT NULL,
                    content_hash TEXT NOT NULL,
                    editorial_status TEXT NOT NULL DEFAULT 'not_reviewed',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_sections_doc ON sections(document_id, order_index);

                CREATE TABLE IF NOT EXISTS editorial_contexts (
                    document_id TEXT PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
                    intended_objective TEXT NOT NULL DEFAULT '',
                    problem_addressed TEXT NOT NULL DEFAULT '',
                    desired_outcome TEXT NOT NULL DEFAULT '',
                    decisions_supported TEXT NOT NULL DEFAULT '',
                    intended_readers TEXT NOT NULL DEFAULT '',
                    technical_knowledge TEXT NOT NULL DEFAULT '',
                    organisational_position TEXT NOT NULL DEFAULT '',
                    interests_concerns TEXT NOT NULL DEFAULT '',
                    document_type TEXT NOT NULL DEFAULT 'technical_report',
                    formality TEXT NOT NULL DEFAULT 'Professional',
                    technical_depth TEXT NOT NULL DEFAULT 'Moderate',
                    directness TEXT NOT NULL DEFAULT 'Direct',
                    diplomacy TEXT NOT NULL DEFAULT 'Balanced',
                    persuasiveness TEXT NOT NULL DEFAULT 'Evidence-led',
                    desired_detail TEXT NOT NULL DEFAULT 'Concise',
                    background_info TEXT NOT NULL DEFAULT '',
                    sensitivities TEXT NOT NULL DEFAULT '',
                    constraints TEXT NOT NULL DEFAULT '',
                    assumptions TEXT NOT NULL DEFAULT '',
                    key_messages TEXT NOT NULL DEFAULT '',
                    terminology_preferences TEXT NOT NULL DEFAULT '',
                    things_to_avoid TEXT NOT NULL DEFAULT '',
                    free_text TEXT NOT NULL DEFAULT '',
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS review_sessions (
                    id TEXT PRIMARY KEY,
                    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
                    section_id TEXT,
                    operation_type TEXT NOT NULL,
                    scope_type TEXT NOT NULL,
                    model_id TEXT NOT NULL,
                    no_change_recommended INTEGER NOT NULL DEFAULT 0,
                    summary TEXT NOT NULL,
                    argument_map_json TEXT,
                    prompt_tokens INTEGER,
                    completion_tokens INTEGER,
                    total_tokens INTEGER,
                    transmitted_summary TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_reviews_doc ON review_sessions(document_id, created_at DESC);

                CREATE TABLE IF NOT EXISTS observations (
                    id TEXT PRIMARY KEY,
                    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
                    section_id TEXT,
                    review_id TEXT NOT NULL REFERENCES review_sessions(id) ON DELETE CASCADE,
                    review_type TEXT NOT NULL,
                    dimension TEXT NOT NULL,
                    severity TEXT NOT NULL,
                    title TEXT NOT NULL,
                    explanation TEXT NOT NULL,
                    quoted_text TEXT,
                    out_of_scope INTEGER NOT NULL DEFAULT 0,
                    status TEXT NOT NULL DEFAULT 'open',
                    assertion_category TEXT,
                    assertion_resolution TEXT,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_observations_doc ON observations(document_id, section_id);

                CREATE TABLE IF NOT EXISTS suggestions (
                    id TEXT PRIMARY KEY,
                    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
                    section_id TEXT,
                    review_id TEXT NOT NULL REFERENCES review_sessions(id) ON DELETE CASCADE,
                    review_type TEXT NOT NULL,
                    original_text TEXT NOT NULL,
                    original_text_hash TEXT NOT NULL,
                    proposed_text TEXT NOT NULL,
                    rationale TEXT NOT NULL,
                    change_category TEXT NOT NULL,
                    substantive_warning INTEGER NOT NULL DEFAULT 0,
                    model_id TEXT NOT NULL,
                    review_config_json TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'pending',
                    edited_text TEXT,
                    created_at TEXT NOT NULL,
                    decided_at TEXT
                );
                CREATE INDEX IF NOT EXISTS idx_suggestions_doc ON suggestions(document_id, section_id);

                CREATE TABLE IF NOT EXISTS editorial_messages (
                    id TEXT PRIMARY KEY,
                    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
                    section_id TEXT,
                    observation_id TEXT,
                    role TEXT NOT NULL,
                    content TEXT NOT NULL,
                    model_id TEXT,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS version_snapshots (
                    id TEXT PRIMARY KEY,
                    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
                    label TEXT NOT NULL,
                    trigger_type TEXT NOT NULL,
                    content_markdown TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_snapshots_doc ON version_snapshots(document_id, created_at DESC);

                CREATE TABLE IF NOT EXISTS style_guides (
                    id TEXT PRIMARY KEY,
                    document_id TEXT REFERENCES documents(id) ON DELETE CASCADE,
                    name TEXT NOT NULL,
                    preferred_terminology TEXT NOT NULL DEFAULT '',
                    acronym_definitions TEXT NOT NULL DEFAULT '',
                    capitalisation_rules TEXT NOT NULL DEFAULT '',
                    spelling_conventions TEXT NOT NULL DEFAULT '',
                    expressions_to_avoid TEXT NOT NULL DEFAULT '',
                    organisational_conventions TEXT NOT NULL DEFAULT '',
                    formatting_preferences TEXT NOT NULL DEFAULT '',
                    authorial_style_preferences TEXT NOT NULL DEFAULT '',
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS voice_samples (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    sample_text TEXT NOT NULL,
                    enabled INTEGER NOT NULL DEFAULT 1,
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
                "INSERT INTO schema_migrations (version, applied_at) VALUES (1, ?1)",
                params![Utc::now().to_rfc3339()],
            )
            .map_err(|e| e.to_string())?;
        }

        if current_version < 2 {
            conn.execute_batch(
                "
                CREATE TABLE IF NOT EXISTS section_embeddings (
                    section_id TEXT PRIMARY KEY REFERENCES sections(id) ON DELETE CASCADE,
                    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
                    content_hash TEXT NOT NULL,
                    model_id TEXT NOT NULL,
                    embedding_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_sec_emb_doc ON section_embeddings(document_id);
                ",
            )
            .map_err(|e| e.to_string())?;

            conn.execute(
                "INSERT INTO schema_migrations (version, applied_at) VALUES (2, ?1)",
                params![Utc::now().to_rfc3339()],
            )
            .map_err(|e| e.to_string())?;
        }

        if current_version < 3 {
            conn.execute_batch(
                "
                CREATE TABLE IF NOT EXISTS image_descriptors (
                    id TEXT PRIMARY KEY,
                    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
                    section_id TEXT,
                    image_label TEXT NOT NULL,
                    image_hash TEXT NOT NULL,
                    hidden_descriptor TEXT NOT NULL,
                    model_id TEXT,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_img_desc_doc ON image_descriptors(document_id, section_id);
                ",
            )
            .map_err(|e| e.to_string())?;

            conn.execute(
                "INSERT INTO schema_migrations (version, applied_at) VALUES (3, ?1)",
                params![Utc::now().to_rfc3339()],
            )
            .map_err(|e| e.to_string())?;
        }

        if current_version < 4 {
            conn.execute_batch(
                "
                CREATE TABLE IF NOT EXISTS alignment_references (
                    id TEXT PRIMARY KEY,
                    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
                    reference_document_id TEXT,
                    title TEXT NOT NULL,
                    alignment_notes TEXT NOT NULL DEFAULT '',
                    excerpt_markdown TEXT NOT NULL DEFAULT '',
                    enabled INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_align_doc ON alignment_references(document_id);

                CREATE TABLE IF NOT EXISTS rejection_memories (
                    id TEXT PRIMARY KEY,
                    document_id TEXT REFERENCES documents(id) ON DELETE CASCADE,
                    original_text TEXT NOT NULL,
                    proposed_text TEXT NOT NULL,
                    reason TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                ",
            )
            .map_err(|e| e.to_string())?;

            conn.execute(
                "INSERT INTO schema_migrations (version, applied_at) VALUES (4, ?1)",
                params![Utc::now().to_rfc3339()],
            )
            .map_err(|e| e.to_string())?;
        }

        if current_version < 5 {
            let now = Utc::now().to_rfc3339();
            conn.execute_batch(
                "
                CREATE TABLE IF NOT EXISTS workspaces (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    description TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL
                );
                ",
            )
            .map_err(|e| e.to_string())?;

            // Ensure default workspace exists
            let default_ws_id = "default-workspace".to_string();
            conn.execute(
                "INSERT OR IGNORE INTO workspaces (id, name, description, created_at) VALUES (?1, 'Default Workspace', 'Primary editorial project folder', ?2)",
                params![default_ws_id, now],
            )
            .map_err(|e| e.to_string())?;

            // Add workspace_id column to documents if not present
            let has_ws_col: bool = conn
                .query_row(
                    "SELECT COUNT(*) > 0 FROM pragma_table_info('documents') WHERE name = 'workspace_id'",
                    [],
                    |row| row.get(0),
                )
                .unwrap_or(false);
            if !has_ws_col {
                conn.execute(
                    "ALTER TABLE documents ADD COLUMN workspace_id TEXT REFERENCES workspaces(id) ON DELETE SET NULL",
                    [],
                )
                .map_err(|e| e.to_string())?;
            }
            conn.execute(
                "UPDATE documents SET workspace_id = ?1 WHERE workspace_id IS NULL",
                params![default_ws_id],
            )
            .map_err(|e| e.to_string())?;

            conn.execute_batch(
                "
                CREATE TABLE IF NOT EXISTS section_links (
                    id TEXT PRIMARY KEY,
                    workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
                    source_section_id TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
                    target_section_id TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
                    link_note TEXT NOT NULL DEFAULT '',
                    source_hash_at_link TEXT NOT NULL DEFAULT '',
                    target_hash_at_link TEXT NOT NULL DEFAULT '',
                    needs_review INTEGER NOT NULL DEFAULT 0,
                    flagged_reason TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_seclink_src ON section_links(source_section_id);
                CREATE INDEX IF NOT EXISTS idx_seclink_tgt ON section_links(target_section_id);
                ",
            )
            .map_err(|e| e.to_string())?;

            conn.execute(
                "INSERT INTO schema_migrations (version, applied_at) VALUES (5, ?1)",
                params![now],
            )
            .map_err(|e| e.to_string())?;
        }

        Ok(())
    }

    pub fn list_workspaces(&self) -> Result<Vec<WorkspaceRecord>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare("SELECT id, name, description, created_at FROM workspaces ORDER BY created_at ASC")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok(WorkspaceRecord {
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

    pub fn create_workspace(&self, name: &str, description: &str) -> Result<WorkspaceRecord, String> {
        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO workspaces (id, name, description, created_at) VALUES (?1, ?2, ?3, ?4)",
            params![id, name, description, now],
        )
        .map_err(|e| e.to_string())?;
        Ok(WorkspaceRecord {
            id,
            name: name.to_string(),
            description: description.to_string(),
            created_at: now,
        })
    }

    pub fn rename_workspace(&self, id: &str, name: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE workspaces SET name = ?2 WHERE id = ?1",
            params![id, name],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn delete_workspace(&self, id: &str) -> Result<(), String> {
        let mut conn = self.conn.lock().map_err(|e| e.to_string())?;
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM workspaces", [], |r| r.get(0))
            .map_err(|e| e.to_string())?;
        if count <= 1 {
            return Err("Cannot delete the only remaining workspace.".to_string());
        }
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        tx.execute("DELETE FROM documents WHERE workspace_id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        tx.execute("DELETE FROM workspaces WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        tx.commit().map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn export_workspace_bundle(&self, workspace_id: &str) -> Result<WorkspaceExportBundle, String> {
        let workspace = self
            .list_workspaces()?
            .into_iter()
            .find(|w| w.id == workspace_id)
            .ok_or_else(|| "Workspace not found.".to_string())?;

        let documents: Vec<DocumentRecord> = self
            .list_documents()?
            .into_iter()
            .filter(|d| d.workspace_id.as_deref() == Some(workspace_id))
            .collect();

        let mut sections = Vec::new();
        let mut editorial_contexts = Vec::new();
        let mut alignment_references = Vec::new();
        for doc in &documents {
            sections.extend(self.list_sections(&doc.id)?);
            editorial_contexts.push(self.get_editorial_context(&doc.id)?);
            alignment_references.extend(self.list_alignment_references(&doc.id)?);
        }
        let section_links = self.list_section_links(Some(workspace_id))?;

        Ok(WorkspaceExportBundle {
            format_version: 1,
            workspace,
            documents,
            sections,
            editorial_contexts,
            alignment_references,
            section_links,
        })
    }

    pub fn import_workspace_bundle(
        &self,
        bundle: WorkspaceExportBundle,
    ) -> Result<WorkspaceRecord, String> {
        let new_ws = self.create_workspace(&bundle.workspace.name, &bundle.workspace.description)?;
        let mut doc_id_map = std::collections::HashMap::<String, String>::new();
        let mut sec_id_map = std::collections::HashMap::<String, String>::new();

        for doc in &bundle.documents {
            let created = self.create_document(
                &doc.title,
                &doc.content_markdown,
                None,
                Some(new_ws.id.clone()),
            )?;
            doc_id_map.insert(doc.id.clone(), created.id);
        }

        // Pre-allocate new section IDs so parent_id and section_links map cleanly
        for sec in &bundle.sections {
            sec_id_map.insert(sec.id.clone(), Uuid::new_v4().to_string());
        }

        for doc in &bundle.documents {
            let Some(new_doc_id) = doc_id_map.get(&doc.id) else {
                continue;
            };
            let doc_sections: Vec<SectionUpsert> = bundle
                .sections
                .iter()
                .filter(|s| s.document_id == doc.id)
                .map(|s| SectionUpsert {
                    id: sec_id_map.get(&s.id).cloned().unwrap_or_else(|| Uuid::new_v4().to_string()),
                    parent_id: s.parent_id.as_ref().and_then(|pid| sec_id_map.get(pid).cloned()),
                    heading_level: s.heading_level,
                    heading_text: s.heading_text.clone(),
                    order_index: s.order_index,
                    content_markdown: s.content_markdown.clone(),
                })
                .collect();
            self.save_document(
                new_doc_id,
                &doc.title,
                &doc.content_markdown,
                &doc_sections,
                None,
                false,
            )?;
        }

        for ctx in &bundle.editorial_contexts {
            if let Some(new_doc_id) = doc_id_map.get(&ctx.document_id) {
                let mut cloned = ctx.clone();
                cloned.document_id = new_doc_id.clone();
                self.save_editorial_context(&cloned)?;
            }
        }

        for ar in &bundle.alignment_references {
            if let Some(new_doc_id) = doc_id_map.get(&ar.document_id) {
                let mapped_ref = ar
                    .reference_document_id
                    .as_ref()
                    .and_then(|rid| doc_id_map.get(rid).cloned());
                self.save_alignment_reference(
                    new_doc_id,
                    mapped_ref,
                    &ar.title,
                    &ar.alignment_notes,
                    &ar.excerpt_markdown,
                    ar.enabled,
                )?;
            }
        }

        for link in &bundle.section_links {
            if let (Some(src), Some(tgt)) = (
                sec_id_map.get(&link.source_section_id),
                sec_id_map.get(&link.target_section_id),
            ) {
                self.create_section_link(Some(new_ws.id.clone()), src, tgt, &link.link_note)?;
            }
        }

        Ok(new_ws)
    }

    pub fn move_document_to_workspace(
        &self,
        document_id: &str,
        workspace_id: &str,
    ) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE documents SET workspace_id = ?2 WHERE id = ?1",
            params![document_id, workspace_id],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_documents(&self) -> Result<Vec<DocumentRecord>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, workspace_id, title, content_markdown, file_path, created_at, updated_at, word_count, autosave_dirty
                 FROM documents ORDER BY updated_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok(DocumentRecord {
                    id: row.get(0)?,
                    workspace_id: row.get(1)?,
                    title: row.get(2)?,
                    content_markdown: row.get(3)?,
                    file_path: row.get(4)?,
                    created_at: row.get(5)?,
                    updated_at: row.get(6)?,
                    word_count: row.get(7)?,
                    autosave_dirty: row.get::<_, i64>(8)? != 0,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut docs = Vec::new();
        for r in rows {
            docs.push(r.map_err(|e| e.to_string())?);
        }
        Ok(docs)
    }

    pub fn create_document(
        &self,
        title: &str,
        content_markdown: &str,
        file_path: Option<String>,
        workspace_id: Option<String>,
    ) -> Result<DocumentRecord, String> {
        let now = Utc::now().to_rfc3339();
        let id = Uuid::new_v4().to_string();
        let ws_id = workspace_id.unwrap_or_else(|| "default-workspace".to_string());
        let word_count = content_markdown.split_whitespace().count() as i64;
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO documents (id, workspace_id, title, content_markdown, file_path, created_at, updated_at, word_count, autosave_dirty)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 0)",
            params![id, ws_id, title, content_markdown, file_path, now, now, word_count],
        )
        .map_err(|e| e.to_string())?;

        conn.execute(
            "INSERT INTO editorial_contexts (document_id, updated_at) VALUES (?1, ?2)",
            params![id, now],
        )
        .map_err(|e| e.to_string())?;

        Ok(DocumentRecord {
            id,
            workspace_id: Some(ws_id),
            title: title.to_string(),
            content_markdown: content_markdown.to_string(),
            file_path,
            created_at: now.clone(),
            updated_at: now,
            word_count,
            autosave_dirty: false,
        })
    }

    pub fn get_document(&self, id: &str) -> Result<Option<DocumentRecord>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.query_row(
            "SELECT id, workspace_id, title, content_markdown, file_path, created_at, updated_at, word_count, autosave_dirty
             FROM documents WHERE id = ?1",
            params![id],
            |row| {
                Ok(DocumentRecord {
                    id: row.get(0)?,
                    workspace_id: row.get(1)?,
                    title: row.get(2)?,
                    content_markdown: row.get(3)?,
                    file_path: row.get(4)?,
                    created_at: row.get(5)?,
                    updated_at: row.get(6)?,
                    word_count: row.get(7)?,
                    autosave_dirty: row.get::<_, i64>(8)? != 0,
                })
            },
        )
        .optional()
        .map_err(|e| e.to_string())
    }

    pub fn save_document(
        &self,
        id: &str,
        title: &str,
        content_markdown: &str,
        sections: &[SectionUpsert],
        file_path: Option<String>,
        autosave_dirty: bool,
    ) -> Result<DocumentRecord, String> {
        let now = Utc::now().to_rfc3339();
        let word_count = content_markdown.split_whitespace().count() as i64;
        let mut conn = self.conn.lock().map_err(|e| e.to_string())?;
        let tx = conn.transaction().map_err(|e| e.to_string())?;

        tx.execute(
            "UPDATE documents
             SET title = ?2, content_markdown = ?3, file_path = COALESCE(?4, file_path),
                 updated_at = ?5, word_count = ?6, autosave_dirty = ?7
             WHERE id = ?1",
            params![
                id,
                title,
                content_markdown,
                file_path,
                now,
                word_count,
                if autosave_dirty { 1 } else { 0 }
            ],
        )
        .map_err(|e| e.to_string())?;

        // Preserve existing editorial_status, created_at, and content_hash for sections with matching stable IDs
        let mut existing_meta = std::collections::HashMap::<String, (String, String, String)>::new();
        {
            let mut stmt = tx
                .prepare("SELECT id, editorial_status, created_at, content_hash FROM sections WHERE document_id = ?1")
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![id], |row| {
                    Ok((
                        row.get::<_, String>(0)?,
                        row.get::<_, String>(1)?,
                        row.get::<_, String>(2)?,
                        row.get::<_, String>(3)?,
                    ))
                })
                .map_err(|e| e.to_string())?;
            for r in rows {
                let (sid, status, created, chash) = r.map_err(|e| e.to_string())?;
                existing_meta.insert(sid, (status, created, chash));
            }
        }

        let new_ids: std::collections::HashSet<&str> = sections.iter().map(|s| s.id.as_str()).collect();
        for old_id in existing_meta.keys() {
            if !new_ids.contains(old_id.as_str()) {
                tx.execute("DELETE FROM sections WHERE id = ?1", params![old_id])
                    .map_err(|e| e.to_string())?;
            }
        }

        for s in sections {
            let (status, created, old_hash) = existing_meta
                .get(&s.id)
                .cloned()
                .unwrap_or_else(|| ("not_reviewed".to_string(), now.clone(), String::new()));
            let c_hash = hash_text(&s.content_markdown);
            tx.execute(
                "INSERT INTO sections (id, document_id, parent_id, heading_level, heading_text, order_index, content_markdown, content_hash, editorial_status, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
                 ON CONFLICT(id) DO UPDATE SET
                    parent_id = excluded.parent_id,
                    heading_level = excluded.heading_level,
                    heading_text = excluded.heading_text,
                    order_index = excluded.order_index,
                    content_markdown = excluded.content_markdown,
                    content_hash = excluded.content_hash,
                    updated_at = excluded.updated_at",
                params![
                    s.id,
                    id,
                    s.parent_id,
                    s.heading_level,
                    s.heading_text,
                    s.order_index,
                    s.content_markdown,
                    c_hash,
                    status,
                    created,
                    now
                ],
            )
            .map_err(|e| e.to_string())?;

            // If an existing section's content changed, flag any linked sections in other documents for review
            if !old_hash.is_empty() && old_hash != c_hash {
                let reason = format!(
                    "Linked section '{}' in '{}' was modified.",
                    s.heading_text, title
                );
                tx.execute(
                    "UPDATE section_links
                     SET needs_review = 1, flagged_reason = ?2
                     WHERE source_section_id = ?1 OR target_section_id = ?1",
                    params![s.id, reason],
                )
                .map_err(|e| e.to_string())?;
            }
        }

        tx.commit().map_err(|e| e.to_string())?;
        drop(conn);

        self.get_document(id)?
            .ok_or_else(|| "Document not found after save".to_string())
    }

    pub fn delete_document(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM documents WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_sections(&self, document_id: &str) -> Result<Vec<DocumentSection>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, document_id, parent_id, heading_level, heading_text, order_index, content_markdown, content_hash, editorial_status, created_at, updated_at
                 FROM sections WHERE document_id = ?1 ORDER BY order_index ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![document_id], |row| {
                Ok(DocumentSection {
                    id: row.get(0)?,
                    document_id: row.get(1)?,
                    parent_id: row.get(2)?,
                    heading_level: row.get(3)?,
                    heading_text: row.get(4)?,
                    order_index: row.get(5)?,
                    content_markdown: row.get(6)?,
                    content_hash: row.get(7)?,
                    editorial_status: row.get(8)?,
                    created_at: row.get(9)?,
                    updated_at: row.get(10)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut list = Vec::new();
        for r in rows {
            list.push(r.map_err(|e| e.to_string())?);
        }
        Ok(list)
    }

    pub fn get_editorial_context(&self, document_id: &str) -> Result<EditorialContext, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let ctx = conn
            .query_row(
                "SELECT document_id, intended_objective, problem_addressed, desired_outcome, decisions_supported,
                        intended_readers, technical_knowledge, organisational_position, interests_concerns,
                        document_type, formality, technical_depth, directness, diplomacy, persuasiveness, desired_detail,
                        background_info, sensitivities, constraints, assumptions, key_messages,
                        terminology_preferences, things_to_avoid, free_text, updated_at
                 FROM editorial_contexts WHERE document_id = ?1",
                params![document_id],
                |row| {
                    Ok(EditorialContext {
                        document_id: row.get(0)?,
                        intended_objective: row.get(1)?,
                        problem_addressed: row.get(2)?,
                        desired_outcome: row.get(3)?,
                        decisions_supported: row.get(4)?,
                        intended_readers: row.get(5)?,
                        technical_knowledge: row.get(6)?,
                        organisational_position: row.get(7)?,
                        interests_concerns: row.get(8)?,
                        document_type: row.get(9)?,
                        formality: row.get(10)?,
                        technical_depth: row.get(11)?,
                        directness: row.get(12)?,
                        diplomacy: row.get(13)?,
                        persuasiveness: row.get(14)?,
                        desired_detail: row.get(15)?,
                        background_info: row.get(16)?,
                        sensitivities: row.get(17)?,
                        constraints: row.get(18)?,
                        assumptions: row.get(19)?,
                        key_messages: row.get(20)?,
                        terminology_preferences: row.get(21)?,
                        things_to_avoid: row.get(22)?,
                        free_text: row.get(23)?,
                        updated_at: row.get(24)?,
                    })
                },
            )
            .optional()
            .map_err(|e| e.to_string())?;

        if let Some(c) = ctx {
            Ok(c)
        } else {
            let now = Utc::now().to_rfc3339();
            conn.execute(
                "INSERT INTO editorial_contexts (document_id, updated_at) VALUES (?1, ?2)",
                params![document_id, now],
            )
            .map_err(|e| e.to_string())?;
            drop(conn);
            self.get_editorial_context(document_id)
        }
    }

    pub fn save_editorial_context(&self, ctx: &EditorialContext) -> Result<EditorialContext, String> {
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO editorial_contexts (
                document_id, intended_objective, problem_addressed, desired_outcome, decisions_supported,
                intended_readers, technical_knowledge, organisational_position, interests_concerns,
                document_type, formality, technical_depth, directness, diplomacy, persuasiveness, desired_detail,
                background_info, sensitivities, constraints, assumptions, key_messages,
                terminology_preferences, things_to_avoid, free_text, updated_at
             ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,?22,?23,?24,?25)
             ON CONFLICT(document_id) DO UPDATE SET
                intended_objective=excluded.intended_objective,
                problem_addressed=excluded.problem_addressed,
                desired_outcome=excluded.desired_outcome,
                decisions_supported=excluded.decisions_supported,
                intended_readers=excluded.intended_readers,
                technical_knowledge=excluded.technical_knowledge,
                organisational_position=excluded.organisational_position,
                interests_concerns=excluded.interests_concerns,
                document_type=excluded.document_type,
                formality=excluded.formality,
                technical_depth=excluded.technical_depth,
                directness=excluded.directness,
                diplomacy=excluded.diplomacy,
                persuasiveness=excluded.persuasiveness,
                desired_detail=excluded.desired_detail,
                background_info=excluded.background_info,
                sensitivities=excluded.sensitivities,
                constraints=excluded.constraints,
                assumptions=excluded.assumptions,
                key_messages=excluded.key_messages,
                terminology_preferences=excluded.terminology_preferences,
                things_to_avoid=excluded.things_to_avoid,
                free_text=excluded.free_text,
                updated_at=excluded.updated_at",
            params![
                ctx.document_id,
                ctx.intended_objective,
                ctx.problem_addressed,
                ctx.desired_outcome,
                ctx.decisions_supported,
                ctx.intended_readers,
                ctx.technical_knowledge,
                ctx.organisational_position,
                ctx.interests_concerns,
                ctx.document_type,
                ctx.formality,
                ctx.technical_depth,
                ctx.directness,
                ctx.diplomacy,
                ctx.persuasiveness,
                ctx.desired_detail,
                ctx.background_info,
                ctx.sensitivities,
                ctx.constraints,
                ctx.assumptions,
                ctx.key_messages,
                ctx.terminology_preferences,
                ctx.things_to_avoid,
                ctx.free_text,
                now
            ],
        )
        .map_err(|e| e.to_string())?;
        drop(conn);
        self.get_editorial_context(&ctx.document_id)
    }

    pub fn insert_review_results(
        &self,
        session: &ReviewSessionRecord,
        observations: &[EditorialObservation],
        suggestions: &[EditorialSuggestion],
    ) -> Result<(), String> {
        let mut conn = self.conn.lock().map_err(|e| e.to_string())?;
        let tx = conn.transaction().map_err(|e| e.to_string())?;

        tx.execute(
            "INSERT INTO review_sessions (id, document_id, section_id, operation_type, scope_type, model_id, no_change_recommended, summary, argument_map_json, prompt_tokens, completion_tokens, total_tokens, transmitted_summary, created_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14)",
            params![
                session.id,
                session.document_id,
                session.section_id,
                session.operation_type,
                session.scope_type,
                session.model_id,
                if session.no_change_recommended { 1 } else { 0 },
                session.summary,
                session.argument_map_json,
                session.prompt_tokens,
                session.completion_tokens,
                session.total_tokens,
                session.transmitted_summary,
                session.created_at,
            ],
        )
        .map_err(|e| e.to_string())?;

        // Deduplicate observations: skip if an active observation with the same normalized title
        // or same quoted_text + dimension already exists for this document/section.
        let mut existing_obs_keys: std::collections::HashSet<String> = std::collections::HashSet::new();
        {
            let mut stmt = tx
                .prepare(
                    "SELECT COALESCE(section_id, ''), LOWER(TRIM(title)), LOWER(TRIM(dimension)), LOWER(TRIM(COALESCE(quoted_text, '')))
                     FROM observations WHERE document_id = ?1 AND status != 'dismissed'",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![session.document_id], |row| {
                    Ok((
                        row.get::<_, String>(0)?,
                        row.get::<_, String>(1)?,
                        row.get::<_, String>(2)?,
                        row.get::<_, String>(3)?,
                    ))
                })
                .map_err(|e| e.to_string())?;
            for r in rows {
                let (sid, t, dim, q) = r.map_err(|e| e.to_string())?;
                existing_obs_keys.insert(format!("{}|title|{}", sid, t));
                if !q.is_empty() {
                    existing_obs_keys.insert(format!("{}|quote|{}|{}", sid, dim, q));
                }
            }
        }

        for obs in observations {
            let sid = obs.section_id.as_deref().unwrap_or("");
            let title_key = format!("{}|title|{}", sid, obs.title.trim().to_lowercase());
            let quote_norm = obs.quoted_text.as_deref().unwrap_or("").trim().to_lowercase();
            let quote_key = format!("{}|quote|{}|{}", sid, obs.dimension.trim().to_lowercase(), quote_norm);

            if existing_obs_keys.contains(&title_key)
                || (!quote_norm.is_empty() && existing_obs_keys.contains(&quote_key))
            {
                continue;
            }
            existing_obs_keys.insert(title_key);
            if !quote_norm.is_empty() {
                existing_obs_keys.insert(quote_key);
            }

            tx.execute(
                "INSERT INTO observations (id, document_id, section_id, review_id, review_type, dimension, severity, title, explanation, quoted_text, out_of_scope, status, assertion_category, assertion_resolution, created_at)
                 VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15)",
                params![
                    obs.id,
                    obs.document_id,
                    obs.section_id,
                    obs.review_id,
                    obs.review_type,
                    obs.dimension,
                    obs.severity,
                    obs.title,
                    obs.explanation,
                    obs.quoted_text,
                    if obs.out_of_scope { 1 } else { 0 },
                    obs.status,
                    obs.assertion_category,
                    obs.assertion_resolution,
                    obs.created_at,
                ],
            )
            .map_err(|e| e.to_string())?;
        }

        // Deduplicate pending suggestions for the same original -> proposed text
        let mut existing_sug_keys: std::collections::HashSet<String> = std::collections::HashSet::new();
        {
            let mut stmt = tx
                .prepare(
                    "SELECT LOWER(TRIM(original_text)), LOWER(TRIM(proposed_text))
                     FROM suggestions WHERE document_id = ?1 AND status = 'pending'",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![session.document_id], |row| {
                    Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
                })
                .map_err(|e| e.to_string())?;
            for r in rows {
                let (o, p) = r.map_err(|e| e.to_string())?;
                existing_sug_keys.insert(format!("{}->{}", o, p));
            }
        }

        for sug in suggestions {
            let sug_key = format!(
                "{}->{}",
                sug.original_text.trim().to_lowercase(),
                sug.proposed_text.trim().to_lowercase()
            );
            if existing_sug_keys.contains(&sug_key) {
                continue;
            }
            existing_sug_keys.insert(sug_key);

            tx.execute(
                "INSERT INTO suggestions (id, document_id, section_id, review_id, review_type, original_text, original_text_hash, proposed_text, rationale, change_category, substantive_warning, model_id, review_config_json, status, edited_text, created_at, decided_at)
                 VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17)",
                params![
                    sug.id,
                    sug.document_id,
                    sug.section_id,
                    sug.review_id,
                    sug.review_type,
                    sug.original_text,
                    sug.original_text_hash,
                    sug.proposed_text,
                    sug.rationale,
                    sug.change_category,
                    if sug.substantive_warning { 1 } else { 0 },
                    sug.model_id,
                    sug.review_config_json,
                    sug.status,
                    sug.edited_text,
                    sug.created_at,
                    sug.decided_at,
                ],
            )
            .map_err(|e| e.to_string())?;
        }

        if let Some(sec_id) = &session.section_id {
            let new_status = if !suggestions.is_empty() {
                "suggestions_available"
            } else if !observations.is_empty() {
                "observations_outstanding"
            } else {
                "review_completed"
            };
            tx.execute(
                "UPDATE sections SET editorial_status = ?2 WHERE id = ?1",
                params![sec_id, new_status],
            )
            .map_err(|e| e.to_string())?;
        }

        tx.commit().map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_review_sessions(&self, document_id: &str) -> Result<Vec<ReviewSessionRecord>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, document_id, section_id, operation_type, scope_type, model_id, no_change_recommended, summary, argument_map_json, prompt_tokens, completion_tokens, total_tokens, transmitted_summary, created_at
                 FROM review_sessions WHERE document_id = ?1 ORDER BY created_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![document_id], |row| {
                Ok(ReviewSessionRecord {
                    id: row.get(0)?,
                    document_id: row.get(1)?,
                    section_id: row.get(2)?,
                    operation_type: row.get(3)?,
                    scope_type: row.get(4)?,
                    model_id: row.get(5)?,
                    no_change_recommended: row.get::<_, i64>(6)? != 0,
                    summary: row.get(7)?,
                    argument_map_json: row.get(8)?,
                    prompt_tokens: row.get(9)?,
                    completion_tokens: row.get(10)?,
                    total_tokens: row.get(11)?,
                    transmitted_summary: row.get(12)?,
                    created_at: row.get(13)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn list_observations(&self, document_id: &str) -> Result<Vec<EditorialObservation>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, document_id, section_id, review_id, review_type, dimension, severity, title, explanation, quoted_text, out_of_scope, status, assertion_category, assertion_resolution, created_at
                 FROM observations WHERE document_id = ?1 ORDER BY created_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![document_id], |row| {
                Ok(EditorialObservation {
                    id: row.get(0)?,
                    document_id: row.get(1)?,
                    section_id: row.get(2)?,
                    review_id: row.get(3)?,
                    review_type: row.get(4)?,
                    dimension: row.get(5)?,
                    severity: row.get(6)?,
                    title: row.get(7)?,
                    explanation: row.get(8)?,
                    quoted_text: row.get(9)?,
                    out_of_scope: row.get::<_, i64>(10)? != 0,
                    status: row.get(11)?,
                    assertion_category: row.get(12)?,
                    assertion_resolution: row.get(13)?,
                    created_at: row.get(14)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn update_observation_status(
        &self,
        id: &str,
        status: &str,
        assertion_resolution: Option<String>,
    ) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE observations SET status = ?2, assertion_resolution = COALESCE(?3, assertion_resolution) WHERE id = ?1",
            params![id, status, assertion_resolution],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_suggestions(&self, document_id: &str) -> Result<Vec<EditorialSuggestion>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, document_id, section_id, review_id, review_type, original_text, original_text_hash, proposed_text, rationale, change_category, substantive_warning, model_id, review_config_json, status, edited_text, created_at, decided_at
                 FROM suggestions WHERE document_id = ?1 ORDER BY created_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![document_id], |row| {
                Ok(EditorialSuggestion {
                    id: row.get(0)?,
                    document_id: row.get(1)?,
                    section_id: row.get(2)?,
                    review_id: row.get(3)?,
                    review_type: row.get(4)?,
                    original_text: row.get(5)?,
                    original_text_hash: row.get(6)?,
                    proposed_text: row.get(7)?,
                    rationale: row.get(8)?,
                    change_category: row.get(9)?,
                    substantive_warning: row.get::<_, i64>(10)? != 0,
                    model_id: row.get(11)?,
                    review_config_json: row.get(12)?,
                    status: row.get(13)?,
                    edited_text: row.get(14)?,
                    created_at: row.get(15)?,
                    decided_at: row.get(16)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn get_suggestion(&self, id: &str) -> Result<Option<EditorialSuggestion>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.query_row(
            "SELECT id, document_id, section_id, review_id, review_type, original_text, original_text_hash, proposed_text, rationale, change_category, substantive_warning, model_id, review_config_json, status, edited_text, created_at, decided_at
             FROM suggestions WHERE id = ?1",
            params![id],
            |row| {
                Ok(EditorialSuggestion {
                    id: row.get(0)?,
                    document_id: row.get(1)?,
                    section_id: row.get(2)?,
                    review_id: row.get(3)?,
                    review_type: row.get(4)?,
                    original_text: row.get(5)?,
                    original_text_hash: row.get(6)?,
                    proposed_text: row.get(7)?,
                    rationale: row.get(8)?,
                    change_category: row.get(9)?,
                    substantive_warning: row.get::<_, i64>(10)? != 0,
                    model_id: row.get(11)?,
                    review_config_json: row.get(12)?,
                    status: row.get(13)?,
                    edited_text: row.get(14)?,
                    created_at: row.get(15)?,
                    decided_at: row.get(16)?,
                })
            },
        )
        .optional()
        .map_err(|e| e.to_string())
    }

    pub fn update_suggestion_status(
        &self,
        id: &str,
        status: &str,
        edited_text: Option<String>,
    ) -> Result<(), String> {
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE suggestions SET status = ?2, edited_text = COALESCE(?3, edited_text), decided_at = ?4 WHERE id = ?1",
            params![id, status, edited_text, now],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn add_editorial_message(&self, msg: &EditorialMessage) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO editorial_messages (id, document_id, section_id, observation_id, role, content, model_id, created_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
            params![
                msg.id,
                msg.document_id,
                msg.section_id,
                msg.observation_id,
                msg.role,
                msg.content,
                msg.model_id,
                msg.created_at
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_editorial_messages(
        &self,
        document_id: &str,
        section_id: Option<&str>,
    ) -> Result<Vec<EditorialMessage>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        if let Some(sid) = section_id {
            let mut stmt = conn
                .prepare(
                    "SELECT id, document_id, section_id, observation_id, role, content, model_id, created_at
                     FROM editorial_messages WHERE document_id = ?1 AND (section_id = ?2 OR section_id IS NULL) ORDER BY created_at ASC",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![document_id, sid], |row| {
                    Ok(EditorialMessage {
                        id: row.get(0)?,
                        document_id: row.get(1)?,
                        section_id: row.get(2)?,
                        observation_id: row.get(3)?,
                        role: row.get(4)?,
                        content: row.get(5)?,
                        model_id: row.get(6)?,
                        created_at: row.get(7)?,
                    })
                })
                .map_err(|e| e.to_string())?;
            for r in rows {
                out.push(r.map_err(|e| e.to_string())?);
            }
        } else {
            let mut stmt = conn
                .prepare(
                    "SELECT id, document_id, section_id, observation_id, role, content, model_id, created_at
                     FROM editorial_messages WHERE document_id = ?1 ORDER BY created_at ASC",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![document_id], |row| {
                    Ok(EditorialMessage {
                        id: row.get(0)?,
                        document_id: row.get(1)?,
                        section_id: row.get(2)?,
                        observation_id: row.get(3)?,
                        role: row.get(4)?,
                        content: row.get(5)?,
                        model_id: row.get(6)?,
                        created_at: row.get(7)?,
                    })
                })
                .map_err(|e| e.to_string())?;
            for r in rows {
                out.push(r.map_err(|e| e.to_string())?);
            }
        }
        Ok(out)
    }

    pub fn create_version_snapshot(
        &self,
        document_id: &str,
        label: &str,
        trigger_type: &str,
        content_markdown: &str,
    ) -> Result<VersionSnapshot, String> {
        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO version_snapshots (id, document_id, label, trigger_type, content_markdown, created_at)
             VALUES (?1,?2,?3,?4,?5,?6)",
            params![id, document_id, label, trigger_type, content_markdown, now],
        )
        .map_err(|e| e.to_string())?;
        Ok(VersionSnapshot {
            id,
            document_id: document_id.to_string(),
            label: label.to_string(),
            trigger_type: trigger_type.to_string(),
            content_markdown: content_markdown.to_string(),
            created_at: now,
        })
    }

    pub fn list_version_snapshots(&self, document_id: &str) -> Result<Vec<VersionSnapshot>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, document_id, label, trigger_type, content_markdown, created_at
                 FROM version_snapshots WHERE document_id = ?1 ORDER BY created_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![document_id], |row| {
                Ok(VersionSnapshot {
                    id: row.get(0)?,
                    document_id: row.get(1)?,
                    label: row.get(2)?,
                    trigger_type: row.get(3)?,
                    content_markdown: row.get(4)?,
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

    pub fn list_style_guides(&self, document_id: Option<&str>) -> Result<Vec<StyleGuide>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, document_id, name, preferred_terminology, acronym_definitions, capitalisation_rules,
                        spelling_conventions, expressions_to_avoid, organisational_conventions, formatting_preferences,
                        authorial_style_preferences, updated_at
                 FROM style_guides WHERE document_id IS NULL OR document_id = ?1 ORDER BY document_id NULLS FIRST, name ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![document_id], |row| {
                Ok(StyleGuide {
                    id: row.get(0)?,
                    document_id: row.get(1)?,
                    name: row.get(2)?,
                    preferred_terminology: row.get(3)?,
                    acronym_definitions: row.get(4)?,
                    capitalisation_rules: row.get(5)?,
                    spelling_conventions: row.get(6)?,
                    expressions_to_avoid: row.get(7)?,
                    organisational_conventions: row.get(8)?,
                    formatting_preferences: row.get(9)?,
                    authorial_style_preferences: row.get(10)?,
                    updated_at: row.get(11)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn save_style_guide(&self, guide: &StyleGuide) -> Result<StyleGuide, String> {
        let now = Utc::now().to_rfc3339();
        let id = if guide.id.is_empty() {
            Uuid::new_v4().to_string()
        } else {
            guide.id.clone()
        };
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO style_guides (id, document_id, name, preferred_terminology, acronym_definitions, capitalisation_rules,
                                       spelling_conventions, expressions_to_avoid, organisational_conventions, formatting_preferences,
                                       authorial_style_preferences, updated_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12)
             ON CONFLICT(id) DO UPDATE SET
                name=excluded.name,
                preferred_terminology=excluded.preferred_terminology,
                acronym_definitions=excluded.acronym_definitions,
                capitalisation_rules=excluded.capitalisation_rules,
                spelling_conventions=excluded.spelling_conventions,
                expressions_to_avoid=excluded.expressions_to_avoid,
                organisational_conventions=excluded.organisational_conventions,
                formatting_preferences=excluded.formatting_preferences,
                authorial_style_preferences=excluded.authorial_style_preferences,
                updated_at=excluded.updated_at",
            params![
                id,
                guide.document_id,
                guide.name,
                guide.preferred_terminology,
                guide.acronym_definitions,
                guide.capitalisation_rules,
                guide.spelling_conventions,
                guide.expressions_to_avoid,
                guide.organisational_conventions,
                guide.formatting_preferences,
                guide.authorial_style_preferences,
                now
            ],
        )
        .map_err(|e| e.to_string())?;

        let mut saved = guide.clone();
        saved.id = id;
        saved.updated_at = now;
        Ok(saved)
    }

    pub fn list_voice_samples(&self) -> Result<Vec<VoiceSample>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare("SELECT id, title, sample_text, enabled, created_at FROM voice_samples ORDER BY created_at DESC")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok(VoiceSample {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    sample_text: row.get(2)?,
                    enabled: row.get::<_, i64>(3)? != 0,
                    created_at: row.get(4)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn save_voice_sample(&self, title: &str, sample_text: &str, enabled: bool) -> Result<VoiceSample, String> {
        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO voice_samples (id, title, sample_text, enabled, created_at) VALUES (?1,?2,?3,?4,?5)",
            params![id, title, sample_text, if enabled { 1 } else { 0 }, now],
        )
        .map_err(|e| e.to_string())?;
        Ok(VoiceSample {
            id,
            title: title.to_string(),
            sample_text: sample_text.to_string(),
            enabled,
            created_at: now,
        })
    }

    pub fn toggle_voice_sample(&self, id: &str, enabled: bool) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE voice_samples SET enabled = ?2 WHERE id = ?1",
            params![id, if enabled { 1 } else { 0 }],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn delete_voice_sample(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM voice_samples WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn get_app_settings(&self, default_backup_dir: &str) -> Result<AppSettings, String> {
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
            if let Ok(mut parsed) = serde_json::from_str::<AppSettings>(&json) {
                if parsed.gemini_model.starts_with("gemini-2.")
                    || parsed.gemini_model.starts_with("gemini-1.")
                {
                    parsed.gemini_model = "gemini-4-hydrogen".to_string();
                }
                return Ok(parsed);
            }
        }
        Ok(AppSettings {
            gemini_model: "gemini-3.5-flash-lite".to_string(),
            temperature: 0.2,
            max_output_tokens: 8192,
            backup_directory: default_backup_dir.to_string(),
            backup_retention_count: 10,
            auto_backup_on_exit: true,
            history_retention_days: 90,
            autosave_interval_ms: 1200,
            llm_provider: "gemini".to_string(),
            embedding_provider: "gemini".to_string(),
            lm_studio_base_url: "http://localhost:1234/v1".to_string(),
            lm_studio_model: "local-model".to_string(),
            lm_studio_embedding_model: "text-embedding-nomic-embed-text-v1.5".to_string(),
            highlight_on_jump: true,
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

    pub fn get_dashboard_summary(&self, document_id: &str) -> Result<DashboardSummary, String> {
        let sections = self.list_sections(document_id)?;
        let observations = self.list_observations(document_id)?;
        let suggestions = self.list_suggestions(document_id)?;

        let mut rows = Vec::new();
        let mut sections_awaiting_review = 0;

        for sec in sections {
            if sec.editorial_status == "not_reviewed" {
                sections_awaiting_review += 1;
            }
            let open_obs = observations
                .iter()
                .filter(|o| o.section_id.as_deref() == Some(&sec.id) && o.status == "open")
                .count() as i64;
            let pending_sug = suggestions
                .iter()
                .filter(|s| s.section_id.as_deref() == Some(&sec.id) && s.status == "pending")
                .count() as i64;
            let accepted_sug = suggestions
                .iter()
                .filter(|s| {
                    s.section_id.as_deref() == Some(&sec.id)
                        && (s.status == "accepted" || s.status == "edited_accepted")
                })
                .count() as i64;
            let rejected_sug = suggestions
                .iter()
                .filter(|s| s.section_id.as_deref() == Some(&sec.id) && s.status == "rejected")
                .count() as i64;
            let unresolved_assert = observations
                .iter()
                .filter(|o| {
                    o.section_id.as_deref() == Some(&sec.id)
                        && o.assertion_category.is_some()
                        && o.assertion_resolution.as_deref().unwrap_or("unresolved") == "unresolved"
                })
                .count() as i64;

            rows.push(SectionDashboardRow {
                section: sec,
                open_observations: open_obs,
                pending_suggestions: pending_sug,
                accepted_suggestions: accepted_sug,
                rejected_suggestions: rejected_sug,
                unresolved_assertions: unresolved_assert,
            });
        }

        let coherence_issues = observations
            .iter()
            .filter(|o| o.review_type == "coherence_review" && o.status == "open")
            .count() as i64;

        let totals = DashboardTotals {
            open_observations: observations.iter().filter(|o| o.status == "open").count() as i64,
            pending_suggestions: suggestions.iter().filter(|s| s.status == "pending").count() as i64,
            accepted_suggestions: suggestions
                .iter()
                .filter(|s| s.status == "accepted" || s.status == "edited_accepted")
                .count() as i64,
            rejected_suggestions: suggestions.iter().filter(|s| s.status == "rejected").count() as i64,
            unresolved_assertions: observations
                .iter()
                .filter(|o| {
                    o.assertion_category.is_some()
                        && o.assertion_resolution.as_deref().unwrap_or("unresolved") == "unresolved"
                })
                .count() as i64,
            sections_awaiting_review,
            coherence_issues,
        };

        Ok(DashboardSummary {
            document_id: document_id.to_string(),
            sections: rows,
            totals,
        })
    }

    pub fn search_local(&self, query: &str) -> Result<Vec<SearchResultItem>, String> {
        let q = format!("%{}%", query.trim());
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT d.id, d.title, s.id, s.heading_text, COALESCE(s.content_markdown, d.content_markdown)
                 FROM documents d
                 LEFT JOIN sections s ON s.document_id = d.id
                 WHERE d.title LIKE ?1 OR d.content_markdown LIKE ?1 OR s.heading_text LIKE ?1 OR s.content_markdown LIKE ?1
                 LIMIT 50",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![q], |row| {
                let text: String = row.get(4)?;
                let snippet: String = text.chars().take(160).collect();
                Ok(SearchResultItem {
                    document_id: row.get(0)?,
                    document_title: row.get(1)?,
                    section_id: row.get(2)?,
                    heading_text: row.get(3)?,
                    snippet,
                    score: 1.0,
                    bm25_score: None,
                    semantic_score: None,
                    method: "like".to_string(),
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn list_all_sections_with_doc_title(&self) -> Result<Vec<SectionWithDocTitle>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT s.id, s.document_id, d.title, s.heading_text, s.content_markdown, s.content_hash
                 FROM sections s
                 JOIN documents d ON d.id = s.document_id
                 ORDER BY d.updated_at DESC, s.order_index ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok(SectionWithDocTitle {
                    section_id: row.get(0)?,
                    document_id: row.get(1)?,
                    document_title: row.get(2)?,
                    heading_text: row.get(3)?,
                    content_markdown: row.get(4)?,
                    content_hash: row.get(5)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn list_section_embeddings(&self) -> Result<Vec<SectionEmbeddingRecord>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT section_id, document_id, content_hash, model_id, embedding_json FROM section_embeddings",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                let json_str: String = row.get(4)?;
                let embedding: Vec<f32> = serde_json::from_str(&json_str).unwrap_or_default();
                Ok(SectionEmbeddingRecord {
                    section_id: row.get(0)?,
                    document_id: row.get(1)?,
                    content_hash: row.get(2)?,
                    model_id: row.get(3)?,
                    embedding,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn save_image_descriptor(
        &self,
        document_id: &str,
        section_id: Option<String>,
        image_label: &str,
        image_hash: &str,
        hidden_descriptor: &str,
        model_id: Option<String>,
    ) -> Result<ImageDescriptorRecord, String> {
        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO image_descriptors (id, document_id, section_id, image_label, image_hash, hidden_descriptor, model_id, created_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
            params![
                id,
                document_id,
                section_id,
                image_label,
                image_hash,
                hidden_descriptor,
                model_id,
                now
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(ImageDescriptorRecord {
            id,
            document_id: document_id.to_string(),
            section_id,
            image_label: image_label.to_string(),
            image_hash: image_hash.to_string(),
            hidden_descriptor: hidden_descriptor.to_string(),
            model_id,
            created_at: now,
        })
    }

    pub fn list_image_descriptors(&self, document_id: Option<&str>) -> Result<Vec<ImageDescriptorRecord>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        if let Some(doc_id) = document_id {
            let mut stmt = conn
                .prepare(
                    "SELECT id, document_id, section_id, image_label, image_hash, hidden_descriptor, model_id, created_at
                     FROM image_descriptors WHERE document_id = ?1 ORDER BY created_at DESC",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![doc_id], |row| {
                    Ok(ImageDescriptorRecord {
                        id: row.get(0)?,
                        document_id: row.get(1)?,
                        section_id: row.get(2)?,
                        image_label: row.get(3)?,
                        image_hash: row.get(4)?,
                        hidden_descriptor: row.get(5)?,
                        model_id: row.get(6)?,
                        created_at: row.get(7)?,
                    })
                })
                .map_err(|e| e.to_string())?;
            for r in rows {
                out.push(r.map_err(|e| e.to_string())?);
            }
        } else {
            let mut stmt = conn
                .prepare(
                    "SELECT id, document_id, section_id, image_label, image_hash, hidden_descriptor, model_id, created_at
                     FROM image_descriptors ORDER BY created_at DESC",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map([], |row| {
                    Ok(ImageDescriptorRecord {
                        id: row.get(0)?,
                        document_id: row.get(1)?,
                        section_id: row.get(2)?,
                        image_label: row.get(3)?,
                        image_hash: row.get(4)?,
                        hidden_descriptor: row.get(5)?,
                        model_id: row.get(6)?,
                        created_at: row.get(7)?,
                    })
                })
                .map_err(|e| e.to_string())?;
            for r in rows {
                out.push(r.map_err(|e| e.to_string())?);
            }
        }
        Ok(out)
    }

    pub fn delete_image_descriptor(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM image_descriptors WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn update_image_descriptor(
        &self,
        id: &str,
        image_label: &str,
        hidden_descriptor: &str,
    ) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE image_descriptors SET image_label = ?2, hidden_descriptor = ?3 WHERE id = ?1",
            params![id, image_label, hidden_descriptor],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn save_alignment_reference(
        &self,
        document_id: &str,
        reference_document_id: Option<String>,
        title: &str,
        alignment_notes: &str,
        excerpt_markdown: &str,
        enabled: bool,
    ) -> Result<AlignmentReference, String> {
        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO alignment_references (id, document_id, reference_document_id, title, alignment_notes, excerpt_markdown, enabled, created_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
            params![
                id,
                document_id,
                reference_document_id,
                title,
                alignment_notes,
                excerpt_markdown,
                if enabled { 1 } else { 0 },
                now
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(AlignmentReference {
            id,
            document_id: document_id.to_string(),
            reference_document_id,
            title: title.to_string(),
            alignment_notes: alignment_notes.to_string(),
            excerpt_markdown: excerpt_markdown.to_string(),
            enabled,
            created_at: now,
        })
    }

    pub fn list_alignment_references(
        &self,
        document_id: &str,
    ) -> Result<Vec<AlignmentReference>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT a.id, a.document_id, a.reference_document_id, a.title, a.alignment_notes,
                        COALESCE(d.content_markdown, a.excerpt_markdown), a.enabled, a.created_at
                 FROM alignment_references a
                 LEFT JOIN documents d ON d.id = a.reference_document_id
                 WHERE a.document_id = ?1
                 ORDER BY a.created_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![document_id], |row| {
                Ok(AlignmentReference {
                    id: row.get(0)?,
                    document_id: row.get(1)?,
                    reference_document_id: row.get(2)?,
                    title: row.get(3)?,
                    alignment_notes: row.get(4)?,
                    excerpt_markdown: row.get(5)?,
                    enabled: row.get::<_, i64>(6)? != 0,
                    created_at: row.get(7)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn toggle_alignment_reference(&self, id: &str, enabled: bool) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE alignment_references SET enabled = ?2 WHERE id = ?1",
            params![id, if enabled { 1 } else { 0 }],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn delete_alignment_reference(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM alignment_references WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn add_rejection_memory(
        &self,
        document_id: Option<String>,
        original_text: &str,
        proposed_text: &str,
        reason: &str,
    ) -> Result<RejectionMemory, String> {
        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO rejection_memories (id, document_id, original_text, proposed_text, reason, created_at)
             VALUES (?1,?2,?3,?4,?5,?6)",
            params![id, document_id, original_text, proposed_text, reason, now],
        )
        .map_err(|e| e.to_string())?;
        Ok(RejectionMemory {
            id,
            document_id,
            original_text: original_text.to_string(),
            proposed_text: proposed_text.to_string(),
            reason: reason.to_string(),
            created_at: now,
        })
    }

    pub fn list_rejection_memories(
        &self,
        document_id: &str,
    ) -> Result<Vec<RejectionMemory>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, document_id, original_text, proposed_text, reason, created_at
                 FROM rejection_memories
                 WHERE document_id IS NULL OR document_id = ?1
                 ORDER BY created_at DESC LIMIT 30",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![document_id], |row| {
                Ok(RejectionMemory {
                    id: row.get(0)?,
                    document_id: row.get(1)?,
                    original_text: row.get(2)?,
                    proposed_text: row.get(3)?,
                    reason: row.get(4)?,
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

    pub fn create_section_link(
        &self,
        workspace_id: Option<String>,
        source_section_id: &str,
        target_section_id: &str,
        link_note: &str,
    ) -> Result<SectionLinkRecord, String> {
        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;

        let src_hash: String = conn
            .query_row(
                "SELECT content_hash FROM sections WHERE id = ?1",
                params![source_section_id],
                |row| row.get(0),
            )
            .unwrap_or_default();
        let tgt_hash: String = conn
            .query_row(
                "SELECT content_hash FROM sections WHERE id = ?1",
                params![target_section_id],
                |row| row.get(0),
            )
            .unwrap_or_default();

        conn.execute(
            "INSERT INTO section_links (id, workspace_id, source_section_id, target_section_id, link_note, source_hash_at_link, target_hash_at_link, needs_review, flagged_reason, created_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,0,'',?8)",
            params![
                id,
                workspace_id,
                source_section_id,
                target_section_id,
                link_note,
                src_hash,
                tgt_hash,
                now
            ],
        )
        .map_err(|e| e.to_string())?;
        drop(conn);
        self.list_section_links(workspace_id.as_deref())?
            .into_iter()
            .find(|l| l.id == id)
            .ok_or_else(|| "Section link not found after creation".to_string())
    }

    pub fn list_section_links(
        &self,
        workspace_id: Option<&str>,
    ) -> Result<Vec<SectionLinkRecord>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let sql = if workspace_id.is_some() {
            "SELECT l.id, l.workspace_id, l.source_section_id, s1.document_id, d1.title, s1.heading_text,
                    l.target_section_id, s2.document_id, d2.title, s2.heading_text,
                    l.link_note, l.needs_review, l.flagged_reason, l.created_at
             FROM section_links l
             JOIN sections s1 ON s1.id = l.source_section_id
             JOIN documents d1 ON d1.id = s1.document_id
             JOIN sections s2 ON s2.id = l.target_section_id
             JOIN documents d2 ON d2.id = s2.document_id
             WHERE l.workspace_id = ?1 OR l.workspace_id IS NULL
             ORDER BY l.needs_review DESC, l.created_at DESC"
        } else {
            "SELECT l.id, l.workspace_id, l.source_section_id, s1.document_id, d1.title, s1.heading_text,
                    l.target_section_id, s2.document_id, d2.title, s2.heading_text,
                    l.link_note, l.needs_review, l.flagged_reason, l.created_at
             FROM section_links l
             JOIN sections s1 ON s1.id = l.source_section_id
             JOIN documents d1 ON d1.id = s1.document_id
             JOIN sections s2 ON s2.id = l.target_section_id
             JOIN documents d2 ON d2.id = s2.document_id
             ORDER BY l.needs_review DESC, l.created_at DESC"
        };
        let mut stmt = conn.prepare(sql).map_err(|e| e.to_string())?;
        let map_row = |row: &rusqlite::Row| -> rusqlite::Result<SectionLinkRecord> {
            Ok(SectionLinkRecord {
                id: row.get(0)?,
                workspace_id: row.get(1)?,
                source_section_id: row.get(2)?,
                source_document_id: row.get(3)?,
                source_document_title: row.get(4)?,
                source_heading_text: row.get(5)?,
                target_section_id: row.get(6)?,
                target_document_id: row.get(7)?,
                target_document_title: row.get(8)?,
                target_heading_text: row.get(9)?,
                link_note: row.get(10)?,
                needs_review: row.get::<_, i64>(11)? != 0,
                flagged_reason: row.get(12)?,
                created_at: row.get(13)?,
            })
        };
        let mut out = Vec::new();
        if let Some(ws) = workspace_id {
            let rows = stmt.query_map(params![ws], map_row).map_err(|e| e.to_string())?;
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

    pub fn clear_section_link_flag(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE section_links SET needs_review = 0, flagged_reason = '' WHERE id = ?1",
            params![id],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn delete_section_link(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM section_links WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn upsert_section_embedding(&self, rec: &SectionEmbeddingRecord) -> Result<(), String> {
        let now = Utc::now().to_rfc3339();
        let json = serde_json::to_string(&rec.embedding).map_err(|e| e.to_string())?;
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO section_embeddings (section_id, document_id, content_hash, model_id, embedding_json, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(section_id) DO UPDATE SET
                content_hash = excluded.content_hash,
                model_id = excluded.model_id,
                embedding_json = excluded.embedding_json,
                updated_at = excluded.updated_at",
            params![
                rec.section_id,
                rec.document_id,
                rec.content_hash,
                rec.model_id,
                json,
                now
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_dirty_recovery_documents(&self) -> Result<Vec<DocumentRecord>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, workspace_id, title, content_markdown, file_path, created_at, updated_at, word_count, autosave_dirty
                 FROM documents WHERE autosave_dirty = 1 ORDER BY updated_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok(DocumentRecord {
                    id: row.get(0)?,
                    workspace_id: row.get(1)?,
                    title: row.get(2)?,
                    content_markdown: row.get(3)?,
                    file_path: row.get(4)?,
                    created_at: row.get(5)?,
                    updated_at: row.get(6)?,
                    word_count: row.get(7)?,
                    autosave_dirty: row.get::<_, i64>(8)? != 0,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut docs = Vec::new();
        for r in rows {
            docs.push(r.map_err(|e| e.to_string())?);
        }
        Ok(docs)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn document_and_editorial_context_are_stored_separately() {
        let db = Database::open_in_memory().unwrap();
        let doc = db.create_document("Policy Draft", "# Intro\n\nBody text.", None, None).unwrap();
        let mut ctx = db.get_editorial_context(&doc.id).unwrap();
        ctx.intended_objective = "Obtain board approval".to_string();
        ctx.free_text = "Confidential internal note".to_string();
        db.save_editorial_context(&ctx).unwrap();

        let fetched_doc = db.get_document(&doc.id).unwrap().unwrap();
        assert!(!fetched_doc.content_markdown.contains("Obtain board approval"));
        assert!(!fetched_doc.content_markdown.contains("Confidential internal note"));
        let fetched_ctx = db.get_editorial_context(&doc.id).unwrap();
        assert_eq!(fetched_ctx.intended_objective, "Obtain board approval");
    }

    #[test]
    fn section_identity_and_status_survive_heading_rename() {
        let db = Database::open_in_memory().unwrap();
        let doc = db.create_document("Report", "# Old Heading\n\nParagraph", None, None).unwrap();
        let sec_id = "stable-sec-uuid-1".to_string();
        db.save_document(
            &doc.id,
            "Report",
            "# Old Heading\n\nParagraph",
            &[SectionUpsert {
                id: sec_id.clone(),
                parent_id: None,
                heading_level: 1,
                heading_text: "Old Heading".to_string(),
                order_index: 0,
                content_markdown: "Paragraph".to_string(),
            }],
            None,
            false,
        )
        .unwrap();

        // Simulate review status change
        {
            let conn = db.conn.lock().unwrap();
            conn.execute(
                "UPDATE sections SET editorial_status = 'observations_outstanding' WHERE id = ?1",
                params![sec_id],
            )
            .unwrap();
        }

        // Rename heading while keeping stable section id
        db.save_document(
            &doc.id,
            "Report",
            "# Renamed Heading\n\nParagraph",
            &[SectionUpsert {
                id: sec_id.clone(),
                parent_id: None,
                heading_level: 1,
                heading_text: "Renamed Heading".to_string(),
                order_index: 0,
                content_markdown: "Paragraph".to_string(),
            }],
            None,
            false,
        )
        .unwrap();

        let sections = db.list_sections(&doc.id).unwrap();
        assert_eq!(sections.len(), 1);
        assert_eq!(sections[0].id, sec_id);
        assert_eq!(sections[0].heading_text, "Renamed Heading");
        assert_eq!(sections[0].editorial_status, "observations_outstanding");
    }

    #[test]
    fn crash_recovery_detects_dirty_documents_and_snapshots() {
        let db = Database::open_in_memory().unwrap();
        let doc = db.create_document("Unsaved", "Initial", None, None).unwrap();
        db.save_document(&doc.id, "Unsaved", "Modified before crash", &[], None, true)
            .unwrap();
        db.create_version_snapshot(&doc.id, "Crash Recovery", "recovery", "Modified before crash")
            .unwrap();

        let dirty = db.list_dirty_recovery_documents().unwrap();
        assert_eq!(dirty.len(), 1);
        assert_eq!(dirty[0].content_markdown, "Modified before crash");

        let snaps = db.list_version_snapshots(&doc.id).unwrap();
        assert_eq!(snaps.len(), 1);
        assert_eq!(snaps[0].trigger_type, "recovery");
    }

    #[test]
    fn modifying_linked_section_flags_review_on_link() {
        let db = Database::open_in_memory().unwrap();
        let ws = db.create_workspace("Grid Project", "").unwrap();
        let d1 = db.create_document("Doc A", "# Budget\n\n£14.5M cap.", None, Some(ws.id.clone())).unwrap();
        let d2 = db.create_document("Doc B", "# Summary\n\nAligned with £14.5M.", None, Some(ws.id.clone())).unwrap();

        db.save_document(
            &d1.id,
            "Doc A",
            "# Budget\n\n£14.5M cap.",
            &[SectionUpsert {
                id: "sec-a".into(),
                parent_id: None,
                heading_level: 1,
                heading_text: "Budget".into(),
                order_index: 0,
                content_markdown: "£14.5M cap.".into(),
            }],
            None,
            false,
        )
        .unwrap();

        db.save_document(
            &d2.id,
            "Doc B",
            "# Summary\n\nAligned with £14.5M.",
            &[SectionUpsert {
                id: "sec-b".into(),
                parent_id: None,
                heading_level: 1,
                heading_text: "Summary".into(),
                order_index: 0,
                content_markdown: "Aligned with £14.5M.".into(),
            }],
            None,
            false,
        )
        .unwrap();

        let link = db
            .create_section_link(Some(ws.id.clone()), "sec-a", "sec-b", "Budget consistency")
            .unwrap();
        assert!(!link.needs_review);

        // Modify sec-a in Doc A
        db.save_document(
            &d1.id,
            "Doc A",
            "# Budget\n\n£16.0M revised cap.",
            &[SectionUpsert {
                id: "sec-a".into(),
                parent_id: None,
                heading_level: 1,
                heading_text: "Budget".into(),
                order_index: 0,
                content_markdown: "£16.0M revised cap.".into(),
            }],
            None,
            false,
        )
        .unwrap();

        let links = db.list_section_links(Some(&ws.id)).unwrap();
        assert_eq!(links.len(), 1);
        assert!(links[0].needs_review);
        assert!(links[0].flagged_reason.contains("Budget"));
    }
}
