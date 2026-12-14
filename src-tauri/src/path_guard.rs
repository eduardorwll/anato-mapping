use std::fs;
use std::path::{Component, Path, PathBuf};

fn is_windows_reserved_name(segment: &str) -> bool {
    let stem = segment.split('.').next().unwrap_or(segment);
    let upper = stem.to_ascii_uppercase();
    matches!(
        upper.as_str(),
        "CON"
            | "PRN"
            | "AUX"
            | "NUL"
            | "COM1"
            | "COM2"
            | "COM3"
            | "COM4"
            | "COM5"
            | "COM6"
            | "COM7"
            | "COM8"
            | "COM9"
            | "LPT1"
            | "LPT2"
            | "LPT3"
            | "LPT4"
            | "LPT5"
            | "LPT6"
            | "LPT7"
            | "LPT8"
            | "LPT9"
    )
}

/// Validates that `rel` is a safe relative path confined within `root`
/// (rejects `..`, absolute paths, null bytes, Windows reserved names, and symlink escapes).
pub fn safe_workspace_relpath(root: &Path, rel: &str) -> Result<PathBuf, String> {
    if rel.contains('\0') {
        return Err("Caminho contém byte nulo inválido.".to_string());
    }
    let cleaned = rel.replace('\\', "/");
    let trimmed = cleaned.trim();
    if trimmed.is_empty() {
        return Err("Caminho relativo vazio.".to_string());
    }
    if trimmed.starts_with('/') || Path::new(trimmed).is_absolute() {
        return Err(format!("Caminho absoluto não permitido: {rel}"));
    }

    let rel_path = Path::new(trimmed);
    let mut normalized = PathBuf::new();
    for comp in rel_path.components() {
        match comp {
            Component::Normal(part) => {
                let s = part.to_string_lossy();
                if is_windows_reserved_name(&s) {
                    return Err(format!("Nome de arquivo reservado não permitido: {s}"));
                }
                normalized.push(part);
            }
            Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(format!(
                    "Caminho relativo inválido fora do workspace: {rel}"
                ));
            }
        }
    }

    if normalized.as_os_str().is_empty() {
        return Err("Caminho relativo inválido.".to_string());
    }

    let joined = root.join(normalized);

    // Symlink escape defense: canonicalize nearest existing ancestor and verify confinement
    if let Ok(canon_root) = fs::canonicalize(root) {
        let mut cursor = joined.as_path();
        while !cursor.exists() {
            match cursor.parent() {
                Some(p) => cursor = p,
                None => break,
            }
        }
        if cursor.exists() {
            if let Ok(canon_ancestor) = fs::canonicalize(cursor) {
                if !canon_ancestor.starts_with(&canon_root) {
                    return Err(format!(
                        "Escape por symlink fora do workspace bloqueado: {rel}"
                    ));
                }
            }
        }
    }

    Ok(joined)
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn rejects_path_traversal_outside_workspace() {
        let dir = tempdir().unwrap();
        assert!(safe_workspace_relpath(dir.path(), "../etc/passwd").is_err());
        assert!(safe_workspace_relpath(dir.path(), "/etc/passwd").is_err());
        assert!(safe_workspace_relpath(dir.path(), "").is_err());
        assert!(safe_workspace_relpath(dir.path(), "a\0b.png").is_err());
        assert!(safe_workspace_relpath(dir.path(), "sistema/CON.png").is_err());
        assert!(safe_workspace_relpath(dir.path(), "sistema-esqueletico/cabeca").is_ok());
    }
}
