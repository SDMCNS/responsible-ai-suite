use chrono::Utc;
use rusqlite::{backup::Backup, Connection};
use std::path::Path;
use std::time::Duration;

use crate::db::Database;
use crate::models::BackupInfo;

/// Uses SQLite's online backup API rather than copying an active database file.
pub fn create_online_backup(db: &Database, backup_dir: &Path, retention_count: usize) -> Result<BackupInfo, String> {
    if db.db_path.to_str() == Some(":memory:") {
        return Err("Cannot create file backup for in-memory database".to_string());
    }
    std::fs::create_dir_all(backup_dir).map_err(|e| e.to_string())?;

    let timestamp = Utc::now().format("%Y%m%d_%H%M%S").to_string();
    let file_name = format!("editorial_backup_{}.sqlite", timestamp);
    let dest_path = backup_dir.join(&file_name);

    {
        let src_conn = db.conn.lock().map_err(|e| e.to_string())?;
        let mut dst_conn = Connection::open(&dest_path).map_err(|e| e.to_string())?;
        let backup = Backup::new(&src_conn, &mut dst_conn).map_err(|e| e.to_string())?;
        backup
            .run_to_completion(100, Duration::from_millis(10), None)
            .map_err(|e| e.to_string())?;
    }

    let integrity_ok = verify_sqlite_integrity(&dest_path)?;
    let size_bytes = std::fs::metadata(&dest_path)
        .map(|m| m.len())
        .unwrap_or(0);

    // Prune older backups beyond retention_count
    if retention_count > 0 {
        let mut entries: Vec<_> = std::fs::read_dir(backup_dir)
            .map_err(|e| e.to_string())?
            .filter_map(|e| e.ok())
            .filter(|e| {
                e.file_name()
                    .to_string_lossy()
                    .starts_with("editorial_backup_")
                    && e.file_name().to_string_lossy().ends_with(".sqlite")
            })
            .collect();
        entries.sort_by_key(|e| e.file_name());
        if entries.len() > retention_count {
            let to_remove = entries.len() - retention_count;
            for old in entries.into_iter().take(to_remove) {
                let _ = std::fs::remove_file(old.path());
            }
        }
    }

    Ok(BackupInfo {
        file_name,
        file_path: dest_path.to_string_lossy().to_string(),
        size_bytes,
        created_at: Utc::now().to_rfc3339(),
        integrity_ok,
    })
}

pub fn verify_sqlite_integrity(path: &Path) -> Result<bool, String> {
    let conn = Connection::open(path).map_err(|e| e.to_string())?;
    let res: String = conn
        .query_row("PRAGMA integrity_check;", [], |row| row.get(0))
        .map_err(|e| e.to_string())?;
    Ok(res.eq_ignore_ascii_case("ok"))
}

pub fn list_backups(backup_dir: &Path) -> Result<Vec<BackupInfo>, String> {
    if !backup_dir.exists() {
        return Ok(Vec::new());
    }
    let mut list = Vec::new();
    for entry in std::fs::read_dir(backup_dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with("editorial_backup_") && name.ends_with(".sqlite") {
            let path = entry.path();
            let meta = entry.metadata().map_err(|e| e.to_string())?;
            let integrity_ok = verify_sqlite_integrity(&path).unwrap_or(false);
            let created_at = meta
                .modified()
                .ok()
                .map(|t| chrono::DateTime::<Utc>::from(t).to_rfc3339())
                .unwrap_or_default();
            list.push(BackupInfo {
                file_name: name,
                file_path: path.to_string_lossy().to_string(),
                size_bytes: meta.len(),
                created_at,
                integrity_ok,
            });
        }
    }
    list.sort_by(|a, b| b.file_name.cmp(&a.file_name));
    Ok(list)
}

pub fn restore_online_backup(db: &Database, backup_file: &Path) -> Result<(), String> {
    if !backup_file.exists() {
        return Err("Backup file does not exist.".to_string());
    }
    if !verify_sqlite_integrity(backup_file)? {
        return Err("Backup failed SQLite integrity verification and cannot be restored.".to_string());
    }
    let src_conn = Connection::open(backup_file).map_err(|e| e.to_string())?;
    let mut dst_conn = db.conn.lock().map_err(|e| e.to_string())?;
    let backup = Backup::new(&src_conn, &mut dst_conn).map_err(|e| e.to_string())?;
    backup
        .run_to_completion(100, Duration::from_millis(10), None)
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn online_backup_and_restore_roundtrip() {
        let tmp = std::env::temp_dir().join(format!("editorial_test_{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&tmp).unwrap();
        let db_path = tmp.join("main.sqlite");
        let backup_dir = tmp.join("backups");

        let db = Database::open(&db_path).unwrap();
        let doc = db.create_document("Before Backup", "Important content", None, None).unwrap();

        let info = create_online_backup(&db, &backup_dir, 5).unwrap();
        assert!(info.integrity_ok);
        assert!(Path::new(&info.file_path).exists());

        // Delete doc from live db, then restore from backup
        db.delete_document(&doc.id).unwrap();
        assert!(db.list_documents().unwrap().is_empty());

        restore_online_backup(&db, Path::new(&info.file_path)).unwrap();
        let restored_docs = db.list_documents().unwrap();
        assert_eq!(restored_docs.len(), 1);
        assert_eq!(restored_docs[0].title, "Before Backup");

        let _ = std::fs::remove_dir_all(&tmp);
    }
}
