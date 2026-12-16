use sha2::{Digest, Sha256};

use crate::models::{AiPermissions, EditingScope};

pub fn hash_text(text: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(text.as_bytes());
    hex::encode(hasher.finalize())
}

#[derive(Debug, PartialEq, Eq)]
pub enum ScopeValidationResult {
    Valid,
    RejectedNoSuggestPermission,
    RejectedEmptyOriginal,
    RejectedOutOfScope,
}

/// Deterministic application-level enforcement of AI editing scope.
/// Never relies solely on prompt instructions.
pub fn validate_suggestion_scope(
    permissions: &AiPermissions,
    scope: &EditingScope,
    original_text: &str,
) -> ScopeValidationResult {
    if !permissions.suggest {
        return ScopeValidationResult::RejectedNoSuggestPermission;
    }

    let trimmed = original_text.trim();
    if trimmed.is_empty() {
        return ScopeValidationResult::RejectedEmptyOriginal;
    }

    if find_verbatim_match_in_scope(&scope.target_text, original_text).is_some() {
        ScopeValidationResult::Valid
    } else {
        ScopeValidationResult::RejectedOutOfScope
    }
}

/// Finds `original_text` inside `scope_text`, tolerating minor whitespace/CRLF differences
/// and returning the exact verbatim slice from `scope_text` so downstream hashing & replacement succeed.
pub fn find_verbatim_match_in_scope(scope_text: &str, original_text: &str) -> Option<String> {
    if scope_text.contains(original_text) {
        return Some(original_text.to_string());
    }
    let trimmed = original_text.trim();
    if !trimmed.is_empty() && scope_text.contains(trimmed) {
        return Some(trimmed.to_string());
    }
    // Normalize CRLF -> LF and collapse runs of spaces/tabs when searching
    let norm_scope = normalize_ws(scope_text);
    let norm_orig = normalize_ws(trimmed);
    if norm_orig.is_empty() {
        return None;
    }
    if norm_scope.contains(&norm_orig) {
        if let Some(m) = map_words_back(scope_text, trimmed, false) {
            return Some(m);
        }
    }
    // Fallback: tolerate AI stripping inline markdown emphasis (**, *, `)
    let stripped_orig = strip_inline_md(trimmed);
    let norm_stripped_orig = normalize_ws(&stripped_orig);
    if !norm_stripped_orig.is_empty() && normalize_ws(&strip_inline_md(scope_text)).contains(&norm_stripped_orig) {
        if let Some(m) = map_words_back(scope_text, &stripped_orig, true) {
            return Some(m);
        }
    }
    None
}

fn map_words_back(scope_text: &str, needle: &str, strip_md: bool) -> Option<String> {
    let orig_words: Vec<&str> = needle.split_whitespace().collect();
    if orig_words.is_empty() {
        return None;
    }
    let norm_needle = normalize_ws(needle);
    let first = orig_words[0];
    let last = orig_words[orig_words.len() - 1];
    let mut search_from = 0;
    while let Some(start_rel) = scope_text[search_from..].find(first) {
        let start = search_from + start_rel;
        let tail = &scope_text[start..];
        let mut end_from = 0;
        while let Some(end_rel) = tail[end_from..].find(last) {
            let end = end_from + end_rel + last.len();
            let candidate = &tail[..end];
            let cand_norm = if strip_md {
                normalize_ws(&strip_inline_md(candidate))
            } else {
                normalize_ws(candidate)
            };
            if cand_norm == norm_needle {
                return Some(candidate.to_string());
            }
            if end > tail.len() / 2 && cand_norm.len() > norm_needle.len() + 40 {
                break;
            }
            end_from = end_from + end_rel + last.len();
        }
        search_from = start + first.len();
    }
    None
}

fn strip_inline_md(s: &str) -> String {
    s.replace("**", "").replace("__", "").replace('`', "")
}

fn normalize_ws(s: &str) -> String {
    s.split_whitespace().collect::<Vec<&str>>().join(" ")
}

