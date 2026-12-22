use crate::models::{ActionResult, ThemePresetRequest};

#[cfg(target_os = "windows")]
pub fn apply_theme_preset(req: &ThemePresetRequest) -> ActionResult {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let is_light = if req.theme_mode == "light" { 1u32 } else { 0u32 };

    if let Ok((key, _)) =
        hkcu.create_subkey("Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize")
    {
        let _ = key.set_value("AppsUseLightTheme", &is_light);
        let _ = key.set_value("SystemUsesLightTheme", &is_light);
    }

    if let Ok((adv, _)) =
        hkcu.create_subkey("Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced")
    {
        let align: u32 = if req.taskbar_align == "left" { 0 } else { 1 };
        let _ = adv.set_value("TaskbarAl", &align);
    }

    if let Ok((search, _)) =
        hkcu.create_subkey("Software\\Microsoft\\Windows\\CurrentVersion\\Search")
    {
        let mode: u32 = if req.show_search { 2 } else { 0 };
        let _ = search.set_value("SearchboxTaskbarMode", &mode);
    }

    broadcast_theme_change();
    notify_shell_assoc_changed();

    ActionResult {
        ok: true,
        message: format!("已应用桌面风格预设（{}），部分任务栏变化可刷新资源管理器后完整生效。", req.id),
        snapshot_id: None,
        restart_scope: Some("explorer".to_string()),
    }
}

#[cfg(not(target_os = "windows"))]
pub fn apply_theme_preset(req: &ThemePresetRequest) -> ActionResult {
    ActionResult {
        ok: true,
        message: format!("模拟应用风格预设：{}", req.id),
        snapshot_id: None,
        restart_scope: Some("none".to_string()),
    }
}

#[cfg(target_os = "windows")]
pub fn restore_default_appearance() -> ActionResult {
    let default_req = ThemePresetRequest {
        id: "windows-default".to_string(),
        theme_mode: "light".to_string(),
        accent_hex: None,
        taskbar_align: "center".to_string(),
        show_search: true,
        show_widgets: true,
    };
    let mut res = apply_theme_preset(&default_req);
    res.message = "已恢复 Windows 11 默认主题与任务栏外观。".to_string();
    res
}

#[cfg(not(target_os = "windows"))]
pub fn restore_default_appearance() -> ActionResult {
    ActionResult {
        ok: true,
        message: "模拟恢复 Windows 11 默认外观。".to_string(),
        snapshot_id: None,
        restart_scope: Some("none".to_string()),
    }
}

#[cfg(target_os = "windows")]
pub fn broadcast_theme_change() {
    use windows::core::w;
    use windows::Win32::Foundation::{LPARAM, WPARAM};
    use windows::Win32::UI::WindowsAndMessaging::{
        SendMessageTimeoutW, HWND_BROADCAST, SMTO_ABORTIFHUNG, WM_SETTINGCHANGE,
    };

    let mut result: usize = 0;
    let param = w!("ImmersiveColorSet");
    unsafe {
        let _ = SendMessageTimeoutW(
            HWND_BROADCAST,
            WM_SETTINGCHANGE,
            WPARAM(0),
            LPARAM(param.as_ptr() as isize),
            SMTO_ABORTIFHUNG,
            5000,
            Some(&mut result),
        );
    }
}

#[cfg(target_os = "windows")]
pub fn notify_shell_assoc_changed() {
    use windows::Win32::UI::Shell::{SHChangeNotify, SHCNE_ASSOCCHANGED, SHCNF_IDLIST};

    unsafe {
        SHChangeNotify(
            SHCNE_ASSOCCHANGED,
            SHCNF_IDLIST,
            None,
            None,
        );
    }
}
