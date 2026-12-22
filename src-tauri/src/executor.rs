//! Native Windows transaction executor for WinKit tweak plans.
//!
//! All mutations go through native Win32 / `winreg` APIs. No PowerShell,
//! `reg.exe`, or `sc.exe` command strings are ever constructed.

use crate::models::{
    ActionResult, RegistryActionSpec, SnapshotEntry, TweakAction, TweakPlan,
};
use crate::snapshot::{save_snapshot_atomic, save_snapshot_to_path_atomic};
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

pub fn execute_plan(plan: &TweakPlan) -> ActionResult {
    let snapshot_id = if plan.snapshot_id.trim().is_empty() {
        uuid::Uuid::new_v4().to_string()
    } else {
        plan.snapshot_id.trim().to_string()
    };

    if !crate::snapshot::is_safe_snapshot_id(&snapshot_id) {
        return failure(None, format!("无效的快照 ID：{snapshot_id}"));
    }
    if let Err(error) = validate_plan(plan) {
        return failure(None, format!("优化计划无效：{error}"));
    }

    let mut registry_changes = Vec::new();
    let mut service_changes = Vec::new();
    for item in &plan.items {
        match item {
            TweakAction::Registry(spec) => match backup_registry_value(spec) {
                Ok(backup) => registry_changes.push(backup),
                Err(error) => return failure(None, format!("读取注册表备份失败：{error}")),
            },
            TweakAction::Service(spec) => match backup_service(spec) {
                Ok(backup) => service_changes.push(backup),
                Err(error) => return failure(None, format!("读取服务备份失败：{error}")),
            },
        }
    }

    let mut entry = SnapshotEntry {
        id: snapshot_id.clone(),
        created_at: now_iso8601_utc(),
        label: plan.label.trim().to_string(),
        item_count: plan.items.len(),
        restored: false,
        changes: registry_changes,
        service_changes,
    };

    // Write-ahead snapshot: persisted atomically before the first mutation.
    if let Err(error) = save_snapshot_atomic(&entry) {
        return failure(None, format!("写入快照失败，未修改系统：{error}"));
    }

    let mut warnings = Vec::new();
    if plan.create_restore_point {
        if let Err(error) = create_system_restore_point(&plan.label) {
            warnings.push(format!("系统还原点未创建：{error}"));
        }
    }

    let mut applied = 0usize;
    for item in &plan.items {
        let result = match item {
            TweakAction::Registry(spec) => apply_registry_value(spec),
            TweakAction::Service(spec) => apply_service(spec),
        };
        match result {
            Ok(()) => applied += 1,
            Err(error) => {
                let rollback_note = match revert_changes(&entry) {
                    Ok(_) => {
                        entry.restored = true;
                        let _ = save_snapshot_atomic(&entry);
                        "已自动回滚此前变更".to_string()
                    }
                    Err(rollback_error) => {
                        format!("自动回滚未完全成功：{rollback_error}")
                    }
                };
                return failure(
                    Some(snapshot_id),
                    format!("应用第 {} 项失败：{error}；{rollback_note}。", applied + 1),
                );
            }
        }
    }

    let mut message =
        format!("已应用 {applied} 项系统调整，快照 {snapshot_id} 已保存，可随时回滚。");
    if !warnings.is_empty() {
        message.push_str(&format!(" 提示：{}", warnings.join("；")));
    }

    ActionResult {
        ok: true,
        message,
        snapshot_id: Some(snapshot_id),
        restart_scope: Some("none".to_string()),
    }
}

pub fn revert_snapshot_entry(snapshot: &mut SnapshotEntry, path: Option<&Path>) -> ActionResult {
    let snapshot_id = snapshot.id.clone();
    if snapshot.restored {
        return ActionResult {
            ok: true,
            message: format!("快照 {snapshot_id} 已经回滚过，无需重复操作。"),
            snapshot_id: Some(snapshot_id),
            restart_scope: Some("none".to_string()),
        };
    }

    match revert_changes(snapshot) {
        Ok(count) => {
            snapshot.restored = true;
            let save_result = match path {
                Some(path) => save_snapshot_to_path_atomic(path, snapshot).map(|_| ()),
                None => save_snapshot_atomic(snapshot).map(|_| ()),
            };
            match save_result {
                Ok(()) => ActionResult {
                    ok: true,
                    message: format!("已回滚快照 {snapshot_id}（恢复 {count} 项变更）。"),
                    snapshot_id: Some(snapshot_id),
                    restart_scope: Some("none".to_string()),
                },
                Err(error) => ActionResult {
                    ok: false,
                    message: format!("已恢复系统变更，但更新快照状态失败：{error}"),
                    snapshot_id: Some(snapshot_id),
                    restart_scope: Some("none".to_string()),
                },
            }
        }
        Err(error) => failure(
            Some(snapshot_id.clone()),
            format!("回滚快照 {snapshot_id} 失败：{error}"),
        ),
    }
}

