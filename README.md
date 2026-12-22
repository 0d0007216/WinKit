# WinKit

**English** · [简体中文](README.zh-CN.md)

[![Platform: Windows 11](https://img.shields.io/badge/Platform-Windows%2011%20(21H2~25H2)-0078D4.svg)](#supported-os)
[![Tech: Tauri 2](https://img.shields.io/badge/Built%20with-Tauri%202-24C8DB.svg)](https://tauri.app/)
[![License: LicenseRef-MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-orange.svg)](LICENSE)

> An all-in-one, beginner-friendly **Windows 11** optimization, clean app provisioning, and desktop beautification utility built with **Tauri 2 (Rust + React/TypeScript)**.

## Key Features

- **Zero-UAC Health Check**: Reads OS build, display refresh rate (flags 60Hz defaults on high-refresh monitors), disk space & SSD/HDD type, battery presence, SMBIOS memory speed (XMP/EXPO hint), BitLocker status, and activation state—all without admin prompts.
- **Data-Driven & Fully Reversible Tweaks**: Every tweak lives transparently in `config/tweaks.json` with plain-language explanations, risk badges, Win11 build gates, and snapshot-backed undo (distinguishing `Absent` values from existing typed registry values).
- **Windows 11 24H2/25H2 Guardrails**: Uses policy bypasses for `UCPD.sys`-protected `TaskbarDa`, handles standalone `Microsoft.Copilot` AppX, uses the exact `AllowRecallEnablement` key, detects patched classic context menu behavior, and strictly excludes destructive myths (deleting WinSxS, `/ResetBase`, disabling pagefile, removing Store).
- **Desktop Style Presets & Live Preview**: 6 curated presets with an interactive mini-desktop preview and one-click restore to default Windows appearance.
- **Curated Winget App Hub**: Installs clean, ad-free utilities solely via Microsoft Winget or official sources—no bundling, no third-party repacks.

## Supported OS

- **Windows 11** (`21H2` Build `22000`, `22H2` `22621`, `23H2` `22631`, `24H2` `26100`, `25H2` `26200+`)

## Safety & Transparency

- **Zero ads · Zero bundling · Zero telemetry**
- Main UI runs as `asInvoker`; privileged writes are executed via a small, auditable `winkit-helper` binary in a single batched UAC prompt.
- Prefers native Rust Win32 APIs (`winreg` / `windows`) over shell-script concatenation.

## License (`MITNC-1.0`)

WinKit is released under the **MIT + NO CLAUDE License (MITNC-1.0)** (`LicenseRef-MITNC-1.0`).

- This is a **source-available license (not OSI-approved)** that grants MIT-like permissions to individuals, teams, and commercial organizations alike—**excluding** Anthropic, PBC and its crawlers, models, and related entities as defined in Section 2 of [LICENSE](LICENSE).
- All third-party libraries and external tools installed via Winget remain under their respective original licenses; see [NOTICE](NOTICE).

## Development

```powershell
pnpm install
pnpm validate:config
pnpm dev
pnpm tauri dev
```
