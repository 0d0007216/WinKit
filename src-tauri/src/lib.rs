pub mod executor;
pub mod models;
pub mod native_theme;
pub mod snapshot;
pub mod sysinfo_win11;

use models::{
    ActionResult, SnapshotEntry, SystemHealth, ThemePresetRequest, TweakAction, TweakDetectRule,
    TweakDetectionResult, TweakPlan,
};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

#[tauri::command]
fn get_system_health() -> SystemHealth {
    sysinfo_win11::collect_system_health()
}

#[tauri::command]
fn get_snapshots() -> Vec<SnapshotEntry> {
    snapshot::list_snapshots()
}

#[tauri::command]
fn detect_tweaks(rules: Option<Vec<TweakDetectRule>>) -> Vec<TweakDetectionResult> {
    let Some(rule_list) = rules else {
        return Vec::new();
    };
    let health = sysinfo_win11::collect_system_health();
    evaluate_detect_rules(&rule_list, health.os_build, check_action_applied)
}

fn evaluate_detect_rules<F>(
    rules: &[TweakDetectRule],
    current_build: u32,
    mut check_applied: F,
) -> Vec<TweakDetectionResult>
where
    F: FnMut(&TweakAction) -> Option<bool>,
{
    rules
        .iter()
        .map(|rule| {
            if let Some(min_build) = rule.min_build {
                if current_build > 0 && current_build < min_build {
                    return TweakDetectionResult {
                        id: rule.id.clone(),
                        applied: false,
                        supported: false,
                        block_reason: Some(format!("需要 Windows 11 Build {min_build} 或更高版本")),
                    };
                }
            }
            if let Some(max_build) = rule.max_build {
                if current_build > 0 && current_build > max_build {
                    return TweakDetectionResult {
                        id: rule.id.clone(),
                        applied: false,
                        supported: false,
                        block_reason: Some(format!("仅适用于 Windows 11 Build {max_build} 及更早版本")),
                    };
                }
            }

            if rule.items.is_empty() {
                return TweakDetectionResult {
                    id: rule.id.clone(),
                    applied: false,
                    supported: true,
                    block_reason: None,
                };
            }

            let mut checked_any = false;
            let mut all_applied = true;
            for item in &rule.items {
                match check_applied(item) {
                    Some(true) => {
                        checked_any = true;
                    }
                    Some(false) => {
                        checked_any = true;
                        all_applied = false;
                        break;
                    }
                    None => {}
                }
            }

            TweakDetectionResult {
                id: rule.id.clone(),
                applied: checked_any && all_applied,
                supported: true,
                block_reason: None,
            }
        })
        .collect()
}

#[cfg(target_os = "windows")]
fn check_action_applied(action: &TweakAction) -> Option<bool> {
    use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ};
    use winreg::RegKey;

    match action {
        TweakAction::Registry(spec) => {
            let root = match spec.hive.trim().to_ascii_uppercase().as_str() {
                "HKCU" | "HKEY_CURRENT_USER" => RegKey::predef(HKEY_CURRENT_USER),
                "HKLM" | "HKEY_LOCAL_MACHINE" => RegKey::predef(HKEY_LOCAL_MACHINE),
                _ => return None,
            };
            let key = root.open_subkey_with_flags(&spec.path, KEY_READ).ok()?;
            match spec.value_type.trim().to_ascii_lowercase().as_str() {
                "dword" => {
                    let expected = spec.value.as_u64().or_else(|| {
                        spec.value.as_str().and_then(|s| {
                            if let Some(hex) = s.strip_prefix("0x").or_else(|| s.strip_prefix("0X")) {
                                u64::from_str_radix(hex, 16).ok()
                            } else {
                                s.parse::<u64>().ok()
                            }
                        })
                    })? as u32;
                    let actual: u32 = key.get_value(&spec.name).ok()?;
                    Some(actual == expected)
                }
                "string" | "expand_string" => {
                    let expected = spec.value.as_str()?;
                    let actual: String = key.get_value(&spec.name).ok()?;
                    Some(actual == expected)
                }
                _ => None,
            }
        }
        TweakAction::Service(_) => None,
    }
}

#[cfg(not(target_os = "windows"))]
fn check_action_applied(_action: &TweakAction) -> Option<bool> {
    None
}