pub fn plan_requires_elevation(plan: &TweakPlan) -> bool {
    plan.items.iter().any(|item| match item {
        TweakAction::Registry(spec) => canonical_hive(&spec.hive) != Some("HKCU"),
        TweakAction::Service(_) => true,
    })
}

pub fn snapshot_requires_elevation(snapshot: &SnapshotEntry) -> bool {
    snapshot
        .changes
        .iter()
        .any(|change| canonical_hive(&change.hive) != Some("HKCU"))
        || !snapshot.service_changes.is_empty()
}

fn revert_changes(snapshot: &SnapshotEntry) -> Result<usize, String> {
    let mut errors = Vec::new();
    let mut reverted = 0usize;

    for backup in snapshot.changes.iter().rev() {
        match revert_registry_backup(backup) {
            Ok(()) => reverted += 1,
            Err(error) => errors.push(format!(
                "注册表 [{}\\{}] {}：{error}",
                backup.hive, backup.path, backup.name
            )),
        }
    }
    for backup in snapshot.service_changes.iter().rev() {
        match revert_service(backup) {
            Ok(()) => reverted += 1,
            Err(error) => errors.push(format!("服务 {}：{error}", backup.name)),
        }
    }

    if errors.is_empty() {
        Ok(reverted)
    } else {
        Err(errors.join("；"))
    }
}

fn failure(snapshot_id: Option<String>, message: String) -> ActionResult {
    ActionResult {
        ok: false,
        message,
        snapshot_id,
        restart_scope: Some("none".to_string()),
    }
}

fn validate_plan(plan: &TweakPlan) -> Result<(), String> {
    if plan.items.is_empty() {
        return Err("计划中没有可执行项目。".to_string());
    }
    for (index, item) in plan.items.iter().enumerate() {
        let position = index + 1;
        match item {
            TweakAction::Registry(spec) => {
                validate_registry_spec(spec).map_err(|error| format!("第 {position} 项：{error}"))?;
            }
            TweakAction::Service(spec) => {
                validate_service_name(&spec.name)
                    .map_err(|error| format!("第 {position} 项：{error}"))?;
                if parse_service_start_type_name(&spec.start_type).is_none() {
                    return Err(format!(
                        "第 {position} 项使用了不支持的服务启动类型：{}（应为 auto/demand/disabled）",
                        spec.start_type
                    ));
                }
            }
        }
    }
    Ok(())
}

fn validate_registry_spec(spec: &RegistryActionSpec) -> Result<(), String> {
    if canonical_hive(&spec.hive).is_none() {
        return Err(format!("不支持的注册表根键：{}", spec.hive));
    }
    if spec.path.trim().is_empty() {
        return Err("缺少注册表键路径。".to_string());
    }
    match spec.value_type.trim().to_ascii_lowercase().as_str() {
        "dword" => {
            parse_dword_value(&spec.value)?;
        }
        "string" | "expand_string" => {
            parse_string_value(&spec.value)?;
        }
        other => {
            return Err(format!("不支持的注册表值类型：{other}"));
        }
    }
    Ok(())
}

fn validate_service_name(name: &str) -> Result<(), String> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err("服务名称不能为空。".to_string());
    }
    if trimmed.contains('\0') || trimmed.contains('/') || trimmed.contains('\\') {
        return Err(format!("服务名称包含非法字符：{name}"));
    }
    if trimmed.encode_utf16().count() > 256 {
        return Err("服务名称过长。".to_string());
    }
    Ok(())
}

fn canonical_hive(hive: &str) -> Option<&'static str> {
    match hive.trim().to_ascii_uppercase().as_str() {
        "HKCU" | "HKEY_CURRENT_USER" => Some("HKCU"),
        "HKLM" | "HKEY_LOCAL_MACHINE" => Some("HKLM"),
        "HKCR" | "HKEY_CLASSES_ROOT" => Some("HKCR"),
        _ => None,
    }
}

