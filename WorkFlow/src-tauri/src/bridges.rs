use rusqlite::{params, Connection, OpenFlags};
use std::path::Path;

use crate::models::{
    DecisionRecordExcerpt, DecisionRoomContextBundle, DecisionRoomSummary, EditorDocumentExcerpt,
    EditorWorkspaceContextBundle, EditorWorkspaceSummary,
};

// --- Responsible.ai Editor SQLite Bridge (Read-Only) ---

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
                audience: row.get(5)?,
                alignment_notes: row.get(6)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut documents = Vec::new();
    for r in rows {
        documents.push(r.map_err(|e| e.to_string())?);
    }

    Ok(EditorWorkspaceContextBundle {
        workspace_id: workspace_id.to_string(),
        workspace_name,
        documents,
    })
}

// --- Responsible.ai DecisionRoom SQLite Bridge (Read-Only) ---

pub fn list_decision_rooms(dr_db_path: &Path) -> Result<Vec<DecisionRoomSummary>, String> {
    if !dr_db_path.exists() {
        return Ok(Vec::new());
    }
    let conn = Connection::open_with_flags(dr_db_path, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|e| format!("Failed to open DecisionRoom SQLite DB: {}", e))?;

    let has_rooms: bool = conn
        .query_row(
            "SELECT COUNT(*) > 0 FROM sqlite_master WHERE type='table' AND name='governance_rooms'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(false);

    if !has_rooms {
        return Ok(Vec::new());
    }

    let mut stmt = conn
        .prepare(
            "SELECT r.id, r.name, r.description, COUNT(d.id)
             FROM governance_rooms r
             LEFT JOIN decisions d ON d.room_id = r.id
             GROUP BY r.id, r.name, r.description
             ORDER BY r.created_at ASC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(DecisionRoomSummary {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                decision_count: row.get(3)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    for r in rows {
        out.push(r.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

pub fn load_decision_room_context(
    dr_db_path: &Path,
    room_id: &str,
) -> Result<DecisionRoomContextBundle, String> {
    if !dr_db_path.exists() {
        return Err(format!(
            "DecisionRoom SQLite database not found at {}",
            dr_db_path.display()
        ));
    }
    let conn = Connection::open_with_flags(dr_db_path, OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(|e| format!("Failed to open DecisionRoom SQLite DB: {}", e))?;

    let room_name: String = conn
        .query_row(
            "SELECT name FROM governance_rooms WHERE id = ?1",
            params![room_id],
            |r| r.get(0),
        )
        .unwrap_or_else(|_| "DecisionRoom".to_string());

    let mut stmt = conn
        .prepare(
            "SELECT d.id, d.title, d.template_type, d.status, d.owner, d.approver,
                    d.decision_date, d.summary, d.context_markdown, d.dissent_markdown,
                    d.final_decision_markdown,
                    (SELECT COUNT(*) FROM decision_challenges c
                     WHERE c.decision_id = d.id AND c.status IN ('open', 'saved'))
             FROM decisions d
             WHERE d.room_id = ?1
             ORDER BY d.updated_at DESC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map(params![room_id], |row| {
            Ok(DecisionRecordExcerpt {
                id: row.get(0)?,
                title: row.get(1)?,
                template_type: row.get(2)?,
                status: row.get(3)?,
                owner: row.get(4)?,
                approver: row.get(5)?,
                decision_date: row.get(6)?,
                summary: row.get(7)?,
                context_markdown: row.get(8)?,
                dissent_markdown: row.get(9)?,
                final_decision_markdown: row.get(10)?,
                open_challenges_count: row.get(11)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut decisions = Vec::new();
    for r in rows {
        decisions.push(r.map_err(|e| e.to_string())?);
    }

    Ok(DecisionRoomContextBundle {
        room_id: room_id.to_string(),
        room_name,
        decisions,
    })
}
