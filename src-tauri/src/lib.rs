pub mod exporter;
pub mod formats;
pub mod fs_tx;
pub mod path_guard;
pub mod recent;
pub mod staging;
pub mod wayland;
pub mod workspace;

use exporter::ExportZipResult;
use recent::RecentWorkspaceEntry;
use staging::StagingEntry;
use std::path::PathBuf;
use tauri::Manager;
use workspace::{CommitMoveResult, WorkspaceOpenResult};

#[tauri::command]
fn open_or_init_workspace(dir_path: String) -> Result<WorkspaceOpenResult, String> {
    workspace::open_or_init_workspace_dir(&PathBuf::from(dir_path))
}

#[tauri::command]
fn ingest_to_staging(
    workspace_root: String,
    source_paths: Vec<String>,
) -> Result<Vec<StagingEntry>, String> {
    let sources: Vec<PathBuf> = source_paths.into_iter().map(PathBuf::from).collect();
    staging::ingest_paths_to_staging(&PathBuf::from(workspace_root), &sources)
}

#[tauri::command]
fn list_staging_tree(workspace_root: String) -> Result<Vec<StagingEntry>, String> {
    staging::scan_staging_tree(&PathBuf::from(workspace_root))
}

#[tauri::command]
fn commit_staging_to_view(
    workspace_root: String,
    staging_rel_path: String,
    target_rel_path: String,
    manifest_json: String,
) -> Result<CommitMoveResult, String> {
    let root = PathBuf::from(workspace_root);
    let final_rel_path = fs_tx::commit_move_and_manifest(
        &root,
        &staging_rel_path,
        &target_rel_path,
        &manifest_json,
    )?;
    let staging = staging::scan_staging_tree(&root)?;
    Ok(CommitMoveResult {
        final_rel_path,
        staging,
    })
}

#[tauri::command]
fn move_hierarchy_dir(
    workspace_root: String,
    from_rel_path: String,
    to_rel_path: String,
    manifest_json: String,
) -> Result<CommitMoveResult, String> {
    let root = PathBuf::from(workspace_root);
    let final_rel_path =
        fs_tx::commit_move_and_manifest(&root, &from_rel_path, &to_rel_path, &manifest_json)?;
    let staging = staging::scan_staging_tree(&root)?;
    Ok(CommitMoveResult {
        final_rel_path,
        staging,
    })
}

#[tauri::command]
fn ensure_hierarchy_dir(
    workspace_root: String,
    dir_rel_path: String,
    manifest_json: String,
) -> Result<(), String> {
    fs_tx::ensure_dir_and_manifest(
        &PathBuf::from(workspace_root),
        &dir_rel_path,
        &manifest_json,
    )
}

#[tauri::command]
fn remove_workspace_path(
    workspace_root: String,
    target_rel_path: String,
    manifest_json: String,
) -> Result<(), String> {
    fs_tx::remove_rel_path_and_manifest(
        &PathBuf::from(workspace_root),
        &target_rel_path,
        &manifest_json,
    )
}

#[tauri::command]
fn write_atlas_manifest(workspace_root: String, manifest_json: String) -> Result<(), String> {
    let path = PathBuf::from(workspace_root).join("atlas.json");
    workspace::write_json_atomic(&path, &manifest_json)
}

#[tauri::command]
fn read_image_bytes(
    workspace_root: String,
    rel_path: String,
) -> Result<tauri::ipc::Response, String> {
    let abs_path = fs_tx::safe_workspace_relpath(&PathBuf::from(workspace_root), &rel_path)?;
    let bytes = workspace::read_image_file_bytes(&abs_path)?;
    Ok(tauri::ipc::Response::new(bytes))
}

#[tauri::command]
fn load_recent_workspaces(app: tauri::AppHandle) -> Result<Vec<RecentWorkspaceEntry>, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Erro ao resolver diretório de configuração: {e}"))?;
    recent::load_recent_entries(&config_dir)
}

#[tauri::command]
fn upsert_recent_workspace(
    app: tauri::AppHandle,
    entry: RecentWorkspaceEntry,
) -> Result<Vec<RecentWorkspaceEntry>, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Erro ao resolver diretório de configuração: {e}"))?;
    recent::upsert_recent_entry(&config_dir, entry)
}

#[tauri::command]
fn remove_recent_workspace(
    app: tauri::AppHandle,
    workspace_root: String,
) -> Result<Vec<RecentWorkspaceEntry>, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Erro ao resolver diretório de configuração: {e}"))?;
    recent::remove_recent_entry(&config_dir, &workspace_root)
}

#[tauri::command]
fn export_site_zip(
    workspace_root: String,
    output_dir: String,
    zip_file_name: String,
    site_manifest_json: String,
    atlas_json: String,
    view_rel_paths: Vec<String>,
) -> Result<ExportZipResult, String> {
    exporter::export_atlas_zip_to_dir(
        &PathBuf::from(workspace_root),
        &PathBuf::from(output_dir),
        &zip_file_name,
        &site_manifest_json,
        &atlas_json,
        &view_rel_paths,
    )
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            open_or_init_workspace,
            ingest_to_staging,
            list_staging_tree,
            commit_staging_to_view,
            move_hierarchy_dir,
            ensure_hierarchy_dir,
            remove_workspace_path,
            write_atlas_manifest,
            read_image_bytes,
            load_recent_workspaces,
            upsert_recent_workspace,
            remove_recent_workspace,
            export_site_zip
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