/// Checks if the original text still exists unchanged in the current target text
/// and matches the recorded hash.
pub fn is_suggestion_stale(
    current_document_or_section_text: &str,
    original_text: &str,
    original_text_hash: &str,
) -> bool {
    if hash_text(original_text) != original_text_hash {
        return true;
    }
    !current_document_or_section_text.contains(original_text)
}

/// Applies a validated suggestion deterministically to the current text.
/// Returns Err if the original text has changed or is ambiguous.
pub fn apply_suggestion_safely(
    current_text: &str,
    original_text: &str,
    original_text_hash: &str,
    replacement_text: &str,
) -> Result<String, String> {
    if original_text.is_empty() {
        return Err("Original text cannot be empty.".to_string());
    }
    if is_suggestion_stale(current_text, original_text, original_text_hash) {
        return Err(
            "Stale suggestion: the original text in the document has changed since this suggestion was generated. Please regenerate or edit manually."
                .to_string(),
        );
    }

    let updated = current_text.replacen(original_text, replacement_text, 1);
    Ok(updated)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn default_scope(target: &str) -> EditingScope {
        EditingScope {
            scope_type: "section".to_string(),
            section_id: Some("sec-1".to_string()),
            target_text: target.to_string(),
            target_hash: hash_text(target),
            selection_from: None,
            selection_to: None,
        }
    }

    #[test]
    fn rejects_when_suggest_permission_is_false() {
        let perms = AiPermissions {
            read_selection: true,
            read_section: true,
            read_document: true,
            read_context: true,
            review: true,
            suggest: false,
        };
        let scope = default_scope("The policy requires strict oversight.");
        assert_eq!(
            validate_suggestion_scope(&perms, &scope, "strict oversight"),
            ScopeValidationResult::RejectedNoSuggestPermission
        );
    }

    #[test]
    fn rejects_out_of_scope_suggestion() {
        let perms = AiPermissions {
            read_selection: true,
            read_section: true,
            read_document: true,
            read_context: true,
            review: true,
            suggest: true,
        };
        let scope = default_scope("Paragraph in section 3.2 only.");
        assert_eq!(
            validate_suggestion_scope(&perms, &scope, "Text from section 1.1"),
            ScopeValidationResult::RejectedOutOfScope
        );
    }

    #[test]
    fn accepts_in_scope_suggestion() {
        let perms = AiPermissions {
            read_selection: true,
            read_section: true,
            read_document: true,
            read_context: true,
            review: true,
            suggest: true,
        };
        let scope = default_scope("The committee will review the proposal tomorrow.");
        assert_eq!(
            validate_suggestion_scope(&perms, &scope, "review the proposal"),
            ScopeValidationResult::Valid
        );
    }

    #[test]
    fn detects_stale_suggestion_and_prevents_overwrite() {
        let orig = "The committee will review the proposal.";
        let hash = hash_text(orig);
        let modified_doc = "The board has already approved the proposal.";
        assert!(is_suggestion_stale(modified_doc, orig, &hash));
        let res = apply_suggestion_safely(modified_doc, orig, &hash, "New text");
        assert!(res.is_err());
    }

    #[test]
    fn applies_fresh_suggestion_cleanly() {
        let orig = "utilize the new methodology";
        let hash = hash_text(orig);
        let doc = "We should utilize the new methodology in Q3.";
        let res = apply_suggestion_safely(doc, orig, &hash, "use the new method").unwrap();
        assert_eq!(res, "We should use the new method in Q3.");
    }

    #[test]
    fn matches_whitespace_normalized_text_inside_scope() {
        let scope_text = "Residents who oppose  the hub\r\nare ignoring physics.";
        let ai_original = "Residents who oppose the hub are ignoring physics.";
        let matched = find_verbatim_match_in_scope(scope_text, ai_original);
        assert_eq!(matched.as_deref(), Some(scope_text));
    }
}