#[tauri::command]
fn create_restore_point(label: String) -> serde_json::Value {
    let entry = SnapshotEntry {
        id: uuid::Uuid::new_v4().to_string(),
        created_at: executor::now_iso8601_utc(),
        label,
        item_count: 0,
        restored: false,
        changes: Vec::new(),
        service_changes: Vec::new(),
    };
    let _ = snapshot::save_snapshot_atomic(&entry);
    let snapshots = snapshot::list_snapshots();
    serde_json::json!({
        "snapshot": entry,
        "snapshots": snapshots
    })
}

#[tauri::command]
fn apply_theme_preset(preset: ThemePresetRequest) -> ActionResult {
    native_theme::apply_theme_preset(&preset)
}

#[tauri::command]
fn restore_default_appearance() -> ActionResult {
    native_theme::restore_default_appearance()
}

#[tauri::command]
fn revert_snapshot(snapshot_id: String) -> ActionResult {
    let Some((path, mut entry)) = snapshot::find_snapshot(&snapshot_id) else {
        return action_failure(
            Some(snapshot_id.clone()),
            format!("未找到快照 {snapshot_id}，可能已被移除。"),
        );
    };
    if entry.restored {
        return ActionResult {
            ok: true,
            message: format!("快照 {snapshot_id} 已经回滚过，无需重复操作。"),
            snapshot_id: Some(snapshot_id),
            restart_scope: Some("none".to_string()),
        };
    }

    if !executor::snapshot_requires_elevation(&entry) {
        // HKCU-only snapshots can be restored in-process without a UAC prompt.
        return executor::revert_snapshot_entry(&mut entry, Some(&path));
    }

    let result = (|| -> Result<ActionResult, String> {
        let helper = locate_helper()?;
        let result_path = temp_result_path("winkit-revert-result");
        let args = vec![
            "--revert".to_string(),
            path.to_string_lossy().into_owned(),
        ];
        invoke_helper(&helper, &args, &result_path)
    })();

    match result {
        Ok(action) => action,
        Err(message) => action_failure(Some(snapshot_id), message),
    }
}

#[tauri::command]
fn apply_tweak_plan(plan: TweakPlan) -> ActionResult {
    if !executor::plan_requires_elevation(&plan) {
        return executor::execute_plan(&plan);
    }

    match apply_plan_via_helper(&plan) {
        Ok(result) => result,
        Err(message) => action_failure(None, message),
    }
}

fn apply_plan_via_helper(plan: &TweakPlan) -> Result<ActionResult, String> {
    let helper = locate_helper()?;
    let plan_json =
        serde_json::to_string_pretty(plan).map_err(|e| format!("无法序列化优化计划：{e}"))?;
    let plan_path = std::env::temp_dir().join(format!(
        "winkit-plan-{}.json",
        uuid::Uuid::new_v4()
    ));
    let result_path = temp_result_path("winkit-apply-result");
    fs::write(&plan_path, plan_json)
        .map_err(|e| format!("无法写入临时优化计划文件：{e}"))?;

    let args = vec![
        "--apply".to_string(),
        plan_path.to_string_lossy().into_owned(),
    ];
    let outcome = invoke_helper(&helper, &args, &result_path);
    let _ = fs::remove_file(&plan_path);
    outcome
}

#[tauri::command]
fn install_winget_app(winget_id: String) -> ActionResult {
    if !is_valid_winget_id(&winget_id) {
        return action_failure(
            None,
            format!(
                "无效的 Winget 包 ID：{winget_id}。包 ID 只能包含字母、数字、点、下划线和连字符。"
            ),
        );
    }
    install_winget_package(&winget_id)
}

fn is_valid_winget_id(winget_id: &str) -> bool {
    !winget_id.is_empty()
        && winget_id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b'-'))
}

