pub use crate::path_guard::safe_workspace_relpath;
use crate::workspace::write_json_atomic;
use std::fs;
use std::path::{Path, PathBuf};

pub fn normalize_rel_str(root: &Path, abs_path: &Path) -> Result<String, String> {
    let rel = abs_path
        .strip_prefix(root)
        .map_err(|_| "Caminho fora da raiz do workspace.".to_string())?;
    Ok(rel.to_string_lossy().replace('\\', "/"))
}

pub fn disambiguate_dest(dest: &Path) -> PathBuf {
    if !dest.exists() {
        return dest.to_path_buf();
    }

    let parent = dest.parent().unwrap_or_else(|| Path::new(""));
    let stem = dest.file_stem().and_then(|s| s.to_str()).unwrap_or("item");
    let ext = dest.extension().and_then(|e| e.to_str());

    let mut idx = 2;
    loop {
        let candidate_name = match ext {
            Some(e) if dest.is_file() || !e.is_empty() => format!("{stem}-{idx}.{e}"),
            _ => format!("{stem}-{idx}"),
        };
        let candidate = parent.join(candidate_name);
        if !candidate.exists() {
            return candidate;
        }
        idx += 1;
    }
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<(), String> {
    fs::create_dir_all(dst).map_err(|e| format!("Erro ao criar diretório destino: {e}"))?;
    let entries = fs::read_dir(src).map_err(|e| format!("Erro ao ler diretório origem: {e}"))?;
    for entry_res in entries {
        let entry = entry_res.map_err(|e| format!("Erro ao iterar diretório: {e}"))?;
        let src_child = entry.path();
        let dst_child = dst.join(entry.file_name());
        if src_child.is_dir() {
            copy_dir_recursive(&src_child, &dst_child)?;
        } else {
            fs::copy(&src_child, &dst_child).map_err(|e| format!("Erro ao copiar arquivo: {e}"))?;
            if let Ok(file) = fs::File::open(&dst_child) {
                let _ = file.sync_all();
            }
        }
    }
    Ok(())
}

pub fn move_entry_robust(src: &Path, dst: &Path) -> Result<(), String> {
    if src == dst {
        return Ok(());
    }
    if !src.exists() {
        return Err(format!("Origem não encontrada: {}", src.display()));
    }
    if let Some(parent) = dst.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Erro ao preparar diretório destino: {e}"))?;
    }

    if fs::rename(src, dst).is_ok() {
        return Ok(());
    }

    // Cross-device fallback: copy + sync + remove
    if src.is_dir() {
        copy_dir_recursive(src, dst)?;
        fs::remove_dir_all(src).map_err(|e| {
            let _ = fs::remove_dir_all(dst);
            format!("Erro ao remover diretório origem após cópia: {e}")
        })?;
    } else {
        fs::copy(src, dst).map_err(|e| format!("Erro ao copiar arquivo para destino: {e}"))?;
        if let Ok(file) = fs::File::open(dst) {
            let _ = file.sync_all();
        }
        fs::remove_file(src).map_err(|e| {
            let _ = fs::remove_file(dst);
            format!("Erro ao remover arquivo origem após cópia: {e}")
        })?;
    }
    Ok(())
}

fn patch_manifest_moved_path(
    manifest_json: &str,
    expected_to_rel: &str,
    actual_to_rel: &str,
) -> String {
    if expected_to_rel == actual_to_rel {
        return manifest_json.to_string();
    }
    let Ok(mut val) = serde_json::from_str::<serde_json::Value>(manifest_json) else {
        return manifest_json.to_string();
    };
    let actual_name = Path::new(actual_to_rel)
        .file_name()
        .and_then(|n| n.to_str())
        .map(|s| s.to_string());

    if let Some(views) = val.get_mut("views").and_then(|v| v.as_array_mut()) {
        for view in views {
            let Some(obj) = view.as_object_mut() else {
                continue;
            };
            let matches_exact =
                obj.get("relativePath").and_then(|v| v.as_str()) == Some(expected_to_rel);
            if matches_exact {
                obj.insert(
                    "relativePath".to_string(),
                    serde_json::Value::String(actual_to_rel.to_string()),
                );
                if let Some(name) = &actual_name {
                    obj.insert(
                        "imageFileName".to_string(),
                        serde_json::Value::String(name.clone()),
                    );
                }
            } else if let Some(rel) = obj.get("relativePath").and_then(|v| v.as_str()) {
                let prefix = format!("{}/", expected_to_rel.trim_end_matches('/'));
                if let Some(rest) = rel.strip_prefix(&prefix) {
                    let updated = format!("{}/{}", actual_to_rel.trim_end_matches('/'), rest);
                    obj.insert(
                        "relativePath".to_string(),
                        serde_json::Value::String(updated),
                    );
                }
            }
        }
    }

    serde_json::to_string_pretty(&val)
        .map(|s| format!("{s}\n"))
        .unwrap_or_else(|_| manifest_json.to_string())
}