fn parse_service_start_type_name(start_type: &str) -> Option<&'static str> {
    match start_type.trim().to_ascii_lowercase().as_str() {
        "auto" => Some("auto"),
        "demand" => Some("demand"),
        "disabled" => Some("disabled"),
        _ => None,
    }
}

fn parse_dword_value(value: &serde_json::Value) -> Result<u32, String> {
    match value {
        serde_json::Value::Number(number) => {
            if let Some(unsigned) = number.as_u64() {
                u32::try_from(unsigned)
                    .map_err(|_| "dword 值超出 32 位无符号整数范围。".to_string())
            } else {
                Err("dword 值必须是非负整数。".to_string())
            }
        }
        serde_json::Value::String(text) => {
            let trimmed = text.trim();
            if let Some(hex) = trimmed
                .strip_prefix("0x")
                .or_else(|| trimmed.strip_prefix("0X"))
            {
                u32::from_str_radix(hex, 16)
                    .map_err(|_| format!("无法解析 dword 十六进制值：{text}"))
            } else {
                trimmed
                    .parse::<u32>()
                    .map_err(|_| format!("无法解析 dword 值：{text}"))
            }
        }
        _ => Err("dword 值必须是整数或数字字符串。".to_string()),
    }
}

fn parse_string_value(value: &serde_json::Value) -> Result<&str, String> {
    value
        .as_str()
        .ok_or_else(|| "字符串值必须是 JSON 字符串。".to_string())
}

pub fn now_iso8601_utc() -> String {
    let seconds = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0);
    format_unix_timestamp(seconds)
}

fn format_unix_timestamp(seconds: u64) -> String {
    let days = (seconds / 86_400) as i64;
    let time_of_day = seconds % 86_400;
    let hour = time_of_day / 3_600;
    let minute = (time_of_day % 3_600) / 60;
    let second = time_of_day % 60;
    let (year, month, day) = civil_from_days(days);
    format!("{year:04}-{month:02}-{day:02}T{hour:02}:{minute:02}:{second:02}Z")
}

fn civil_from_days(days_since_epoch: i64) -> (i64, u32, u32) {
    let z = days_since_epoch + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let day_of_era = (z - era * 146_097) as u64;
    let year_of_era =
        (day_of_era - day_of_era / 1_460 + day_of_era / 36_524 - day_of_era / 146_096) / 365;
    let year = year_of_era as i64 + era * 400;
    let day_of_year = day_of_era - (365 * year_of_era + year_of_era / 4 - year_of_era / 100);
    let month_prime = (5 * day_of_year + 2) / 153;
    let day = (day_of_year - (153 * month_prime + 2) / 5 + 1) as u32;
    let month = if month_prime < 10 {
        month_prime + 3
    } else {
        month_prime - 9
    } as u32;
    (if month <= 2 { year + 1 } else { year }, month, day)
}

#[cfg(target_os = "windows")]
mod platform {
    use super::{
        canonical_hive, parse_dword_value, parse_service_start_type_name, parse_string_value,
        validate_service_name,
    };
    use crate::models::{
        RegistryActionSpec, RegistryBackup, ServiceActionSpec, ServiceBackup,
    };
    use std::io::ErrorKind;
    use winreg::enums::*;
    use winreg::{RegKey, RegValue};
    use windows::core::PCWSTR;
    use windows::Win32::System::Restore::{
        BEGIN_SYSTEM_CHANGE, END_SYSTEM_CHANGE, MODIFY_SETTINGS, RESTOREPOINTINFOW,
        SRSetRestorePointW, STATEMGRSTATUS,
    };
    use windows::Win32::System::Services::{
        ChangeServiceConfigW, CloseServiceHandle, OpenSCManagerW, OpenServiceW,
        QueryServiceConfigW, ENUM_SERVICE_TYPE, QUERY_SERVICE_CONFIGW, SC_HANDLE,
        SC_MANAGER_CONNECT, SERVICE_AUTO_START, SERVICE_CHANGE_CONFIG, SERVICE_DEMAND_START,
        SERVICE_DISABLED, SERVICE_ERROR, SERVICE_NO_CHANGE, SERVICE_QUERY_CONFIG,
        SERVICE_START_TYPE,
    };