#[cfg(target_os = "windows")]
fn install_winget_package(winget_id: &str) -> ActionResult {
    use std::os::windows::process::CommandExt;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let mut command = Command::new("winget");
    command.args([
        "install",
        "--id",
        winget_id,
        "-e",
        "--accept-source-agreements",
        "--accept-package-agreements",
    ]);
    command.creation_flags(CREATE_NO_WINDOW);

    match command.output() {
        Ok(output) => {
            if output.status.success() {
                ActionResult {
                    ok: true,
                    message: format!("已通过 Winget 安装 {winget_id}。"),
                    snapshot_id: None,
                    restart_scope: Some("none".to_string()),
                }
            } else {
                let code = output
                    .status
                    .code()
                    .map(|value| value.to_string())
                    .unwrap_or_else(|| "未知".to_string());
                let detail = summarize_winget_output(&output.stdout, &output.stderr);
                action_failure(
                    None,
                    format!("Winget 安装 {winget_id} 失败（退出码 {code}）：{detail}"),
                )
            }
        }
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => action_failure(
            None,
            "未找到 winget 命令，请先通过 Microsoft Store 安装或更新 App Installer。".to_string(),
        ),
        Err(error) => action_failure(
            None,
            format!("无法启动 winget 安装 {winget_id}：{error}"),
        ),
    }
}

#[cfg(not(target_os = "windows"))]
fn install_winget_package(_winget_id: &str) -> ActionResult {
    action_failure(None, "Winget 安装仅在 Windows 上可用。".to_string())
}

#[cfg(target_os = "windows")]
fn summarize_winget_output(stdout: &[u8], stderr: &[u8]) -> String {
    let stderr_text = String::from_utf8_lossy(stderr);
    let stdout_text = String::from_utf8_lossy(stdout);
    let chosen = if !stderr_text.trim().is_empty() {
        stderr_text.trim()
    } else {
        stdout_text.trim()
    };
    if chosen.is_empty() {
        return "Winget 未提供错误信息。".to_string();
    }
    let summary: String = chosen.chars().take(400).collect();
    if chosen.chars().count() > 400 {
        format!("{summary}…")
    } else {
        summary
    }
}

fn action_failure(snapshot_id: Option<String>, message: String) -> ActionResult {
    ActionResult {
        ok: false,
        message,
        snapshot_id,
        restart_scope: Some("none".to_string()),
    }
}

fn temp_result_path(prefix: &str) -> PathBuf {
    std::env::temp_dir().join(format!("{prefix}-{}.json", uuid::Uuid::new_v4()))
}

fn locate_helper() -> Result<PathBuf, String> {
    let exe = std::env::current_exe()
        .map_err(|error| format!("无法定位 winkit 主程序路径：{error}"))?;
    let helper = exe.with_file_name(format!(
        "winkit-helper{}",
        std::env::consts::EXE_SUFFIX
    ));
    if !helper.is_file() {
        return Err(format!(
            "未找到 winkit-helper 可执行文件：{}（请确保它与 winkit 位于同一目录）。",
            helper.display()
        ));
    }
    Ok(helper)
}

fn invoke_helper(
    helper: &Path,
    args: &[String],
    result_path: &Path,
) -> Result<ActionResult, String> {
    let mut full_args = args.to_vec();
    full_args.push("--result".to_string());
    full_args.push(result_path.to_string_lossy().into_owned());
    let parameters = build_helper_parameters(&full_args);

    let exit_code = launch_helper_elevated(helper, &parameters)?;
    let result_raw = fs::read_to_string(result_path).ok();
    let _ = fs::remove_file(result_path);

    if let Some(raw) = result_raw {
        match serde_json::from_str::<ActionResult>(raw.trim_start_matches('\u{feff}')) {
            Ok(result) => return Ok(result),
            Err(error) => {
                return Err(format!("无法解析 winkit-helper 返回结果：{error}"));
            }
        }
    }

    match exit_code {
        Some(0) => Ok(ActionResult {
            ok: true,
            message: "winkit-helper 已成功完成操作。".to_string(),
            snapshot_id: None,
            restart_scope: Some("none".to_string()),
        }),
        Some(code) => Err(format!(
            "winkit-helper 执行失败（退出码 {code}），且未返回结构化结果。"
        )),
        None => Ok(ActionResult {
            ok: false,
            message: "winkit-helper 已启动，但无法等待其完成。".to_string(),
            snapshot_id: None,
            restart_scope: Some("none".to_string()),
        }),
    }
}

fn build_helper_parameters(args: &[String]) -> String {
    args.iter()
        .map(|arg| quote_windows_arg(arg))
        .collect::<Vec<_>>()
        .join(" ")
}

