use crate::formats::{extension_of, is_supported_image, mime_type_for_path};
use crate::fs_tx::{disambiguate_dest, normalize_rel_str};
use crate::workspace::natural_cmp;
use serde::Serialize;
use std::cmp::Ordering;
use std::fs;
use std::path::{Path, PathBuf};

pub const STAGING_DIR_NAME: &str = "_pre-tratamento";

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct StagingEntry {
    pub id: String,
    pub name: String,
    pub relative_path: String,
    pub kind: String,
    pub mime_type: Option<String>,
    pub extension: Option<String>,
    pub children: Vec<StagingEntry>,
}

pub fn ensure_staging_dir(workspace_root: &Path) -> Result<PathBuf, String> {
    let dir = workspace_root.join(STAGING_DIR_NAME);
    fs::create_dir_all(&dir)
        .map_err(|e| format!("Erro ao preparar diretório de pré-tratamento: {e}"))?;
    Ok(dir)
}

fn copy_image_to_staging_dest(src_file: &Path, dest_dir: &Path) -> Result<(), String> {
    if !is_supported_image(src_file) {
        return Ok(());
    }
    let Some(file_name) = src_file.file_name() else {
        return Ok(());
    };
    fs::create_dir_all(dest_dir)
        .map_err(|e| format!("Erro ao criar subdiretório em pré-tratamento: {e}"))?;
    let target = disambiguate_dest(&dest_dir.join(file_name));
    fs::copy(src_file, &target)
        .map_err(|e| format!("Erro ao copiar imagem para pré-tratamento: {e}"))?;
    Ok(())
}

fn copy_dir_images_to_staging(src_dir: &Path, dest_dir: &Path) -> Result<(), String> {
    let entries = fs::read_dir(src_dir).map_err(|e| format!("Erro ao ler pasta de origem: {e}"))?;
    for entry_res in entries {
        let Ok(entry) = entry_res else { continue };
        let path = entry.path();
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        // Never recursively ingest the staging folder itself or hidden metadata
        if name == STAGING_DIR_NAME || name.starts_with('.') {
            continue;
        }
        if path.is_dir() {
            copy_dir_images_to_staging(&path, &dest_dir.join(name))?;
        } else if path.is_file() && is_supported_image(&path) {
            copy_image_to_staging_dest(&path, dest_dir)?;
        }
    }
    Ok(())
}

pub fn ingest_paths_to_staging(
    workspace_root: &Path,
    source_paths: &[PathBuf],
) -> Result<Vec<StagingEntry>, String> {
    let staging_root = ensure_staging_dir(workspace_root)?;
    let canon_staging = fs::canonicalize(&staging_root).ok();

    for src in source_paths {
        if !src.exists() {
            continue;
        }
        if let (Some(cs), Ok(csrc)) = (&canon_staging, fs::canonicalize(src)) {
            if csrc == *cs {
                continue;
            }
        }
        if src.is_file() {
            copy_image_to_staging_dest(src, &staging_root)?;
        } else if src.is_dir() {
            let raw_name = src
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("lote")
                .trim_start_matches('.');
            let folder_name = if raw_name.is_empty() {
                "lote"
            } else {
                raw_name
            };
            let dest_dir = disambiguate_dest(&staging_root.join(folder_name));
            copy_dir_images_to_staging(src, &dest_dir)?;
        }
    }

    scan_staging_tree(workspace_root)
}

fn scan_dir_recursive(
    workspace_root: &Path,
    current_dir: &Path,
) -> Result<Vec<StagingEntry>, String> {
    if !current_dir.is_dir() {
        return Ok(Vec::new());
    }
    let read_dir =
        fs::read_dir(current_dir).map_err(|e| format!("Erro ao listar pré-tratamento: {e}"))?;
    let mut entries = Vec::new();

    for entry_res in read_dir {
        let Ok(entry) = entry_res else { continue };
        let path = entry.path();
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if name.starts_with('.') {
            continue;
        }

        if path.is_dir() {
            let children = scan_dir_recursive(workspace_root, &path)?;
            if children.is_empty() {
                continue;
            }
            let rel = normalize_rel_str(workspace_root, &path)?;
            entries.push(StagingEntry {
                id: rel.clone(),
                name: name.to_string(),
                relative_path: rel,
                kind: "directory".to_string(),
                mime_type: None,
                extension: None,
                children,
            });
        } else if path.is_file() && is_supported_image(&path) {
            let rel = normalize_rel_str(workspace_root, &path)?;
            entries.push(StagingEntry {
                id: rel.clone(),
                name: name.to_string(),
                relative_path: rel,
                kind: "file".to_string(),
                mime_type: Some(mime_type_for_path(&path).to_string()),
                extension: extension_of(&path),
                children: Vec::new(),
            });
        }
    }

    entries.sort_by(|a, b| match (a.kind.as_str(), b.kind.as_str()) {
        ("directory", "file") => Ordering::Less,
        ("file", "directory") => Ordering::Greater,
        _ => natural_cmp(&a.name, &b.name),
    });

    Ok(entries)
}

pub fn scan_staging_tree(workspace_root: &Path) -> Result<Vec<StagingEntry>, String> {
    let staging_root = ensure_staging_dir(workspace_root)?;
    scan_dir_recursive(workspace_root, &staging_root)
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn ingests_nested_folders_filtering_images_with_natural_sort() {
        let ws = tempdir().unwrap();
        let src = tempdir().unwrap();
        fs::create_dir_all(src.path().join("cranio")).unwrap();
        fs::write(src.path().join("cranio/vista_10.png"), b"png").unwrap();
        fs::write(src.path().join("cranio/vista_2.jpg"), b"jpg").unwrap();
        fs::write(src.path().join("cranio/notas.txt"), b"txt").unwrap();

        let tree = ingest_paths_to_staging(ws.path(), &[src.path().to_path_buf()]).expect("ingest");
        assert_eq!(tree.len(), 1);
        let root_dir = &tree[0];
        assert_eq!(root_dir.kind, "directory");
        let cranio = &root_dir.children[0];
        assert_eq!(cranio.name, "cranio");
        let file_names: Vec<&str> = cranio.children.iter().map(|c| c.name.as_str()).collect();
        assert_eq!(file_names, vec!["vista_2.jpg", "vista_10.png"]);
    }
}
