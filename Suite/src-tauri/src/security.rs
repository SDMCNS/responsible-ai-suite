use keyring::Entry;
use std::path::{Path, PathBuf};
use thiserror::Error;

const SERVICE_NAME: &str = "ai.responsible.suite";
const FALLBACK_SERVICES: &[&str] = &[
    "ai.responsible.workflow",
    "ai.responsible.decision-room",
    "ai.responsible.editorial-environment",
];
const GEMINI_KEY_USER: &str = "gemini_api_key";

#[derive(Debug, Error)]
pub enum SecurityError {
    #[error("OS credential store error: {0}")]
    Keyring(#[from] keyring::Error),
}

pub fn set_gemini_api_key(api_key: &str) -> Result<(), SecurityError> {
    let entry = Entry::new(SERVICE_NAME, GEMINI_KEY_USER)?;
    let trimmed = api_key.trim();
    if trimmed.is_empty() {
        match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(SecurityError::Keyring(e)),
        }
    } else {
        entry.set_password(trimmed)?;
        Ok(())
    }
}

pub fn get_gemini_api_key() -> Result<Option<String>, SecurityError> {
    let entry = Entry::new(SERVICE_NAME, GEMINI_KEY_USER)?;
    if let Ok(secret) = entry.get_password() {
        if !secret.trim().is_empty() {
            return Ok(Some(secret));
        }
    }
    if let Some(file_key) = read_key_from_local_files() {
        let _ = entry.set_password(&file_key);
        return Ok(Some(file_key));
    }
    for svc in FALLBACK_SERVICES {
        if let Ok(other_entry) = Entry::new(svc, GEMINI_KEY_USER) {
            if let Ok(secret) = other_entry.get_password() {
                if !secret.trim().is_empty() {
                    return Ok(Some(secret));
                }
            }
        }
    }
    Ok(None)
}

pub fn has_gemini_api_key() -> Result<bool, SecurityError> {
    Ok(get_gemini_api_key()?.is_some())
}

pub fn delete_gemini_api_key() -> Result<(), SecurityError> {
    let entry = Entry::new(SERVICE_NAME, GEMINI_KEY_USER)?;
    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(SecurityError::Keyring(e)),
    }
}

pub fn autoload_key_from_file_if_present() {
    if let Some(file_key) = read_key_from_local_files() {
        let _ = set_gemini_api_key(&file_key);
    }
}

fn read_key_from_local_files() -> Option<String> {
    let mut search_dirs: Vec<PathBuf> = Vec::new();
    if let Ok(cwd) = std::env::current_dir() {
        search_dirs.push(cwd.clone());
        if let Some(parent) = cwd.parent() {
            search_dirs.push(parent.to_path_buf());
            for sibling in ["Editor", "DecisionRoom", "WorkFlow"] {
                search_dirs.push(parent.join(sibling));
            }
            if let Some(grandparent) = parent.parent() {
                for sibling in ["Editor", "DecisionRoom", "WorkFlow"] {
                    search_dirs.push(grandparent.join(sibling));
                }
            }
        }
    }
    for dir in &search_dirs {
        for name in &["api key", ".gemini_api_key", "gemini_api_key.txt"] {
            if let Some(k) = parse_plain_key_file(&dir.join(name)) {
                return Some(k);
            }
        }
        for env_name in &[".env.local", ".env"] {
            if let Some(k) = parse_env_key_file(&dir.join(env_name)) {
                return Some(k);
            }
        }
    }
    None
}

fn parse_plain_key_file(path: &Path) -> Option<String> {
    let content = std::fs::read_to_string(path).ok()?;
    let trimmed = content.trim().trim_matches('"').trim_matches('\'').trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_string())
    }
}

fn parse_env_key_file(path: &Path) -> Option<String> {
    let content = std::fs::read_to_string(path).ok()?;
    for line in content.lines() {
        let line = line.trim();
        if let Some(rest) = line.strip_prefix("GEMINI_API_KEY=") {
            let val = rest.trim().trim_matches('"').trim_matches('\'').trim();
            if !val.is_empty() {
                return Some(val.to_string());
            }
        }
    }
    None
}