fn quote_windows_arg(arg: &str) -> String {
    if arg.is_empty() {
        return "\"\"".to_string();
    }
    let needs_quotes = arg
        .chars()
        .any(|ch| matches!(ch, ' ' | '\t' | '"' | '\n' | '\r'));
    if !needs_quotes {
        return arg.to_string();
    }

    let mut quoted = String::with_capacity(arg.len() + 2);
    quoted.push('"');
    let mut backslashes = 0usize;
    for ch in arg.chars() {
        match ch {
            '\\' => backslashes += 1,
            '"' => {
                quoted.extend(std::iter::repeat('\\').take(backslashes * 2 + 1));
                quoted.push('"');
                backslashes = 0;
            }
            _ => {
                quoted.extend(std::iter::repeat('\\').take(backslashes));
                quoted.push(ch);
                backslashes = 0;
            }
        }
    }
    quoted.extend(std::iter::repeat('\\').take(backslashes * 2));
    quoted.push('"');
    quoted
}

#[cfg(target_os = "windows")]
fn launch_helper_elevated(helper: &Path, parameters: &str) -> Result<Option<u32>, String> {
    use std::mem::size_of;
    use std::os::windows::ffi::OsStrExt;
    use windows::core::{w, PCWSTR};
    use windows::Win32::Foundation::{CloseHandle, HWND, WAIT_OBJECT_0};
    use windows::Win32::System::Threading::{GetExitCodeProcess, WaitForSingleObject, INFINITE};
    use windows::Win32::UI::Shell::{ShellExecuteExW, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW};
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    let file_wide: Vec<u16> = helper
        .as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let params_wide: Vec<u16> = parameters
        .encode_utf16()
        .chain(std::iter::once(0))
        .collect();

    let mut info = SHELLEXECUTEINFOW::default();
    info.cbSize = size_of::<SHELLEXECUTEINFOW>() as u32;
    info.fMask = SEE_MASK_NOCLOSEPROCESS;
    info.hwnd = HWND::default();
    info.lpVerb = w!("runas");
    info.lpFile = PCWSTR::from_raw(file_wide.as_ptr());
    info.lpParameters = PCWSTR::from_raw(params_wide.as_ptr());
    info.lpDirectory = PCWSTR::null();
    info.nShow = SW_SHOWNORMAL.0;

    unsafe { ShellExecuteExW(&mut info) }
        .map_err(|error| format!("启动 winkit-helper 失败（可能取消了 UAC 授权）：{error}"))?;

    if info.hProcess.is_invalid() {
        return Ok(None);
    }

    let wait_result = unsafe { WaitForSingleObject(info.hProcess, INFINITE) };
    if wait_result != WAIT_OBJECT_0 {
        unsafe {
            let _ = CloseHandle(info.hProcess);
        }
        return Err(format!(
            "等待 winkit-helper 结束失败（等待结果 {}）。",
            wait_result.0
        ));
    }

    let mut exit_code: u32 = 1;
    let exit_result = unsafe { GetExitCodeProcess(info.hProcess, &mut exit_code) };
    unsafe {
        let _ = CloseHandle(info.hProcess);
    }
    exit_result.map_err(|error| format!("读取 winkit-helper 退出码失败：{error}"))?;
    Ok(Some(exit_code))
}

#[cfg(not(target_os = "windows"))]
fn launch_helper_elevated(_helper: &Path, _parameters: &str) -> Result<Option<u32>, String> {
    Err("winkit-helper 提权仅支持 Windows 平台。".to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            #[cfg(target_os = "windows")]
            {
                use tauri::Manager;
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window_vibrancy::apply_mica(&window, None);
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_system_health,
            get_snapshots,
            detect_tweaks,
            create_restore_point,
            apply_theme_preset,
            restore_default_appearance,
            revert_snapshot,
            apply_tweak_plan,
            install_winget_app
        ])
        .run(tauri::generate_context!())
        .expect("error while running WinKit");
}

#[cfg(test)]
mod tests {
    use super::{evaluate_detect_rules, is_valid_winget_id, quote_windows_arg};
    use crate::models::{
        RegistryActionSpec, ServiceActionSpec, ThemePresetRequest, TweakAction, TweakDetectRule,
        TweakPlan,
    };