/// Moves `from_rel` to `to_rel` inside `root` and atomically writes `atlas.json`.
/// Rolls back the filesystem move if writing `atlas.json` fails.
pub fn commit_move_and_manifest(
    root: &Path,
    from_rel: &str,
    to_rel: &str,
    manifest_json: &str,
) -> Result<String, String> {
    commit_move_with_writer(root, from_rel, to_rel, manifest_json, write_json_atomic)
}

fn commit_move_with_writer<F>(
    root: &Path,
    from_rel: &str,
    to_rel: &str,
    manifest_json: &str,
    writer: F,
) -> Result<String, String>
where
    F: Fn(&Path, &str) -> Result<(), String>,
{
    let src = safe_workspace_relpath(root, from_rel)?;
    let requested_dst = safe_workspace_relpath(root, to_rel)?;
    if !src.exists() {
        return Err(format!("Caminho de origem não encontrado: {from_rel}"));
    }

    let final_dst = if src == requested_dst {
        requested_dst.clone()
    } else {
        disambiguate_dest(&requested_dst)
    };
    let final_rel = normalize_rel_str(root, &final_dst)?;

    move_entry_robust(&src, &final_dst)?;

    let patched_manifest = patch_manifest_moved_path(manifest_json, to_rel, &final_rel);
    let manifest_path = root.join("atlas.json");
    if let Err(err) = writer(&manifest_path, &patched_manifest) {
        let _ = move_entry_robust(&final_dst, &src);
        return Err(format!(
            "Falha ao gravar atlas.json (rollback aplicado): {err}"
        ));
    }

    Ok(final_rel)
}

pub fn ensure_dir_and_manifest(
    root: &Path,
    dir_rel: &str,
    manifest_json: &str,
) -> Result<(), String> {
    let dir_path = safe_workspace_relpath(root, dir_rel)?;
    fs::create_dir_all(&dir_path)
        .map_err(|e| format!("Erro ao criar diretório no workspace: {e}"))?;
    write_json_atomic(&root.join("atlas.json"), manifest_json)
}

pub fn remove_rel_path_and_manifest(
    root: &Path,
    target_rel: &str,
    manifest_json: &str,
) -> Result<(), String> {
    let target = safe_workspace_relpath(root, target_rel)?;
    if target.is_dir() {
        fs::remove_dir_all(&target).map_err(|e| format!("Erro ao remover diretório: {e}"))?;
    } else if target.is_file() {
        fs::remove_file(&target).map_err(|e| format!("Erro ao remover arquivo: {e}"))?;
    }
    write_json_atomic(&root.join("atlas.json"), manifest_json)
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn rolls_back_filesystem_move_when_manifest_write_fails() {
        let dir = tempdir().unwrap();
        let src = dir.path().join("_pre-tratamento/foto.png");
        fs::create_dir_all(src.parent().unwrap()).unwrap();
        fs::write(&src, b"pngdata").unwrap();

        let res = commit_move_with_writer(
            dir.path(),
            "_pre-tratamento/foto.png",
            "sistema-esqueletico/cabeca/cranio/foto.png",
            "{}",
            |_, _| Err("simulated disk full".to_string()),
        );

        assert!(res.is_err());
        assert!(src.is_file(), "source file must be restored after rollback");
        assert!(
            !dir.path()
                .join("sistema-esqueletico/cabeca/cranio/foto.png")
                .exists(),
            "destination file must not remain after rollback"
        );
    }

    #[test]
    fn disambiguates_file_collisions_and_patches_manifest() {
        let dir = tempdir().unwrap();
        let existing = dir
            .path()
            .join("sistema-esqueletico/cabeca/cranio/foto.png");
        fs::create_dir_all(existing.parent().unwrap()).unwrap();
        fs::write(&existing, b"old").unwrap();

        let incoming = dir.path().join("_pre-tratamento/foto.png");
        fs::create_dir_all(incoming.parent().unwrap()).unwrap();
        fs::write(&incoming, b"new").unwrap();

        let manifest = r#"{
  "schemaVersion": "2.0.0",
  "views": [
    {
      "id": "view-1",
      "relativePath": "sistema-esqueletico/cabeca/cranio/foto.png",
      "imageFileName": "foto.png"
    }
  ]
}"#;

        let final_rel = commit_move_and_manifest(
            dir.path(),
            "_pre-tratamento/foto.png",
            "sistema-esqueletico/cabeca/cranio/foto.png",
            manifest,
        )
        .expect("commit");

        assert_eq!(final_rel, "sistema-esqueletico/cabeca/cranio/foto-2.png");
        assert!(dir.path().join(&final_rel).is_file());
        assert!(!incoming.exists());
        let saved = fs::read_to_string(dir.path().join("atlas.json")).unwrap();
        assert!(saved.contains("foto-2.png"));
    }
}
