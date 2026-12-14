use crate::workspace::{read_json_text, write_json_atomic};
use serde::{Deserialize, Serialize};
use std::path::Path;

const RECENT_FILE_NAME: &str = "recent-workspaces.json";
const MAX_RECENT_WORKSPACES: usize = 20;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RecentWorkspaceEntry {
    pub workspace_root: String,
    pub workspace_name: String,
    pub last_opened_at: String,
    pub last_view_id: Option<String>,
    pub view_count: usize,
    pub pin_count: usize,
}

pub fn load_recent_entries(config_dir: &Path) -> Result<Vec<RecentWorkspaceEntry>, String> {
    let path = config_dir.join(RECENT_FILE_NAME);
    if !path.is_file() {
        return Ok(Vec::new());
    }
    let raw = read_json_text(&path)?;
    let parsed: Vec<RecentWorkspaceEntry> = serde_json::from_str(&raw).unwrap_or_default();
    Ok(parsed)
}

pub fn upsert_recent_entry(
    config_dir: &Path,
    entry: RecentWorkspaceEntry,
) -> Result<Vec<RecentWorkspaceEntry>, String> {
    let mut list = load_recent_entries(config_dir)?;
    list.retain(|item| item.workspace_root != entry.workspace_root);
    list.insert(0, entry);
    list.sort_by(|a, b| b.last_opened_at.cmp(&a.last_opened_at));
    list.truncate(MAX_RECENT_WORKSPACES);

    let json = serde_json::to_string_pretty(&list)
        .map(|s| format!("{s}\n"))
        .map_err(|e| format!("Erro ao serializar histórico: {e}"))?;
    write_json_atomic(&config_dir.join(RECENT_FILE_NAME), &json)?;
    Ok(list)
}

pub fn remove_recent_entry(
    config_dir: &Path,
    workspace_root: &str,
) -> Result<Vec<RecentWorkspaceEntry>, String> {
    let mut list = load_recent_entries(config_dir)?;
    list.retain(|item| item.workspace_root != workspace_root);

    let json = serde_json::to_string_pretty(&list)
        .map(|s| format!("{s}\n"))
        .map_err(|e| format!("Erro ao serializar histórico: {e}"))?;
    write_json_atomic(&config_dir.join(RECENT_FILE_NAME), &json)?;
    Ok(list)
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn upserts_sorts_and_removes_recent_workspaces() {
        let dir = tempdir().unwrap();
        let e1 = RecentWorkspaceEntry {
            workspace_root: "/tmp/ws1".to_string(),
            workspace_name: "WS 1".to_string(),
            last_opened_at: "2026-12-14T10:00:00Z".to_string(),
            last_view_id: Some("view-1".to_string()),
            view_count: 3,
            pin_count: 8,
        };
        let e2 = RecentWorkspaceEntry {
            workspace_root: "/tmp/ws2".to_string(),
            workspace_name: "WS 2".to_string(),
            last_opened_at: "2026-12-14T12:00:00Z".to_string(),
            last_view_id: None,
            view_count: 1,
            pin_count: 2,
        };

        upsert_recent_entry(dir.path(), e1).unwrap();
        let list = upsert_recent_entry(dir.path(), e2).unwrap();
        assert_eq!(list.len(), 2);
        assert_eq!(list[0].workspace_name, "WS 2");

        let after_remove = remove_recent_entry(dir.path(), "/tmp/ws2").unwrap();
        assert_eq!(after_remove.len(), 1);
        assert_eq!(after_remove[0].workspace_name, "WS 1");
        assert_eq!(after_remove[0].last_view_id.as_deref(), Some("view-1"));
    }
}