    fn open_hive(hive: &str) -> Result<RegKey, String> {
        match canonical_hive(hive) {
            Some("HKCU") => Ok(RegKey::predef(HKEY_CURRENT_USER)),
            Some("HKLM") => Ok(RegKey::predef(HKEY_LOCAL_MACHINE)),
            Some("HKCR") => Ok(RegKey::predef(HKEY_CLASSES_ROOT)),
            _ => Err(format!("不支持的注册表根键：{hive}")),
        }
    }

    pub(super) fn backup_registry_value(
        spec: &RegistryActionSpec,
    ) -> Result<RegistryBackup, String> {
        let hive_name = canonical_hive(&spec.hive)
            .ok_or_else(|| format!("不支持的注册表根键：{}", spec.hive))?;
        let hive = open_hive(hive_name)?;
        let mut backup = RegistryBackup {
            hive: hive_name.to_string(),
            path: spec.path.clone(),
            name: spec.name.clone(),
            existed: false,
            reg_type: None,
            previous_value: None,
        };

        match hive.open_subkey_with_flags(&spec.path, KEY_QUERY_VALUE) {
            Ok(key) => match key.get_raw_value(&spec.name) {
                Ok(raw) => {
                    let (reg_type, previous_value) = encode_backup_value(&raw)?;
                    backup.existed = true;
                    backup.reg_type = Some(reg_type);
                    backup.previous_value = Some(previous_value);
                    Ok(backup)
                }
                Err(error) if error.kind() == ErrorKind::NotFound => Ok(backup),
                Err(error) => Err(format!(
                    "读取注册表值 [{}\\{}] {} 失败：{error}",
                    backup.hive, backup.path, backup.name
                )),
            },
            Err(error) if error.kind() == ErrorKind::NotFound => Ok(backup),
            Err(error) => Err(format!(
                "打开注册表键 [{}\\{}] 失败：{error}",
                backup.hive, backup.path
            )),
        }
    }

    pub(super) fn apply_registry_value(spec: &RegistryActionSpec) -> Result<(), String> {
        let hive = open_hive(&spec.hive)?;
        let raw = target_reg_value(spec)?;
        let (key, _) = hive
            .create_subkey(&spec.path)
            .map_err(|error| format!("创建/打开注册表键 {} 失败：{error}", spec.path))?;
        key.set_raw_value(&spec.name, &raw).map_err(|error| {
            format!(
                "写入注册表值 [{}] {} 失败：{error}",
                spec.path, spec.name
            )
        })
    }

    pub(super) fn revert_registry_backup(backup: &RegistryBackup) -> Result<(), String> {
        let hive = open_hive(&backup.hive)?;
        if !backup.existed {
            match hive.open_subkey_with_flags(&backup.path, KEY_SET_VALUE) {
                Ok(key) => match key.delete_value(&backup.name) {
                    Ok(()) => Ok(()),
                    Err(error) if error.kind() == ErrorKind::NotFound => Ok(()),
                    Err(error) => Err(format!(
                        "删除注册表值 [{}] {} 失败：{error}",
                        backup.path, backup.name
                    )),
                },
                Err(error) if error.kind() == ErrorKind::NotFound => Ok(()),
                Err(error) => Err(format!(
                    "打开注册表键 [{}] 以删除值失败：{error}",
                    backup.path
                )),
            }
        } else {
            let reg_type = backup
                .reg_type
                .as_deref()
                .ok_or_else(|| "快照缺少原始注册表类型。".to_string())?;
            let previous_value = backup
                .previous_value
                .as_deref()
                .ok_or_else(|| "快照缺少原始注册表值。".to_string())?;
            let raw = restored_reg_value(reg_type, previous_value)?;
            let (key, _) = hive.create_subkey(&backup.path).map_err(|error| {
                format!("打开注册表键 [{}] 以恢复值失败：{error}", backup.path)
            })?;
            key.set_raw_value(&backup.name, &raw).map_err(|error| {
                format!(
                    "恢复注册表值 [{}] {} 失败：{error}",
                    backup.path, backup.name
                )
            })
        }
    }

    pub(super) fn backup_service(spec: &ServiceActionSpec) -> Result<ServiceBackup, String> {
        validate_service_name(&spec.name)?;
        let previous_start_type = query_service_start_type(&spec.name)?;
        Ok(ServiceBackup {
            name: spec.name.clone(),
            previous_start_type,
        })
    }

