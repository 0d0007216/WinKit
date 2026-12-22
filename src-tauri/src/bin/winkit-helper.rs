//! Standalone elevated transaction executor for WinKit.
//! Runs only when explicitly invoked via ShellExecuteExW("runas") with a plan.json path,
//! writes an atomic pre-change snapshot before modifying the system, and exits cleanly.

use serde::Serialize;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use winkit_lib::models::ActionResult;

fn main() {
    let (mode, target, result_path) = match parse_args() {
        Ok(parsed) => parsed,
        Err(message) => {
            eprintln!("{message}");
            eprintln!(
                "Usage: winkit-helper --apply <plan.json> | --revert <snapshot.json> [--result <result.json>]"
            );
            std::process::exit(2);
        }
    };

    let result = run_operation(&mode, &target);
    if let Err(error) = write_result(result_path.as_deref(), &result) {
        eprintln!("{error}");
        std::process::exit(1);
    }

    if result.ok {
        println!("{}", result.message);
        std::process::exit(0);
    } else {
        eprintln!("{}", result.message);
        std::process::exit(1);
    }
}

fn parse_args() -> Result<(String, PathBuf, Option<PathBuf>), String> {
    let mut args = env::args().skip(1);
    let mut mode: Option<String> = None;
    let mut target: Option<PathBuf> = None;
    let mut result: Option<PathBuf> = None;

    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--apply" | "--revert" => {
                if mode.is_some() {
                    return Err("只能指定一个运行模式（--apply 或 --revert）。".to_string());
                }
                let value = args
                    .next()
                    .ok_or_else(|| format!("{arg} 缺少文件路径。"))?;
                mode = Some(arg);
                target = Some(PathBuf::from(value));
            }
            "--result" => {
                let value = args
                    .next()
                    .ok_or_else(|| "--result 缺少输出文件路径。".to_string())?;
                result = Some(PathBuf::from(value));
            }
            "--help" | "-h" => {
                return Err(
                    "用法：winkit-helper --apply <plan.json> 或 --revert <snapshot.json>，可附加 --result <result.json>。"
                        .to_string(),
                );
            }
            other => return Err(format!("未知参数：{other}")),
        }
    }

    let mode = mode.ok_or_else(|| "缺少 --apply 或 --revert 参数。".to_string())?;
    let target = target.ok_or_else(|| "缺少目标文件路径。".to_string())?;
    Ok((mode, target, result))
}

#[cfg(target_os = "windows")]
fn run_operation(mode: &str, target: &Path) -> ActionResult {
    match mode {
        "--apply" => apply_plan_file(target),
        "--revert" => revert_snapshot_file(target),
        other => failure(format!("不支持的运行模式：{other}")),
    }
}

#[cfg(target_os = "windows")]
fn apply_plan_file(path: &Path) -> ActionResult {
    let raw = match fs::read_to_string(path) {
        Ok(value) => value,
        Err(error) => return failure(format!("无法读取优化计划 {}：{error}", path.display())),
    };
    let plan = match serde_json::from_str::<winkit_lib::models::TweakPlan>(
        raw.trim_start_matches('\u{feff}'),
    ) {
        Ok(plan) => plan,
        Err(error) => return failure(format!("无法解析优化计划 {}：{error}", path.display())),
    };
    winkit_lib::executor::execute_plan(&plan)
}

#[cfg(target_os = "windows")]
fn revert_snapshot_file(path: &Path) -> ActionResult {
    let raw = match fs::read_to_string(path) {
        Ok(value) => value,
        Err(error) => return failure(format!("无法读取快照 {}：{error}", path.display())),
    };
    let mut entry = match serde_json::from_str::<winkit_lib::models::SnapshotEntry>(
        raw.trim_start_matches('\u{feff}'),
    ) {
        Ok(entry) => entry,
        Err(error) => return failure(format!("无法解析快照 {}：{error}", path.display())),
    };
    winkit_lib::executor::revert_snapshot_entry(&mut entry, Some(path))
}

#[cfg(not(target_os = "windows"))]
fn run_operation(_mode: &str, _target: &Path) -> ActionResult {
    failure("winkit-helper 仅支持 Windows 平台。".to_string())
}

fn failure(message: String) -> ActionResult {
    ActionResult {
        ok: false,
        message,
        snapshot_id: None,
        restart_scope: Some("none".to_string()),
    }
}

fn write_result(result_path: Option<&Path>, result: &ActionResult) -> Result<(), String> {
    let Some(path) = result_path else {
        return Ok(());
    };
    write_json_atomic(path, result)
}

fn write_json_atomic<T: Serialize>(path: &Path, value: &T) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent).map_err(|e| format!("无法创建结果目录：{e}"))?;
        }
    }
    let json = serde_json::to_string_pretty(value).map_err(|e| format!("无法序列化结果：{e}"))?;
    let tmp = path.with_extension("tmp");
    fs::write(&tmp, json).map_err(|e| format!("无法写入临时结果文件：{e}"))?;
    if let Err(error) = fs::rename(&tmp, path) {
        let _ = fs::remove_file(&tmp);
        return Err(format!("无法写入结果文件 {}：{error}", path.display()));
    }
    Ok(())
}
