use crate::models::{DiskSummary, SystemHealth};

#[cfg(target_os = "windows")]
pub fn collect_system_health() -> SystemHealth {
    use winreg::enums::HKEY_LOCAL_MACHINE;
    use winreg::RegKey;

    let (build, ubr, display_version, product_name) = read_os_version();
    let is_supported_win11 = build >= 22000;
    let os_name = if build >= 22000 {
        product_name.replace("Windows 10", "Windows 11")
    } else {
        product_name
    };

    let (current_refresh_hz, max_refresh_hz) = read_refresh_rates();
    let (is_laptop, battery_percent, is_charging) = read_power_status();
    let (memory_total_gb, memory_rated_mhz, memory_configured_mhz) = read_memory_info();
    let disks = read_basic_disks();

    // Lightweight non-admin checks for BitLocker & activation can be expanded via Shell/WMI.
    let bitlocker_status = {
        let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
        let fve = hklm.open_subkey("SYSTEM\\CurrentControlSet\\Control\\BitLocker");
        if fve.is_ok() {
            "unknown".to_string()
        } else {
            "off".to_string()
        }
    };

    SystemHealth {
        os_name,
        os_display_version: display_version,
        os_build: build,
        os_ubr: ubr,
        is_supported_win11,
        current_refresh_hz,
        max_refresh_hz,
        is_laptop,
        battery_percent,
        is_charging,
        memory_total_gb,
        memory_rated_mhz,
        memory_configured_mhz,
        bitlocker_status,
        activation_status: "unknown".to_string(),
        disks,
    }
}

#[cfg(not(target_os = "windows"))]
pub fn collect_system_health() -> SystemHealth {
    SystemHealth {
        os_name: "Windows 11 (Dev)".to_string(),
        os_display_version: "24H2".to_string(),
        os_build: 26100,
        os_ubr: 1,
        is_supported_win11: true,
        current_refresh_hz: 60,
        max_refresh_hz: 144,
        is_laptop: true,
        battery_percent: Some(85),
        is_charging: Some(true),
        memory_total_gb: 16.0,
        memory_rated_mhz: Some(5600),
        memory_configured_mhz: Some(4800),
        bitlocker_status: "unknown".to_string(),
        activation_status: "unknown".to_string(),
        disks: vec![DiskSummary {
            letter: "C:".to_string(),
            total_gb: 512,
            free_gb: 240,
            media_type: "SSD".to_string(),
        }],
    }
}

#[cfg(target_os = "windows")]
fn read_os_version() -> (u32, u32, String, String) {
    use winreg::enums::HKEY_LOCAL_MACHINE;
    use winreg::RegKey;

    let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
    let key = hklm.open_subkey("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion");
    if let Ok(k) = key {
        let build_str: String = k.get_value("CurrentBuildNumber").unwrap_or_default();
        let build: u32 = build_str.parse().unwrap_or(0);
        let ubr: u32 = k.get_value("UBR").unwrap_or(0);
        let display_version: String = k
            .get_value("DisplayVersion")
            .unwrap_or_else(|_| "Unknown".to_string());
        let product_name: String = k
            .get_value("ProductName")
            .unwrap_or_else(|_| "Windows 11".to_string());
        (build, ubr, display_version, product_name)
    } else {
        (0, 0, "Unknown".to_string(), "Windows".to_string())
    }
}

#[cfg(target_os = "windows")]
fn read_refresh_rates() -> (u32, u32) {
    use std::mem::size_of;
    use windows::core::PCWSTR;
    use windows::Win32::Graphics::Gdi::{
        EnumDisplaySettingsW, DEVMODEW, ENUM_CURRENT_SETTINGS, ENUM_DISPLAY_SETTINGS_MODE,
    };

    let mut current_dm = DEVMODEW::default();
    current_dm.dmSize = size_of::<DEVMODEW>() as u16;
    let current = unsafe {
        if EnumDisplaySettingsW(PCWSTR::null(), ENUM_CURRENT_SETTINGS, &mut current_dm).as_bool() {
            current_dm.dmDisplayFrequency
        } else {
            60
        }
    };

    let mut max_hz = current;
    let mut mode_idx: u32 = 0;
    loop {
        let mut dm = DEVMODEW::default();
        dm.dmSize = size_of::<DEVMODEW>() as u16;
        let ok = unsafe {
            EnumDisplaySettingsW(
                PCWSTR::null(),
                ENUM_DISPLAY_SETTINGS_MODE(mode_idx),
                &mut dm,
            )
            .as_bool()
        };
        if !ok {
            break;
        }
        if dm.dmPelsWidth == current_dm.dmPelsWidth
            && dm.dmPelsHeight == current_dm.dmPelsHeight
            && dm.dmDisplayFrequency > max_hz
        {
            max_hz = dm.dmDisplayFrequency;
        }
        mode_idx += 1;
    }

    (current, max_hz)
}