    pub(super) fn apply_service(spec: &ServiceActionSpec) -> Result<(), String> {
        validate_service_name(&spec.name)?;
        let Some(canonical) = parse_service_start_type_name(&spec.start_type) else {
            return Err(format!("不支持的服务启动类型：{}", spec.start_type));
        };
        let start_type = match canonical {
            "auto" => SERVICE_AUTO_START.0,
            "demand" => SERVICE_DEMAND_START.0,
            "disabled" => SERVICE_DISABLED.0,
            _ => return Err(format!("不支持的服务启动类型：{}", spec.start_type)),
        };
        change_service_start_type(&spec.name, start_type)
    }

    pub(super) fn revert_service(backup: &ServiceBackup) -> Result<(), String> {
        validate_service_name(&backup.name)?;
        change_service_start_type(&backup.name, backup.previous_start_type)
    }

    pub(super) fn create_system_restore_point(description: &str) -> Result<(), String> {
        let mut description_units = [0u16; 256];
        for (slot, unit) in description_units
            .iter_mut()
            .take(255)
            .zip(description.encode_utf16())
        {
            *slot = unit;
        }
        let begin = RESTOREPOINTINFOW {
            dwEventType: BEGIN_SYSTEM_CHANGE,
            dwRestorePtType: MODIFY_SETTINGS,
            llSequenceNumber: 0,
            szDescription: description_units,
        };
        let mut status = STATEMGRSTATUS::default();
        let begin_ok = unsafe { SRSetRestorePointW(&begin, &mut status) };
        if !begin_ok.as_bool() {
            let code = unsafe { windows::Win32::Foundation::GetLastError() };
            return Err(format!(
                "SRSetRestorePointW 失败（Win32 错误 {}）",
                code.0
            ));
        }

        let mut end = RESTOREPOINTINFOW::default();
        end.dwEventType = END_SYSTEM_CHANGE;
        end.dwRestorePtType = MODIFY_SETTINGS;
        end.llSequenceNumber = status.llSequenceNumber;
        let mut end_status = STATEMGRSTATUS::default();
        let end_ok = unsafe { SRSetRestorePointW(&end, &mut end_status) };
        if !end_ok.as_bool() {
            let code = unsafe { windows::Win32::Foundation::GetLastError() };
            return Err(format!(
                "结束系统还原点事务失败（Win32 错误 {}）",
                code.0
            ));
        }
        Ok(())
    }

    fn target_reg_value(spec: &RegistryActionSpec) -> Result<RegValue, String> {
        match spec.value_type.trim().to_ascii_lowercase().as_str() {
            "dword" => {
                let value = parse_dword_value(&spec.value)?;
                Ok(RegValue {
                    bytes: value.to_le_bytes().to_vec(),
                    vtype: REG_DWORD,
                })
            }
            "string" => {
                let value = parse_string_value(&spec.value)?;
                Ok(RegValue {
                    bytes: encode_utf16_z(value),
                    vtype: REG_SZ,
                })
            }
            "expand_string" => {
                let value = parse_string_value(&spec.value)?;
                Ok(RegValue {
                    bytes: encode_utf16_z(value),
                    vtype: REG_EXPAND_SZ,
                })
            }
            other => Err(format!("不支持的注册表值类型：{other}")),
        }
    }

    fn restored_reg_value(reg_type_name: &str, previous_value: &str) -> Result<RegValue, String> {
        let vtype = reg_type_from_name(reg_type_name)
            .ok_or_else(|| format!("未知的原始注册表类型：{reg_type_name}"))?;
        let bytes = if vtype == REG_DWORD {
            let value = previous_value
                .trim()
                .parse::<u32>()
                .map_err(|_| format!("无法解析原始 REG_DWORD 值：{previous_value}"))?;
            value.to_le_bytes().to_vec()
        } else if vtype == REG_SZ || vtype == REG_EXPAND_SZ {
            encode_utf16_z(previous_value)
        } else if vtype == REG_QWORD {
            let value = previous_value
                .trim()
                .parse::<u64>()
                .map_err(|_| format!("无法解析原始 REG_QWORD 值：{previous_value}"))?;
            value.to_le_bytes().to_vec()
        } else {
            hex_to_bytes(previous_value)?
        };
        Ok(RegValue { bytes, vtype })
    }

