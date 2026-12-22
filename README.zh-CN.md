# WinKit

[English](README.md) · **简体中文**

[![Platform: Windows 11](https://img.shields.io/badge/Platform-Windows%2011%20(21H2~25H2)-0078D4.svg)](#支持系统)
[![Tech: Tauri 2](https://img.shields.io/badge/Built%20with-Tauri%202-24C8DB.svg)](https://tauri.app/)
[![License: LicenseRef-MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-orange.svg)](LICENSE)

> 面向 **Windows 11 新机小白**的一站式开源工具：**零术语体检 · 安全可逆优化 · 纯净软件装机 · 桌面风格预设美化**。

---

## 核心特性

- **零弹窗新机体检**：启动即免管理员读取 OS Build、刷新率（提醒 60Hz → 高刷）、C/D 盘与 SSD/HDD、台式机/笔记本电池、内存实际频率（XMP/EXPO 提醒）、BitLocker 状态与激活状态。
- **数据驱动、全可逆优化引擎**：每条规则在 `config/tweaks.json` 中完全透明声明，标注 **风险等级、适用 Win11 Build、大白话收益与技术细节**。执行前自动落盘快照（区分“原本不存在”与原值类型），支持单项撤销与一键全部还原。
- **内置 24H2/25H2 避坑防护**：自动处理 `UCPD.sys` 小组件策略绕过、独立 AppX 版 Copilot、`AllowRecallEnablement` 正确键名、经典右键补丁失效检测，并**硬编码拒绝**手删 WinSxS、`/ResetBase`、禁分页文件、删 Microsoft Store 等高危“网传负优化”。
- **桌面风格预设与实时预览**：内置 6 套小白友好预设（极简纯净、毛玻璃透明、护眼办公、赛博霓虹、类 macOS、二次元氛围），支持实时迷你桌面预览与“恢复 Windows 原生外观”。
- **Winget 三层精选装机市场**：仅通过微软官方 Winget / 官方源调用安装无广告工具（QuickLook、LocalSend、EarTrumpet、Twinkle Tray、WizTree、PixPin、NanaZip、PowerToys 等），绝不捆绑、绝不内置第三方破解提取版。

## 支持系统

- **Windows 11 全版本**（21H2 `22000` / 22H2 `22621` / 23H2 `22631` / 24H2 `26100` / 25H2 `26200+`）
- 暂不支持 Windows 10（刻意专注 Win11 以保持规则精简可靠）

## 安全与透明承诺

- **零广告 · 零捆绑 · 零闭源遥测**
- 主程序默认以普通权限（`asInvoker`）运行；仅在执行系统修改时通过独立小型 `winkit-helper` 一次性请求 UAC 授权
- 优先使用原生 Rust Win32 API（`winreg` / `windows`），避免盲目拼接 PowerShell / `reg.exe` 脚本

## 协议说明 (`MITNC-1.0`)

本项目本体采用 **`MIT + NO CLAUDE License (MITNC-1.0)`**（SPDX: `LicenseRef-MITNC-1.0`）。

- **坦诚说明**：`MITNC-1.0` **不是 OSI 认证的传统开源协议**（属于 Source-Available 协议），但对绝大多数个人、团队、学术机构与商业公司保留接近 MIT 的使用、修改、分发与商用自由；仅明确排除 Anthropic, PBC 及其关联方、爬虫、模型与评估管线（详见 [LICENSE](LICENSE)）。
- 第三方依赖库及外部推荐软件各自保留其原始许可协议，详见 [NOTICE](NOTICE)。

## 本地开发

```powershell
pnpm install
pnpm validate:config   # 校验 config/*.json 与 schemas/*.schema.json
pnpm dev               # 启动前端预览
pnpm tauri dev         # 启动完整 Tauri 2 桌面应用（需先安装 Rust 与 MSVC C++ Build Tools）
```
