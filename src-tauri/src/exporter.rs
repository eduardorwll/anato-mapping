use crate::fs_tx::safe_workspace_relpath;
use crate::staging::STAGING_DIR_NAME;
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportZipResult {
    pub saved_path: String,
    pub file_count: usize,
}

fn crc32_ieee(data: &[u8]) -> u32 {
    let mut crc: u32 = 0xFFFF_FFFF;
    for &byte in data {
        crc ^= byte as u32;
        for _ in 0..8 {
            let mask = (crc & 1).wrapping_neg();
            crc = (crc >> 1) ^ (0xEDB8_8320 & mask);
        }
    }
    !crc
}

struct ZipEntryRecord {
    name_bytes: Vec<u8>,
    crc: u32,
    size: u32,
    local_header_offset: u32,
}

/// Builds a standard PKZIP 2.0 (Store method 0) archive in memory.
/// Anatomical images (WebP/JPEG/PNG/AVIF) are already compressed, so Store achieves
/// maximum throughput without wasting CPU recompressing binary assets.
pub fn build_zip_bytes(entries: &[(String, Vec<u8>)]) -> Result<Vec<u8>, String> {
    let mut out = Vec::new();
    let mut records = Vec::with_capacity(entries.len());

    for (raw_name, data) in entries {
        let name = raw_name.replace('\\', "/");
        let name_bytes = name.into_bytes();
        let name_len = u16::try_from(name_bytes.len())
            .map_err(|_| "Nome de arquivo muito longo para ZIP.".to_string())?;
        let size = u32::try_from(data.len())
            .map_err(|_| "Arquivo excede o limite de 4GB do formato ZIP padrão.".to_string())?;
        let offset = u32::try_from(out.len())
            .map_err(|_| "Pacote ZIP excede o limite de 4GB.".to_string())?;
        let crc = crc32_ieee(data);

        // Local file header (30 bytes + filename)
        out.extend_from_slice(&0x0403_4B50u32.to_le_bytes());
        out.extend_from_slice(&20u16.to_le_bytes()); // version needed
        out.extend_from_slice(&0x0800u16.to_le_bytes()); // UTF-8 filename flag
        out.extend_from_slice(&0u16.to_le_bytes()); // compression method 0 = store
        out.extend_from_slice(&0u16.to_le_bytes()); // mod time
        out.extend_from_slice(&0x5421u16.to_le_bytes()); // mod date
        out.extend_from_slice(&crc.to_le_bytes());
        out.extend_from_slice(&size.to_le_bytes()); // compressed size
        out.extend_from_slice(&size.to_le_bytes()); // uncompressed size
        out.extend_from_slice(&name_len.to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes()); // extra len
        out.extend_from_slice(&name_bytes);
        out.extend_from_slice(data);

        records.push(ZipEntryRecord {
            name_bytes,
            crc,
            size,
            local_header_offset: offset,
        });
    }

    let central_dir_offset =
        u32::try_from(out.len()).map_err(|_| "Pacote ZIP excede o limite de 4GB.".to_string())?;

    for rec in &records {
        let name_len = rec.name_bytes.len() as u16;
        out.extend_from_slice(&0x0201_4B50u32.to_le_bytes());
        out.extend_from_slice(&20u16.to_le_bytes()); // version made by
        out.extend_from_slice(&20u16.to_le_bytes()); // version needed
        out.extend_from_slice(&0x0800u16.to_le_bytes()); // UTF-8 flag
        out.extend_from_slice(&0u16.to_le_bytes()); // store
        out.extend_from_slice(&0u16.to_le_bytes());
        out.extend_from_slice(&0x5421u16.to_le_bytes());
        out.extend_from_slice(&rec.crc.to_le_bytes());
        out.extend_from_slice(&rec.size.to_le_bytes());
        out.extend_from_slice(&rec.size.to_le_bytes());
        out.extend_from_slice(&name_len.to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes()); // extra len
        out.extend_from_slice(&0u16.to_le_bytes()); // comment len
        out.extend_from_slice(&0u16.to_le_bytes()); // disk number
        out.extend_from_slice(&0u16.to_le_bytes()); // internal attrs
        out.extend_from_slice(&0u32.to_le_bytes()); // external attrs
        out.extend_from_slice(&rec.local_header_offset.to_le_bytes());
        out.extend_from_slice(&rec.name_bytes);
    }

    let central_dir_size = u32::try_from(out.len() - central_dir_offset as usize)
        .map_err(|_| "Diretório central ZIP muito grande.".to_string())?;
    let entry_count = u16::try_from(records.len())
        .map_err(|_| "Número de entradas excede limite ZIP padrão.".to_string())?;

    // End of central directory (22 bytes)
    out.extend_from_slice(&0x0605_4B50u32.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes());
    out.extend_from_slice(&entry_count.to_le_bytes());
    out.extend_from_slice(&entry_count.to_le_bytes());
    out.extend_from_slice(&central_dir_size.to_le_bytes());
    out.extend_from_slice(&central_dir_offset.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes());

    Ok(out)
}