    fn encode_backup_value(raw: &RegValue) -> Result<(String, String), String> {
        let type_name = reg_type_name(raw.vtype.clone()).to_string();
        let value = if raw.vtype == REG_DWORD {
            if raw.bytes.len() < 4 {
                return Err("REG_DWORD 数据长度不足。".to_string());
            }
            let value = u32::from_le_bytes([
                raw.bytes[0],
                raw.bytes[1],
                raw.bytes[2],
                raw.bytes[3],
            ]);
            value.to_string()
        } else if raw.vtype == REG_SZ || raw.vtype == REG_EXPAND_SZ {
            decode_utf16_string(&raw.bytes)
        } else if raw.vtype == REG_QWORD {
            if raw.bytes.len() < 8 {
                return Err("REG_QWORD 数据长度不足。".to_string());
            }
            let mut bytes = [0u8; 8];
            bytes.copy_from_slice(&raw.bytes[..8]);
            u64::from_le_bytes(bytes).to_string()
        } else {
            bytes_to_hex(&raw.bytes)
        };
        Ok((type_name, value))
    }

    fn reg_type_name(reg_type: RegType) -> &'static str {
        match reg_type {
            REG_NONE => "REG_NONE",
            REG_SZ => "REG_SZ",
            REG_EXPAND_SZ => "REG_EXPAND_SZ",
            REG_BINARY => "REG_BINARY",
            REG_DWORD => "REG_DWORD",
            REG_DWORD_BIG_ENDIAN => "REG_DWORD_BIG_ENDIAN",
            REG_LINK => "REG_LINK",
            REG_MULTI_SZ => "REG_MULTI_SZ",
            REG_RESOURCE_LIST => "REG_RESOURCE_LIST",
            REG_FULL_RESOURCE_DESCRIPTOR => "REG_FULL_RESOURCE_DESCRIPTOR",
            REG_RESOURCE_REQUIREMENTS_LIST => "REG_RESOURCE_REQUIREMENTS_LIST",
            REG_QWORD => "REG_QWORD",
        }
    }

    fn reg_type_from_name(name: &str) -> Option<RegType> {
        match name.trim().to_ascii_uppercase().as_str() {
            "REG_NONE" => Some(REG_NONE),
            "REG_SZ" => Some(REG_SZ),
            "REG_EXPAND_SZ" => Some(REG_EXPAND_SZ),
            "REG_BINARY" => Some(REG_BINARY),
            "REG_DWORD" => Some(REG_DWORD),
            "REG_DWORD_BIG_ENDIAN" => Some(REG_DWORD_BIG_ENDIAN),
            "REG_LINK" => Some(REG_LINK),
            "REG_MULTI_SZ" => Some(REG_MULTI_SZ),
            "REG_RESOURCE_LIST" => Some(REG_RESOURCE_LIST),
            "REG_FULL_RESOURCE_DESCRIPTOR" => Some(REG_FULL_RESOURCE_DESCRIPTOR),
            "REG_RESOURCE_REQUIREMENTS_LIST" => Some(REG_RESOURCE_REQUIREMENTS_LIST),
            "REG_QWORD" => Some(REG_QWORD),
            _ => None,
        }
    }

    fn encode_utf16_z(text: &str) -> Vec<u8> {
        let mut units: Vec<u16> = text.encode_utf16().collect();
        units.push(0);
        units
            .into_iter()
            .flat_map(|unit| unit.to_le_bytes())
            .collect()
    }

    fn decode_utf16_string(bytes: &[u8]) -> String {
        let units: Vec<u16> = bytes
            .chunks_exact(2)
            .map(|chunk| u16::from_le_bytes([chunk[0], chunk[1]]))
            .collect();
        let mut text = String::from_utf16_lossy(&units);
        while text.ends_with('\0') {
            text.pop();
        }
        text
    }

    fn bytes_to_hex(bytes: &[u8]) -> String {
        const HEX: &[u8; 16] = b"0123456789abcdef";
        let mut output = String::with_capacity(bytes.len() * 2);
        for byte in bytes {
            output.push(HEX[(byte >> 4) as usize] as char);
            output.push(HEX[(byte & 0x0f) as usize] as char);
        }
        output
    }

    fn hex_to_bytes(text: &str) -> Result<Vec<u8>, String> {
        let trimmed = text.trim();
        if trimmed.len() % 2 != 0 {
            return Err("原始二进制注册表值的十六进制长度无效。".to_string());
        }
        let bytes = trimmed.as_bytes();
        let mut output = Vec::with_capacity(bytes.len() / 2);
        for pair in bytes.chunks_exact(2) {
            let high = hex_nibble(pair[0])
                .ok_or_else(|| "原始二进制注册表值包含无效的十六进制字符。".to_string())?;
            let low = hex_nibble(pair[1])
                .ok_or_else(|| "原始二进制注册表值包含无效的十六进制字符。".to_string())?;
            output.push((high << 4) | low);
        }
        Ok(output)
    }

    fn hex_nibble(byte: u8) -> Option<u8> {
        match byte {
            b'0'..=b'9' => Some(byte - b'0'),
            b'a'..=b'f' => Some(byte - b'a' + 10),
            b'A'..=b'F' => Some(byte - b'A' + 10),
            _ => None,
        }
    }

    struct ScHandle(SC_HANDLE);

    impl ScHandle {
        fn open_manager(access: u32) -> Result<Self, String> {
            unsafe { OpenSCManagerW(PCWSTR::null(), PCWSTR::null(), access) }
                .map(Self)
                .map_err(|error| format!("无法连接服务控制管理器（需要管理员权限）：{error}"))
        }

        fn open_service(manager: &Self, name: &str, access: u32) -> Result<Self, String> {
            let wide = to_wide(name);
            unsafe { OpenServiceW(manager.0, PCWSTR::from_raw(wide.as_ptr()), access) }
                .map(Self)
                .map_err(|error| format!("无法打开服务 {name}：{error}"))
        }
    }

    impl Drop for ScHandle {
        fn drop(&mut self) {
            unsafe {
                let _ = CloseServiceHandle(self.0);
            }
        }
    }

    fn query_service_start_type(name: &str) -> Result<u32, String> {
        let manager = ScHandle::open_manager(SC_MANAGER_CONNECT)?;
        let service = ScHandle::open_service(&manager, name, SERVICE_QUERY_CONFIG)?;
        let mut needed: u32 = 0;
        let first = unsafe { QueryServiceConfigW(service.0, None, 0, &mut needed) };
        if needed == 0 {
            let detail = first
                .err()
                .map(|error| error.to_string())
                .unwrap_or_else(|| "未知错误".to_string());
            return Err(format!("查询服务 {name} 配置失败：{detail}"));
        }

        let word_count = ((needed as usize) + 7) / 8;
        let mut buffer: Vec<u64> = vec![0; word_count.max(1)];
        let result = unsafe {
            QueryServiceConfigW(
                service.0,
                Some(buffer.as_mut_ptr() as *mut QUERY_SERVICE_CONFIGW),
                needed,
                &mut needed,
            )
        };
        result.map_err(|error| format!("查询服务 {name} 配置失败：{error}"))?;
        let config = unsafe { *(buffer.as_ptr() as *const QUERY_SERVICE_CONFIGW) };
        Ok(config.dwStartType.0)
    }

    fn change_service_start_type(name: &str, start_type: u32) -> Result<(), String> {
        let manager = ScHandle::open_manager(SC_MANAGER_CONNECT)?;
        let service = ScHandle::open_service(&manager, name, SERVICE_CHANGE_CONFIG)?;
        unsafe {
            ChangeServiceConfigW(
                service.0,
                ENUM_SERVICE_TYPE(SERVICE_NO_CHANGE),
                SERVICE_START_TYPE(start_type),
                SERVICE_ERROR(SERVICE_NO_CHANGE),
                PCWSTR::null(),
                PCWSTR::null(),
                None,
                PCWSTR::null(),
                PCWSTR::null(),
                PCWSTR::null(),
                PCWSTR::null(),
            )
        }
        .map_err(|error| format!("修改服务 {name} 启动类型失败：{error}"))
    }

    fn to_wide(text: &str) -> Vec<u16> {
        text.encode_utf16().chain(std::iter::once(0)).collect()
    }
}

