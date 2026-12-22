# 更新日志（Changelog）

本文件记录 WinKit 各个版本的公开更新内容。

## [0.1.0] - 2026-12-22

首个公开预览版本，面向 Windows 11 全版本（21H2–25H2）新机小白的一站式开荒、优化、Winget 装机与桌面美化工具。

### 新增功能
- **免管理员新机体检**：自动读取系统版本（21H2–25H2）、显示器当前/最高刷新率、内存频率、磁盘空间、激活状态与笔记本电池健康度，无需提权即可查看。
- **54 条纯 Windows 11 优化规则**：涵盖隐私与广告、资源管理器与开始菜单、任务栏、性能与响应、网络、存储空间、输入与外设、系统与服务 8 大分类；包含 24H2/25H2 适配规则（Recall 策略、独立 Copilot AppX、防预装推广回潮）。
- **原子快照与一键回滚**：写入前自动保存原始注册表/服务状态（精确区分「值原本不存在」与「原值为空/0」），支持按需提权（`winkit-helper`）及在安全中心一键回滚。
- **30 款精选应用与 Winget 安装**：按基础必装、桌面美化、进阶玩家分层推荐，严格校验 Winget 包 ID，不包含第三方 GPL/AGPL 源码（如 Lume Desktop 等仅通过官方链接或 Winget 引用）。
- **3 套优化预设 + 7 套桌面风格预设**：内置「小白安心优化」「游戏流畅优先」「办公专注模式」以及包含「液态玻璃 · 灵动桌面」在内的 7 套桌面风格，支持纯 CSS 实时预览。
- **避坑辟谣与无人值守配置生成器**：内置 10 条常见误区辟谣与 `autounattend.xml` 生成器。
- **开源协议**：采用 `MIT + NO CLAUDE License (MITNC-1.0 / LicenseRef-MITNC-1.0)`。

### 修复与改进
- 修复 `src-tauri/tauri.conf.json` 未声明 `bundle.icon` 导致 Windows MSI / NSIS 安装包构建失败的问题（`Couldn't find a .ico icon`）。
- 新增 `src/lib/configAdapter.ts`，将前端 `src/lib/winkitApi.ts` 接入真实 `config/*.json` 规则库，并与 Rust 后端命令参数（`detect_tweaks`、`apply_tweak_plan`、`install_winget_app`、`apply_theme_preset`）完全对齐。
- 补齐后端 `detect_tweaks` 规则检测框架与前后端单元测试。