fn sanitize_zip_file_name(name: &str) -> String {
    let base = Path::new(name)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("atlas-export.zip")
        .trim();
    if base.to_ascii_lowercase().ends_with(".zip") {
        base.to_string()
    } else {
        format!("{base}.zip")
    }
}

pub fn export_atlas_zip_to_dir(
    workspace_root: &Path,
    output_dir: &Path,
    zip_file_name: &str,
    site_manifest_json: &str,
    atlas_json: &str,
    view_rel_paths: &[String],
) -> Result<ExportZipResult, String> {
    if !output_dir.is_dir() {
        fs::create_dir_all(output_dir)
            .map_err(|e| format!("Erro ao preparar pasta de exportação: {e}"))?;
    }

    let mut entries: Vec<(String, Vec<u8>)> = Vec::with_capacity(view_rel_paths.len() + 2);
    entries.push((
        "site-manifest.json".to_string(),
        site_manifest_json.replace("\r\n", "\n").into_bytes(),
    ));
    entries.push((
        "atlas.json".to_string(),
        atlas_json.replace("\r\n", "\n").into_bytes(),
    ));

    let staging_prefix = format!("{STAGING_DIR_NAME}/");
    for rel in view_rel_paths {
        let norm = rel.replace('\\', "/");
        if norm.starts_with(&staging_prefix) {
            continue;
        }
        let abs = safe_workspace_relpath(workspace_root, &norm)?;
        let bytes = fs::read(&abs)
            .map_err(|e| format!("Erro ao ler imagem para exportação ({norm}): {e}"))?;
        entries.push((format!("assets/{norm}"), bytes));
    }

    let zip_bytes = build_zip_bytes(&entries)?;
    let safe_name = sanitize_zip_file_name(zip_file_name);
    let final_path: PathBuf = output_dir.join(&safe_name);
    let tmp_path: PathBuf = output_dir.join(format!(".{safe_name}.tmp"));

    fs::write(&tmp_path, &zip_bytes)
        .map_err(|e| format!("Erro ao gravar arquivo .zip temporário: {e}"))?;

    if let Err(err) = fs::rename(&tmp_path, &final_path) {
        if final_path.exists() {
            fs::remove_file(&final_path)
                .map_err(|e| format!("Erro ao substituir .zip existente: {e}"))?;
            fs::rename(&tmp_path, &final_path)
                .map_err(|e| format!("Erro ao finalizar .zip: {e}"))?;
        } else {
            let _ = fs::remove_file(&tmp_path);
            return Err(format!("Erro ao finalizar .zip: {err}"));
        }
    }

    Ok(ExportZipResult {
        saved_path: final_path.to_string_lossy().to_string(),
        file_count: entries.len(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn exports_valid_zip_with_site_manifest_and_view_assets_keeping_originals_intact() {
        let ws = tempdir().unwrap();
        let out = tempdir().unwrap();

        let img_rel = "sistema-esqueletico/cabeca/cranio/foto.png";
        let img_abs = ws.path().join(img_rel);
        fs::create_dir_all(img_abs.parent().unwrap()).unwrap();
        fs::write(&img_abs, b"PNG_BYTES").unwrap();

        let staging_abs = ws.path().join("_pre-tratamento/nao_exportar.png");
        fs::create_dir_all(staging_abs.parent().unwrap()).unwrap();
        fs::write(&staging_abs, b"STAGING").unwrap();

        let res = export_atlas_zip_to_dir(
            ws.path(),
            out.path(),
            "meu-atlas-site.zip",
            "{\"schemaVersion\":\"2.0.0\"}",
            "{\"schemaVersion\":\"2.0.0\"}",
            &[img_rel.to_string()],
        )
        .expect("export zip");

        assert_eq!(res.file_count, 3);
        let zip_data = fs::read(&res.saved_path).unwrap();
        assert_eq!(&zip_data[0..4], b"PK\x03\x04");

        let zip_text = String::from_utf8_lossy(&zip_data);
        assert!(zip_text.contains("site-manifest.json"));
        assert!(zip_text.contains("atlas.json"));
        assert!(zip_text.contains("assets/sistema-esqueletico/cabeca/cranio/foto.png"));
        assert!(!zip_text.contains("nao_exportar.png"));

        // Originals untouched
        assert!(img_abs.is_file());
        assert!(staging_abs.is_file());
    }
}