#[cfg(not(target_os = "windows"))]
mod platform {
    use crate::models::{
        RegistryActionSpec, RegistryBackup, ServiceActionSpec, ServiceBackup,
    };

    fn unsupported<T>() -> Result<T, String> {
        Err("此操作仅支持 Windows 系统。".to_string())
    }

    pub(super) fn backup_registry_value(
        _spec: &RegistryActionSpec,
    ) -> Result<RegistryBackup, String> {
        unsupported()
    }

    pub(super) fn apply_registry_value(_spec: &RegistryActionSpec) -> Result<(), String> {
        unsupported()
    }

    pub(super) fn revert_registry_backup(_backup: &RegistryBackup) -> Result<(), String> {
        unsupported()
    }

    pub(super) fn backup_service(_spec: &ServiceActionSpec) -> Result<ServiceBackup, String> {
        unsupported()
    }

    pub(super) fn apply_service(_spec: &ServiceActionSpec) -> Result<(), String> {
        unsupported()
    }

    pub(super) fn revert_service(_backup: &ServiceBackup) -> Result<(), String> {
        unsupported()
    }

    pub(super) fn create_system_restore_point(_description: &str) -> Result<(), String> {
        unsupported()
    }
}

use platform::{
    apply_registry_value, apply_service, backup_registry_value, backup_service,
    create_system_restore_point, revert_registry_backup, revert_service,
};

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{RegistryActionSpec, ServiceActionSpec};

    #[test]
    fn timestamp_format_matches_utc_iso8601() {
        assert_eq!(format_unix_timestamp(0), "1970-01-01T00:00:00Z");
        assert_eq!(format_unix_timestamp(1_700_000_000), "2023-11-14T22:13:20Z");
    }

    #[test]
    fn tweak_plan_deserializes_untagged_items() {
        let json = r#"{
            "snapshotId": "snap-test-1",
            "label": "测试计划",
            "createRestorePoint": true,
            "items": [
                {
                    "hive": "HKCU",
                    "path": "Software\\WinKit\\Test",
                    "name": "Enabled",
                    "valueType": "dword",
                    "value": 1
                },
                {
                    "name": "DiagTrack",
                    "startType": "disabled"
                }
            ]
        }"#;
        let plan: TweakPlan = serde_json::from_str(json).unwrap();
        assert_eq!(plan.snapshot_id, "snap-test-1");
        assert_eq!(plan.label, "测试计划");
        assert!(plan.create_restore_point);
        assert_eq!(plan.items.len(), 2);
        assert!(matches!(plan.items[0], TweakAction::Registry(_)));
        assert!(matches!(plan.items[1], TweakAction::Service(_)));
    }

    #[test]
    fn elevation_detection_covers_hkcu_hklm_and_services() {
        let hkcu_plan = TweakPlan {
            snapshot_id: "snap-1".to_string(),
            label: "HKCU".to_string(),
            create_restore_point: false,
            items: vec![TweakAction::Registry(RegistryActionSpec {
                hive: "HKCU".to_string(),
                path: "Software\\WinKit\\Test".to_string(),
                name: "Enabled".to_string(),
                value_type: "dword".to_string(),
                value: serde_json::json!(1),
            })],
        };
        assert!(!plan_requires_elevation(&hkcu_plan));

        let hklm_plan = TweakPlan {
            snapshot_id: "snap-2".to_string(),
            label: "HKLM".to_string(),
            create_restore_point: false,
            items: vec![TweakAction::Registry(RegistryActionSpec {
                hive: "HKLM".to_string(),
                path: "SOFTWARE\\WinKit\\Test".to_string(),
                name: "Enabled".to_string(),
                value_type: "dword".to_string(),
                value: serde_json::json!(1),
            })],
        };
        assert!(plan_requires_elevation(&hklm_plan));

        let service_plan = TweakPlan {
            snapshot_id: "snap-3".to_string(),
            label: "Service".to_string(),
            create_restore_point: false,
            items: vec![TweakAction::Service(ServiceActionSpec {
                name: "DiagTrack".to_string(),
                start_type: "disabled".to_string(),
            })],
        };
        assert!(plan_requires_elevation(&service_plan));
    }

    #[test]
    fn plan_validation_rejects_invalid_values() {
        let bad_start_type = TweakPlan {
            snapshot_id: "snap-4".to_string(),
            label: "bad".to_string(),
            create_restore_point: false,
            items: vec![TweakAction::Service(ServiceActionSpec {
                name: "DiagTrack".to_string(),
                start_type: "automatic".to_string(),
            })],
        };
        assert!(validate_plan(&bad_start_type).is_err());

        let bad_dword = TweakPlan {
            snapshot_id: "snap-5".to_string(),
            label: "bad".to_string(),
            create_restore_point: false,
            items: vec![TweakAction::Registry(RegistryActionSpec {
                hive: "HKCU".to_string(),
                path: "Software\\WinKit\\Test".to_string(),
                name: "Enabled".to_string(),
                value_type: "dword".to_string(),
                value: serde_json::json!(-1),
            })],
        };
        assert!(validate_plan(&bad_dword).is_err());
    }
}
