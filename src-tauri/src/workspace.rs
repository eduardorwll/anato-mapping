use crate::formats::is_supported_image;
use crate::staging::{scan_staging_tree, StagingEntry};
use serde::Serialize;
use std::cmp::Ordering;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceOpenResult {
    pub workspace_root: String,
    pub workspace_name: String,
    pub manifest_json: Option<String>,
    pub staging: Vec<StagingEntry>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitMoveResult {
    pub final_rel_path: String,
    pub staging: Vec<StagingEntry>,
}

pub fn natural_cmp(a: &str, b: &str) -> Ordering {
    let mut ia = a.chars().peekable();
    let mut ib = b.chars().peekable();

    while let (Some(&ca), Some(&cb)) = (ia.peek(), ib.peek()) {
        if ca.is_ascii_digit() && cb.is_ascii_digit() {
            let mut na = String::new();
            while let Some(&c) = ia.peek() {
                if c.is_ascii_digit() {
                    na.push(c);
                    ia.next();
                } else {
                    break;
                }
            }
            let mut nb = String::new();
            while let Some(&c) = ib.peek() {
                if c.is_ascii_digit() {
                    nb.push(c);
                    ib.next();
                } else {
                    break;
                }
            }
            let va = na.trim_start_matches('0');
            let vb = nb.trim_start_matches('0');
            let ord = va
                .len()
                .cmp(&vb.len())
                .then_with(|| va.cmp(vb))
                .then_with(|| na.len().cmp(&nb.len()));
            if ord != Ordering::Equal {
                return ord;
            }
        } else {
            let la = ca.to_lowercase().to_string();
            let lb = cb.to_lowercase().to_string();
            let ord = la.cmp(&lb);
            if ord != Ordering::Equal {
                return ord;
            }
            ia.next();
            ib.next();
        }
    }

    ia.count().cmp(&ib.count())
}

pub fn open_or_init_workspace_dir(dir: &Path) -> Result<WorkspaceOpenResult, String> {
    if !dir.is_dir() {
        return Err(format!("Pasta não encontrada: {}", dir.display()));
    }

    let workspace_name = dir
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("atlas")
        .to_string();

    let manifest_path = dir.join("atlas.json");
    let manifest_json = if manifest_path.is_file() {
        Some(read_json_text(&manifest_path)?)
    } else {
        None
    };

    let staging = scan_staging_tree(dir)?;
    Ok(WorkspaceOpenResult {
        workspace_root: dir.to_string_lossy().to_string(),
        workspace_name,
        manifest_json,
        staging,
    })
}

pub fn read_image_file_bytes(path: &Path) -> Result<Vec<u8>, String> {
    if !path.is_file() {
        return Err(format!("Imagem não encontrada: {}", path.display()));
    }
    if !is_supported_image(path) {
        return Err(format!(
            "Formato de imagem não suportado: {}",
            path.display()
        ));
    }
    fs::read(path).map_err(|e| format!("Erro ao ler imagem: {e}"))
}

pub fn read_json_text(path: &Path) -> Result<String, String> {
    if !path.is_file() {
        return Err(format!("JSON não encontrado: {}", path.display()));
    }
    fs::read_to_string(path).map_err(|e| format!("Erro ao ler JSON: {e}"))
}

pub fn write_json_atomic(path: &Path, content: &str) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent).map_err(|e| format!("Erro ao preparar diretório: {e}"))?;
        }
    }

    let normalized = content.replace("\r\n", "\n");
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("atlas.json");
    let tmp_path = path.with_file_name(format!(".{file_name}.tmp"));

    fs::write(&tmp_path, normalized.as_bytes())
        .map_err(|e| format!("Erro ao gravar arquivo temporário: {e}"))?;

    if let Err(rename_err) = fs::rename(&tmp_path, path) {
        if path.exists() {
            fs::remove_file(path).map_err(|e| format!("Erro ao substituir JSON existente: {e}"))?;
            fs::rename(&tmp_path, path)
                .map_err(|e| format!("Erro ao finalizar gravação JSON: {e}"))?;
        } else {
            let _ = fs::remove_file(&tmp_path);
            return Err(format!("Erro ao finalizar gravação JSON: {rename_err}"));
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn initializes_staging_and_reads_manifest_when_present() {
        let dir = tempdir().unwrap();
        let opened_empty = open_or_init_workspace_dir(dir.path()).expect("open empty");
        assert!(opened_empty.manifest_json.is_none());
        assert!(dir.path().join("_pre-tratamento").is_dir());

        write_json_atomic(
            &dir.path().join("atlas.json"),
            "{\r\n  \"schemaVersion\": \"2.0.0\"\r\n}\r\n",
        )
        .expect("write");
        let opened = open_or_init_workspace_dir(dir.path()).expect("open with json");
        let raw = opened.manifest_json.unwrap();
        assert!(!raw.contains('\r'));
        assert!(raw.contains("2.0.0"));
    }

    #[test]
    fn rejects_unsupported_image_extensions() {
        let dir = tempdir().unwrap();
        let txt = dir.path().join("relatorio.txt");
        fs::write(&txt, b"hello").unwrap();
        assert!(read_image_file_bytes(&txt).is_err());

        let svg = dir.path().join("vetor.svg");
        fs::write(&svg, b"<svg xmlns='http://www.w3.org/2000/svg'/>").unwrap();
        assert!(read_image_file_bytes(&svg).is_err());
    }
}
