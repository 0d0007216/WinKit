use crate::models::SnapshotEntry;
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};

pub fn snapshots_dir() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."));
    base.join("WinKit").join("snapshots")
}

pub fn is_safe_snapshot_id(id: &str) -> bool {
    !id.is_empty()
        && id != "."
        && id != ".."
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b'-'))
}

pub fn list_snapshots() -> Vec<SnapshotEntry> {
    let dir = snapshots_dir();
    let Ok(entries) = fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut items = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|s| s.to_str()) == Some("json") {
            if let Some(snap) = read_snapshot_file(&path) {
                items.push(snap);
            }
        }
    }
    items.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    items
}

pub fn find_snapshot(snapshot_id: &str) -> Option<(PathBuf, SnapshotEntry)> {
    if !is_safe_snapshot_id(snapshot_id) {
        return None;
    }

    let direct = snapshots_dir().join(format!("{snapshot_id}.json"));
    if let Some(entry) = read_snapshot_file(&direct) {
        if entry.id == snapshot_id {
            return Some((direct, entry));
        }
    }

    let entries = fs::read_dir(snapshots_dir()).ok()?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|s| s.to_str()) != Some("json") {
            continue;
        }
        if let Some(snapshot) = read_snapshot_file(&path) {
            if snapshot.id == snapshot_id {
                return Some((path, snapshot));
            }
        }
    }
    None
}

pub fn save_snapshot_atomic(entry: &SnapshotEntry) -> Result<PathBuf, String> {
    if !is_safe_snapshot_id(&entry.id) {
        return Err(format!("无效的快照 ID：{}", entry.id));
    }
    let dir = snapshots_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建快照目录：{e}"))?;
    let target = dir.join(format!("{}.json", entry.id));
    save_snapshot_to_path_atomic(&target, entry)
}

pub fn save_snapshot_to_path_atomic(
    path: &Path,
    entry: &SnapshotEntry,
) -> Result<PathBuf, String> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent).map_err(|e| format!("无法创建快照目录：{e}"))?;
        }
    }
    let file_name = path
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or_else(|| "无效的快照文件路径。".to_string())?;
    let tmp = path.with_file_name(format!(".{file_name}.tmp"));
    let json = serde_json::to_string_pretty(entry).map_err(|e| e.to_string())?;
    {
        let mut file = File::create(&tmp).map_err(|e| format!("无法写入临时快照文件：{e}"))?;
        file.write_all(json.as_bytes())
            .map_err(|e| format!("写入临时快照失败：{e}"))?;
        file.sync_all()
            .map_err(|e| format!("同步临时快照失败：{e}"))?;
    }
    if let Err(error) = fs::rename(&tmp, path) {
        let _ = fs::remove_file(&tmp);
        return Err(format!("替换快照文件失败：{error}"));
    }
    Ok(path.to_path_buf())
}

fn read_snapshot_file(path: &Path) -> Option<SnapshotEntry> {
    let content = fs::read_to_string(path).ok()?;
    serde_json::from_str::<SnapshotEntry>(content.trim_start_matches('\u{feff}')).ok()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{RegistryBackup, ServiceBackup};

    fn sample_entry(id: &str) -> SnapshotEntry {
        SnapshotEntry {
            id: id.to_string(),
            created_at: "2026-01-02T03:04:05Z".to_string(),
            label: "测试快照".to_string(),
            item_count: 2,
            restored: false,
            changes: vec![RegistryBackup {
                hive: "HKCU".to_string(),
                path: "Software\\WinKit\\Test".to_string(),
                name: "Value".to_string(),
                existed: true,
                reg_type: Some("REG_DWORD".to_string()),
                previous_value: Some("1".to_string()),
            }],
            service_changes: vec![ServiceBackup {
                name: "DiagTrack".to_string(),
                previous_start_type: 2,
            }],
        }
    }

    #[test]
    fn snapshot_entry_round_trips_with_service_changes() {
        let entry = sample_entry("snap-test-1");
        let json = serde_json::to_string(&entry).unwrap();
        assert!(json.contains("\"serviceChanges\""));
        assert!(json.contains("\"previousStartType\""));
        assert!(json.contains("\"regType\""));

        let parsed: SnapshotEntry = serde_json::from_str(&json).unwrap();
        assert_eq!(parsed.id, entry.id);
        assert_eq!(parsed.changes.len(), 1);
        assert_eq!(parsed.changes[0].reg_type.as_deref(), Some("REG_DWORD"));
        assert_eq!(parsed.service_changes.len(), 1);
        assert_eq!(parsed.service_changes[0].previous_start_type, 2);
        assert!(!parsed.restored);
    }

    #[test]
    fn snapshot_id_validation_rejects_path_traversal() {
        assert!(is_safe_snapshot_id("snap-123_abc.test"));
        assert!(!is_safe_snapshot_id(""));
        assert!(!is_safe_snapshot_id("."));
        assert!(!is_safe_snapshot_id(".."));
        assert!(!is_safe_snapshot_id("../escape"));
        assert!(!is_safe_snapshot_id("a/b"));
        assert!(!is_safe_snapshot_id("a\\b"));
    }

    #[test]
    fn atomic_snapshot_write_creates_file() {
        let dir = std::env::temp_dir().join(format!("winkit-snapshot-test-{}", uuid::Uuid::new_v4()));
        let path = dir.join("snap.json");
        let entry = sample_entry("snap-atomic-1");

        let saved = save_snapshot_to_path_atomic(&path, &entry).unwrap();
        assert_eq!(saved, path);
        let parsed = read_snapshot_file(&path).unwrap();
        assert_eq!(parsed.id, entry.id);
        assert!(!dir.join(".snap.json.tmp").exists());

        let _ = fs::remove_dir_all(&dir);
    }
}