#[cfg(target_os = "windows")]
fn read_power_status() -> (bool, Option<u8>, Option<bool>) {
    use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};

    let mut status = SYSTEM_POWER_STATUS::default();
    let ok = unsafe { GetSystemPowerStatus(&mut status).is_ok() };
    if !ok {
        return (false, None, None);
    }
    let no_battery = (status.BatteryFlag & 128) != 0;
    if no_battery {
        return (false, None, None);
    }
    let pct = if status.BatteryLifePercent <= 100 {
        Some(status.BatteryLifePercent)
    } else {
        None
    };
    let charging = if status.ACLineStatus == 1 {
        Some(true)
    } else if status.ACLineStatus == 0 {
        Some(false)
    } else {
        None
    };
    (true, pct, charging)
}

#[cfg(target_os = "windows")]
fn read_memory_info() -> (f64, Option<u16>, Option<u16>) {
    use std::mem::size_of;
    use windows::Win32::System::SystemInformation::{
        GetSystemFirmwareTable, GlobalMemoryStatusEx, FIRMWARE_TABLE_PROVIDER, MEMORYSTATUSEX,
    };

    let mut mem = MEMORYSTATUSEX::default();
    mem.dwLength = size_of::<MEMORYSTATUSEX>() as u32;
    let total_gb = unsafe {
        if GlobalMemoryStatusEx(&mut mem).is_ok() {
            (mem.ullTotalPhys as f64 / (1024.0 * 1024.0 * 1024.0) * 10.0).round() / 10.0
        } else {
            0.0
        }
    };

    let provider = FIRMWARE_TABLE_PROVIDER(u32::from_be_bytes(*b"RSMB"));
    let size = unsafe { GetSystemFirmwareTable(provider, 0, None) };
    if size < 8 {
        return (total_gb, None, None);
    }
    let mut buf = vec![0u8; size as usize];
    let written = unsafe { GetSystemFirmwareTable(provider, 0, Some(&mut buf)) };
    if written < 8 {
        return (total_gb, None, None);
    }

    let mut offset: usize = 8; // skip RawSMBIOSData header
    let mut rated: Option<u16> = None;
    let mut configured: Option<u16> = None;
    while offset + 4 <= buf.len() {
        let kind = buf[offset];
        let length = buf[offset + 1] as usize;
        if kind == 127 || length < 4 || offset + length > buf.len() {
            break;
        }
        if kind == 17 && length >= 0x17 {
            let speed = u16::from_le_bytes([buf[offset + 0x15], buf[offset + 0x16]]);
            if speed > 0 && speed < 65535 {
                rated = Some(rated.map_or(speed, |v| v.max(speed)));
            }
            if length >= 0x22 {
                let cfg = u16::from_le_bytes([buf[offset + 0x20], buf[offset + 0x21]]);
                if cfg > 0 && cfg < 65535 {
                    configured = Some(configured.map_or(cfg, |v| v.max(cfg)));
                }
            }
        }
        let mut next = offset + length;
        while next + 1 < buf.len() && !(buf[next] == 0 && buf[next + 1] == 0) {
            next += 1;
        }
        offset = next + 2;
    }

    (total_gb, rated, configured)
}

#[cfg(target_os = "windows")]
fn read_basic_disks() -> Vec<DiskSummary> {
    use windows::core::PCWSTR;
    use windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;

    let mut result = Vec::new();
    for letter in ['C', 'D', 'E'] {
        let root_str = format!("{letter}:\\\0");
        let root_utf16: Vec<u16> = root_str.encode_utf16().collect();
        let mut free_avail: u64 = 0;
        let mut total_bytes: u64 = 0;
        let mut total_free: u64 = 0;
        let ok = unsafe {
            GetDiskFreeSpaceExW(
                PCWSTR(root_utf16.as_ptr()),
                Some(&mut free_avail),
                Some(&mut total_bytes),
                Some(&mut total_free),
            )
            .is_ok()
        };
        if ok && total_bytes > 0 {
            result.push(DiskSummary {
                letter: format!("{letter}:"),
                total_gb: total_bytes / (1024 * 1024 * 1024),
                free_gb: total_free / (1024 * 1024 * 1024),
                media_type: "Unknown".to_string(),
            });
        }
    }
    result
}