    #[test]
    fn winget_id_accepts_expected_packages() {
        for id in [
            "Microsoft.PowerToys",
            "QL-Win.QuickLook",
            "xanderfrangos.twinkletray",
            "Vendor_App-1.a",
        ] {
            assert!(is_valid_winget_id(id), "{id} should be valid");
        }
    }

    #[test]
    fn winget_id_rejects_shell_metacharacters() {
        for id in [
            "",
            "Microsoft.PowerToys; rm -rf /",
            "a b",
            "a/b",
            "a\\b",
            "a&b",
            "a|b",
            "a\"b",
            "a'b",
            "a$(whoami)",
            "a\nb",
            "包.名",
        ] {
            assert!(!is_valid_winget_id(id), "{id:?} should be rejected");
        }
    }

    #[test]
    fn quote_windows_arg_handles_spaces_and_quotes() {
        assert_eq!(quote_windows_arg(""), "\"\"");
        assert_eq!(quote_windows_arg("--apply"), "--apply");
        assert_eq!(
            quote_windows_arg(r"C:\Program Files\WinKit\plan.json"),
            "\"C:\\Program Files\\WinKit\\plan.json\""
        );
        assert_eq!(quote_windows_arg("say \"hi\""), "\"say \\\"hi\\\"\"");
    }

    #[test]
    fn evaluate_detect_rules_respects_build_bounds_and_checks() {
        let reg_action = TweakAction::Registry(RegistryActionSpec {
            hive: "HKCU".to_string(),
            path: r"Software\Example".to_string(),
            name: "Flag".to_string(),
            value_type: "dword".to_string(),
            value: serde_json::json!(1),
        });
        let rules = vec![
            TweakDetectRule {
                id: "too-new".to_string(),
                min_build: Some(26100),
                max_build: None,
                items: vec![reg_action.clone()],
            },
            TweakDetectRule {
                id: "too-old".to_string(),
                min_build: None,
                max_build: Some(22000),
                items: vec![reg_action.clone()],
            },
            TweakDetectRule {
                id: "applied-rule".to_string(),
                min_build: Some(22000),
                max_build: None,
                items: vec![reg_action.clone()],
            },
            TweakDetectRule {
                id: "guide-only".to_string(),
                min_build: None,
                max_build: None,
                items: Vec::new(),
            },
        ];

        let results = evaluate_detect_rules(&rules, 22631, |action| match action {
            TweakAction::Registry(_) => Some(true),
            TweakAction::Service(_) => None,
        });

        assert_eq!(results.len(), 4);
        assert!(!results[0].supported);
        assert!(results[0].block_reason.is_some());
        assert!(!results[1].supported);
        assert!(results[2].supported);
        assert!(results[2].applied);
        assert!(results[3].supported);
        assert!(!results[3].applied);
    }

    #[test]
    fn tweak_plan_and_theme_preset_deserialize_camel_case_payloads() {
        let plan_json = r#"{
            "snapshotId": "snap-1",
            "label": "小白安心优化",
            "createRestorePoint": true,
            "items": [
                {
                    "hive": "HKLM",
                    "path": "SOFTWARE\\Policies\\Microsoft\\Windows\\CloudContent",
                    "name": "DisableWindowsConsumerFeatures",
                    "valueType": "dword",
                    "value": 1
                },
                {
                    "name": "DiagTrack",
                    "startType": "disabled"
                }
            ]
        }"#;
        let plan: TweakPlan = serde_json::from_str(plan_json).expect("plan should parse");
        assert_eq!(plan.snapshot_id, "snap-1");
        assert!(plan.create_restore_point);
        assert_eq!(plan.items.len(), 2);
        assert!(matches!(plan.items[1], TweakAction::Service(ServiceActionSpec { .. })));

        let preset_json = r##"{
            "id": "lume-liquid-glass",
            "themeMode": "dark",
            "accentHex": "#8B6FE8",
            "taskbarAlign": "center",
            "showSearch": false,
            "showWidgets": true
        }"##;
        let preset: ThemePresetRequest =
            serde_json::from_str(preset_json).expect("preset should parse");
        assert_eq!(preset.id, "lume-liquid-glass");
        assert_eq!(preset.theme_mode, "dark");
        assert_eq!(preset.accent_hex.as_deref(), Some("#8B6FE8"));
        assert!(!preset.show_search);
        assert!(preset.show_widgets);
    }
}
