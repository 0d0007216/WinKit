use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiskSummary {
    pub letter: String,
    pub total_gb: u64,
    pub free_gb: u64,
    pub media_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemHealth {
    pub os_name: String,
    pub os_display_version: String,
    pub os_build: u32,
    pub os_ubr: u32,
    pub is_supported_win11: bool,
    pub current_refresh_hz: u32,
    pub max_refresh_hz: u32,
    pub is_laptop: bool,
    pub battery_percent: Option<u8>,
    pub is_charging: Option<bool>,
    pub memory_total_gb: f64,
    pub memory_rated_mhz: Option<u16>,
    pub memory_configured_mhz: Option<u16>,
    pub bitlocker_status: String,
    pub activation_status: String,
    pub disks: Vec<DiskSummary>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SnapshotEntry {
    pub id: String,
    pub created_at: String,
    pub label: String,
    pub item_count: usize,
    pub restored: bool,
    #[serde(default)]
    pub changes: Vec<RegistryBackup>,
    #[serde(default)]
    pub service_changes: Vec<ServiceBackup>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegistryBackup {
    pub hive: String,
    pub path: String,
    pub name: String,
    pub existed: bool,
    pub reg_type: Option<String>,
    pub previous_value: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ServiceBackup {
    pub name: String,
    pub previous_start_type: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegistryActionSpec {
    pub hive: String,
    pub path: String,
    pub name: String,
    pub value_type: String,
    pub value: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ServiceActionSpec {
    pub name: String,
    pub start_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(untagged)]
pub enum TweakAction {
    Registry(RegistryActionSpec),
    Service(ServiceActionSpec),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TweakPlan {
    #[serde(default)]
    pub snapshot_id: String,
    #[serde(default)]
    pub label: String,
    #[serde(default)]
    pub create_restore_point: bool,
    #[serde(default)]
    pub items: Vec<TweakAction>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ThemePresetRequest {
    pub id: String,
    pub theme_mode: String,
    pub accent_hex: Option<String>,
    pub taskbar_align: String,
    pub show_search: bool,
    pub show_widgets: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActionResult {
    pub ok: bool,
    pub message: String,
    pub snapshot_id: Option<String>,
    pub restart_scope: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TweakDetectRule {
    pub id: String,
    #[serde(default)]
    pub min_build: Option<u32>,
    #[serde(default)]
    pub max_build: Option<u32>,
    #[serde(default)]
    pub items: Vec<TweakAction>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct TweakDetectionResult {
    pub id: String,
    pub applied: bool,
    pub supported: bool,
    pub block_reason: Option<String>,
}
