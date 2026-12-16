use rusqlite::{params, Connection, OpenFlags};
use std::path::Path;

use crate::models::{
    EditorDocumentExcerpt, EditorWorkspaceContextBundle, EditorWorkspaceSummary,
};

pub fn list_editor_workspaces(editor_db_path: &Path) -> Result<Vec<EditorWorkspaceSummary>, String> {
    if !editor_db_path.exists() {
        return Ok(Vec::new());
    }
    let conn = Connection::open_with_flags(editor_db_path, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|e| format!("Failed to open Editor SQLite DB: {}", e))?;

    let has_workspaces: bool = conn
        .query_row(
            "SELECT COUNT(*) > 0 FROM sqlite_master WHERE type='table' AND name='workspaces'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(false);

    if !has_workspaces {
        return Ok(Vec::new());
    }

    let mut stmt = conn
        .prepare(
            "SELECT w.id, w.name, w.description, COUNT(d.id)
             FROM workspaces w
             LEFT JOIN documents d ON d.workspace_id = w.id
             GROUP BY w.id, w.name, w.description
             ORDER BY w.created_at ASC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(EditorWorkspaceSummary {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                document_count: row.get(3)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    for r in rows {
        out.push(r.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

pub fn load_editor_workspace_context(
    editor_db_path: &Path,
    workspace_id: &str,
) -> Result<EditorWorkspaceContextBundle, String> {
    if !editor_db_path.exists() {
        return Err(format!(
            "Editor SQLite database not found at {}",
            editor_db_path.display()
        ));
    }
    let conn = Connection::open_with_flags(editor_db_path, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|e| format!("Failed to open Editor SQLite DB: {}", e))?;

    let workspace_name: String = conn
        .query_row(
            "SELECT name FROM workspaces WHERE id = ?1",
            params![workspace_id],
            |r| r.get(0),
        )
        .unwrap_or_else(|_| "Editor Workspace".to_string());

    let mut stmt = conn
        .prepare(
            "SELECT d.id, d.title, d.word_count, d.content_markdown,
                    COALESCE(ec.intended_objective, ''),
                    COALESCE(ec.intended_readers, ''),
                    COALESCE(ec.sensitivities, '')
             FROM documents d
             LEFT JOIN editorial_contexts ec ON ec.document_id = d.id
             WHERE d.workspace_id = ?1
             ORDER BY d.updated_at DESC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map(params![workspace_id], |row| {
            Ok(EditorDocumentExcerpt {
                id: row.get(0)?,
                title: row.get(1)?,
                word_count: row.get(2)?,
                content_markdown: row.get(3)?,
                editorial_objective: row.get(4)?,
                target_audience: row.get(5)?,
                sensitivities: row.get(6)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut documents = Vec::new();
    for r in rows {
        documents.push(r.map_err(|e| e.to_string())?);
    }

    let flagged_links_count: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM section_links WHERE workspace_id = ?1 AND needs_review = 1",
            params![workspace_id],
            |r| r.get(0),
        )
        .unwrap_or(0);

    Ok(EditorWorkspaceContextBundle {
        workspace_id: workspace_id.to_string(),
        workspace_name,
        documents,
        flagged_links_count,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_editor_workspaces_and_documents_readonly() {
        let tmp = std::env::temp_dir().join(format!("dr_editor_bridge_{}.sqlite", uuid::Uuid::new_v4()));
        {
            let conn = Connection::open(&tmp).unwrap();
            conn.execute_batch(
                "CREATE TABLE workspaces (id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, created_at TEXT NOT NULL);
                 CREATE TABLE documents (id TEXT PRIMARY KEY, workspace_id TEXT, title TEXT NOT NULL, content_markdown TEXT NOT NULL, word_count INTEGER NOT NULL, updated_at TEXT NOT NULL);
                 CREATE TABLE editorial_contexts (document_id TEXT PRIMARY KEY, intended_objective TEXT, intended_readers TEXT, sensitivities TEXT);
                 CREATE TABLE section_links (id TEXT PRIMARY KEY, workspace_id TEXT, needs_review INTEGER);
                 INSERT INTO workspaces VALUES ('ws-1', 'Northbridge Suite', 'Energy project', '2026-12-16');
                 INSERT INTO documents VALUES ('d-1', 'ws-1', 'Proposal', '# Summary\n\nBudget £14.5M.', 4, '2026-12-16');
                 INSERT INTO editorial_contexts VALUES ('d-1', 'Get approval', 'Committee', 'Oakridge');
                 INSERT INTO section_links VALUES ('l-1', 'ws-1', 1);",
            )
            .unwrap();
        }

        let ws = list_editor_workspaces(&tmp).unwrap();
        assert_eq!(ws.len(), 1);
        assert_eq!(ws[0].document_count, 1);

        let bundle = load_editor_workspace_context(&tmp, "ws-1").unwrap();
        assert_eq!(bundle.documents.len(), 1);
        assert_eq!(bundle.documents[0].editorial_objective, "Get approval");
        assert_eq!(bundle.flagged_links_count, 1);

        let _ = std::fs::remove_file(&tmp);
    }
}
