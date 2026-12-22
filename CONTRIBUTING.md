# 参与贡献 WinKit

感谢你愿意一起把 WinKit 做得更好！🎉

WinKit 是一个**数据驱动**的 Windows 11 优化与装机工具：每一条优化规则、每一个推荐软件、每一套桌面风格都写在 `config/*.json` 里，谁都可以看懂、核对和修改。

**你不需要会 Rust 或前端**，只要会编辑 JSON，跑一条校验命令，就能提交一个高质量的 PR。

---

## 先记住四条底线

1. **只支持 Windows 11**：21H2（22000）、22H2（22621）、23H2（22631）、24H2（26100）、25H2（26200+）；不添加 Windows 10 专属规则。
2. **所有面向用户的文字都用友好的简体中文**：像给第一次用电脑的朋友解释一样，少用术语；必须写清楚「会改什么、有什么影响、怎么恢复」。
3. **绝不提交破坏性或不可逆的“负优化”**：
   - 不手动删除 WinSxS，不执行 `DISM /ResetBase`；
   - 不关闭分页文件，不永久关闭 Windows 更新，不移除或禁用 Microsoft Defender；
   - 不卸载 Microsoft Store、VCLibs、UI.Xaml、ShellExperienceHost 等关键系统组件；
   - 不强制修改 `PlatformAoAcOverride=0`，不迁移整个 `C:\Users`。
4. **只收录干净软件**：只推荐通过 Microsoft Winget 或官方渠道安装的软件；不收录 ModernFlyouts、DropIt、第三方火绒改版、破解版、捆绑安装包或来路不明的“优化大师”。

> 如果你不确定某条规则是否安全，欢迎先开 Issue 讨论，不要直接提交有风险的改动。

---

## 准备环境

- 一个 GitHub 账号
- 安装 [Git](https://git-scm.com/)
- 安装 [Node.js 24](https://nodejs.org/)（校验脚本零依赖，不需要 `npm install`）
- 一个顺手的文本编辑器（VS Code、Notepad++、记事本都可以）

Fork 本仓库并克隆到本地：

```powershell
git clone https://github.com/<你的用户名>/WinKit.git
cd WinKit
git checkout -b feat/my-new-rule
```

---

## 项目里的配置文件

| 文件 | 作用 | 校验脚本会检查什么 |
| --- | --- | --- |
| `config/tweaks.json` | 优化规则数据库（分类、风险、Build 限制、执行动作） | 唯一 ID、枚举、动作格式、Build 范围、安全护栏 |
| `config/apps.json` | 三层 Winget 精选应用目录（`essential` / `beautify` / `poweruser`） | 唯一 ID、`wingetId` 或 `url`、分层、禁用条目 |
| `config/presets.json` | 3 个优化预设 + 6 个桌面风格预设 | 预设 ID 完整、引用的规则 ID 和应用 ID 必须存在 |
| `config/myths.json` | 常见“负优化”谣言与安全替代方案 | 唯一 ID、必填字段、必备主题 |
| `schemas/*.schema.json` | 对应配置的 JSON Schema（draft 2020-12） | JSON 语法、`$ref`、`pattern` 是否合法、配置是否符合 Schema |

校验脚本是 `scripts/validate-config.mjs`，工作流 `.github/workflows/validate-config.yml` 会在 PR 时自动运行它。

---

## 如何新增一条优化规则

编辑 `config/tweaks.json`，在 `tweaks` 数组末尾添加一个对象。先看一个完整示例：

```json
{
  "id": "disable-example-promo",
  "title": "关闭示例推广内容",
  "summary": "用一句大白话说明用户能得到什么。",
  "detail": "再详细一点说明它改了什么、会影响什么、怎么恢复。",
  "category": "privacy",
  "riskLevel": "safe",
  "recommended": false,
  "restartScope": "explorer",
  "minBuild": 22621,
  "maxBuild": 22631,
  "actions": [
    {
      "type": "registry",
      "hive": "HKCU",
      "path": "Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced",
      "name": "ExampleValue",
      "valueType": "dword",
      "value": 0
    }
  ],
  "note": "仅适用于 22H2/23H2；如果界面异常，撤销即可。"
}
```

> 示例里的 `id`、`ExampleValue` 只作格式演示，请替换成真实且经过验证的规则。JSON 不支持注释，也不能有尾随逗号。

### 字段说明

- `id`：全局唯一，使用小写 kebab-case，例如 `disable-widgets-policy`。
- `title`：卡片标题，简短清楚。
- `summary`：一句话收益，适合新手快速判断要不要开。
- `detail`：详细解释改了什么、影响哪些功能、如何恢复。
- `category`：必须是以下 8 个分类之一：
  - `privacy` 隐私与广告
  - `explorer` 资源管理器与开始菜单
  - `taskbar` 任务栏
  - `performance` 性能与响应
  - `network` 网络与更新分发
  - `storage` 存储空间
  - `input` 输入与外设
  - `system` 系统与服务
- `riskLevel`：`safe`（放心开）、`moderate`（有一点影响，需要说明）、`advanced`（进阶用户使用）。
- `recommended`：是否适合放进默认推荐；不确定就填 `false`。
- `restartScope`：生效所需操作，`none` / `explorer` / `signout` / `reboot`。
- `minBuild`：最低支持的 Windows 11 Build，只能是 `22000`、`22621`、`22631`、`26100`、`26200` 之一。
- `maxBuild`（可选）：最高支持 Build；仅当规则在某版本后失效时才填，而且不能小于 `minBuild`。
- `note`（可选，但建议填写）：版本差异、注意事项、恢复方法。
- `actions`：至少 1 项，最多 16 项，每一项都是下面六种动作之一。

### 支持的动作类型

**1. `registry`：写入注册表值**

```json
{
  "type": "registry",
  "hive": "HKCU",
  "path": "Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced",
  "name": "ShowTaskViewButton",
  "valueType": "dword",
  "value": 0
}
```

- `hive`：`HKCU`、`HKLM`、`HKCR`。
- `path`：不要带根键前缀（不要写 `HKCU\`），也不要以下划线或斜杠开头。
- `name`：值名称；只有设置 CLSID 的 `InprocServer32` 默认值时才允许空字符串 `""`。
- `valueType` 与 `value` 必须匹配：
  - `dword` → 0 ~ 4294967295 的整数；
  - `string` / `expand_string` → 字符串；
  - `multi_string` → 非空字符串数组。
- 不允许操作 WinSxS、分页文件、Microsoft Defender、`TaskbarDa`、`SettingsPageVisibility` 等敏感目标。

**2. `service`：调整服务启动类型**

```json
{
  "type": "service",
  "name": "DiagTrack",
  "startup": "disabled",
  "stop": true
}
```

- `startup`：`automatic`、`manual`、`disabled`。
- `stop`（可选）：布尔值，表示是否顺便停止服务。
- 禁止禁用 `WinDefend`、`wscsvc`、`SecurityHealthService`、`mpssvc` 等安全或基础服务。

**3. `appx_remove`：移除商店应用包**

```json
{
  "type": "appx_remove",
  "package": "Microsoft.Copilot",
  "scope": "current_user"
}
```

- `scope`：`current_user` 或 `all_users`。
- 仅允许移除经过确认的普通应用包；**绝不**移除 Microsoft Store、VCLibs、UI.Xaml、App Installer、ShellExperienceHost。
- `Microsoft.Copilot` 是 24H2/25H2 独立版 Copilot，必须设置 `minBuild: 26100`。

**4. `power_setting`：电源与休眠设置**

```json
{
  "type": "power_setting",
  "setting": "hibernate",
  "value": "reduced"
}
```

- `setting` 目前只支持 `hibernate`。
- `value`：`on`、`reduced`、`off`。
- 涉及 `reduced` / `off` 的规则必须标记 `riskLevel: "moderate"`，并在说明里提醒笔记本 / 机械硬盘用户按需选择。

**5. `cmd_hint`：给用户的安全命令提示**

```json
{
  "type": "cmd_hint",
  "label": "刷新 DNS 缓存",
  "command": "ipconfig /flushdns",
  "requiresAdmin": false
}
```

- 只放安全、可解释的命令；校验器会拒绝包含 `/ResetBase`、WinSxS、分页文件、关闭 Defender、移除商店运行库等危险命令。
- 记得填写 `label`（中文按钮标题）和 `requiresAdmin`。

**6. `guide_url`：官方说明链接**

```json
{
  "type": "guide_url",
  "label": "查看微软 WindowsAI 策略说明（英文）",
  "url": "https://learn.microsoft.com/windows/client-management/mdm/policy-csp-windowsai"
}
```

- 只接受 `https://` 链接，优先使用微软官方文档或项目官方页面。

### 版本与准确性要求（重点）

提交前请对照微软官方文档或可靠资料核对注册表路径、值名称和值类型。以下几条是 WinKit 的硬性护栏，校验脚本会检查：

- **Copilot 分两套**：22H2/23H2 使用旧策略 `TurnOffWindowsCopilot=1` + `ShowCopilotButton=0`，必须 `minBuild: 22621`、`maxBuild: 22631`；24H2/25H2 改用 `appx_remove` 移除 `Microsoft.Copilot`，`minBuild: 26100`。
- **Recall**：在 `HKLM\SOFTWARE\Policies\Microsoft\Windows\WindowsAI` 写入 `AllowRecallEnablement=0` 和 `DisableAIDataAnalysis=1`，`minBuild: 26100`，并在 `note` 中说明只对 Copilot+ PC 有实际作用。
- **小组件**：用 `HKLM\SOFTWARE\Policies\Microsoft\Dsh\AllowNewsAndInterests=0`，不要直接改 `TaskbarDa`（24H2/25H2 的 `UCPD.sys` 会拦截）。
- **经典右键菜单**：CLSID `{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\InprocServer32`，并在 `note` 中注明 KB5132061 等更新对渲染引擎的影响。
- **图库 vs 主文件夹**：图库用 `{e88865ea-0e1c-4e20-9aa6-edcd0212c87c}`（`minBuild: 22631`）；主文件夹用 `{f874310e-b6b7-47dc-bc84-b9e6b38f5903}`，不要用 `SettingsPageVisibility` 去隐藏设置页。
- **开始菜单**：`Start_IrisRecommendations=0`、`Start_AccountNotifications=0`（`minBuild: 26100`）、`Start_TrackDocs=0`。
- **任务栏**：`TaskbarEndTask=1`、`TaskbarGlomLevel=2`（`minBuild: 22621`）、`TaskbarAl`、`SearchboxTaskbarMode`、`ShowTaskViewButton` 等。
- **中高风险项**：`SysMain` 必须标为 `moderate` 并提醒机械硬盘用户保留；休眠文件精简 / 关闭必须标为 `moderate`。

---

## 如何新增一个推荐应用

编辑 `config/apps.json`，在 `apps` 数组末尾添加对象：

```json
{
  "id": "example-tool",
  "tier": "essential",
  "name": "Example Tool",
  "summary": "用一句大白话说明这个软件能帮用户做什么。",
  "category": "文件效率",
  "openSource": true,
  "license": "MIT",
  "riskLevel": "safe",
  "wingetId": "ExamplePublisher.ExampleTool",
  "url": "https://github.com/example/example-tool",
  "note": "安装前需要注意什么、哪些人适合用、有没有替代方案。"
}
```

字段说明：

- `id`：全局唯一的小写 kebab-case ID，预设会通过它来引用应用。
- `tier`：三个分层之一：
  - `essential` 基础必装
  - `beautify` 桌面美化
  - `poweruser` 进阶玩家
- `wingetId`：必须是 Winget 仓库中真实存在的包 ID；可以先在本地验证：

```powershell
winget search --id ExamplePublisher.ExampleTool --exact
winget show --id ExamplePublisher.ExampleTool --exact
```

- 如果软件只有 Microsoft Store 或官网安装包、没有 Winget 包，可以省略 `wingetId`，但**必须**提供官方 `url`（`https://` 开头）。
- `openSource` 与 `license`：如实填写是否开源及许可证（如 `MIT`、`GPL-3.0`、`Apache-2.0`，闭源软件写「免费闭源软件（Freeware）」）。
- `riskLevel`：`safe` / `moderate` / `advanced`，会接管系统外壳或涉及硬件操作的工具请提高风险等级。
- `note`：中文提醒，包括兼容性、付费模式、是否会和系统功能冲突等。

**禁止收录**：ModernFlyouts（已停止维护，FluentFlyout 的 `note` 里已说明它被替代）、DropIt、第三方火绒改版、破解软件、带捆绑或广告的安装包。也不要只因为“网上推荐”就添加，必须确认官方来源。

添加后，可以在 `config/presets.json` 的桌面风格 `recommendedApps` 中引用这个新 ID（只能引用已存在的应用）。

---

## 如何调整优化预设或桌面风格

编辑 `config/presets.json`：

- `optimizationPresets` 固定为 3 个：`beginner-safe`、`gamer-smooth`、`office-focus`；每个预设的 `tweakIds` 只能引用 `config/tweaks.json` 中存在的规则 ID，且不能重复。
- `desktopStyles` 固定为 6 个：`minimal-clean`、`fluent-glass`、`eye-care-office`、`cyber-neon`、`macos-like`、`anime-vibe`；`recommendedApps` 只能引用 `config/apps.json` 中存在的应用 ID。
- 桌面风格字段约束：
  - `themeMode`：`light` / `dark` / `auto`
  - `accentHex`：`#RRGGBB` 格式，例如 `#60CDFF`
  - `taskbarAlign`：`center` / `left`
  - `taskbarStyle`：`transparent` / `acrylic` / `blur` / `solid`
  - `showSearch`、`showWidgets`：布尔值
  - `wallpaperHint` 与 `steps`：用友好的简体中文写清楚操作步骤
- 新增或删除优化规则时，请顺手检查引用它的预设是否仍然合理；校验脚本会拦下所有“引用了不存在的 ID”的情况。

---

## 如何补充避坑说明

编辑 `config/myths.json`，每条包含 `id`、`title`、`claim`（网传说法）、`truth`（真实原理）、`harm`（错误操作的危害）、`saferAlternative`（安全替代方案）和 `severity`（`dangerous` 或 `misleading`）。

不要只写“不要这样做”，要告诉新手**为什么**以及**应该怎么做**。

---

## 本地校验

改完 JSON 后，在仓库根目录运行：

```powershell
node scripts/validate-config.mjs
```

脚本是零依赖的，不需要先 `npm install`。校验通过时会输出类似：

```text
WinKit 配置校验器
Node.js v24.21.0 · Windows 11 (21H2 22000 / 22H2 22621 / 23H2 22631 / 24H2 26100 / 25H2 26200)

[OK]   config/tweaks.json — 51 条规则 / 8 个分类 / 5 个 Windows 11 版本
[OK]   config/apps.json — 28 个应用 / 3 个分层
[OK]   config/presets.json — 3 个优化预设 / 6 个桌面风格预设
[OK]   config/myths.json — 10 条避坑说明
[OK]   schemas/tweaks.schema.json — JSON Schema draft 2020-12
[OK]   schemas/apps.schema.json — JSON Schema draft 2020-12
[OK]   schemas/presets.schema.json — JSON Schema draft 2020-12
[OK]   schemas/myths.schema.json — JSON Schema draft 2020-12

校验结果: 4 个配置文件、4 个 Schema，0 个错误，0 个警告
[PASS] 全部校验通过
```

如果有问题，脚本会列出具体文件和字段路径（例如 `tweaks[12].actions[0].value`），修好后重新运行即可。常见报错：

- **JSON 语法错误**：多半是少了逗号、多了逗号或引号没闭合。
- **重复的 ID**：换一个唯一的小写 kebab-case ID。
- **引用不存在的 ID**：预设里的 `tweakIds` / `recommendedApps` 必须和对应数据库里的 ID 完全一致。
- **类型不符 / 不在允许列表中**：对照字段说明或对应 Schema 修改；例如 `dword` 的 `value` 必须是整数而不是字符串。
- **安全护栏报错**：说明规则触碰了禁止项或缺少必要说明（如版本限制、KB5132061 提示），请按报错修改，不要绕过校验。

> 只有新增动作类型或扩展字段时才需要修改 `schemas/*.schema.json`；普通新增规则和应用不需要动 Schema。

---

## 提交 Pull Request

```powershell
git add config/tweaks.json config/apps.json config/presets.json config/myths.json
git commit -m "feat(config): add xxx tweak / app"
git push origin feat/my-new-rule
```

然后在 GitHub 上向主仓库发起 PR，并填写自动出现的规则更新模板（`.github/PULL_REQUEST_TEMPLATE/rule-update.md`）。

CI 会自动运行 `.github/workflows/validate-config.yml`，执行 `node scripts/validate-config.mjs`。只有校验通过、并且维护者确认规则来源可靠后才会合并。

提交 PR 即表示你同意你的贡献按本仓库的 [LICENSE](LICENSE)（MITNC-1.0）发布；第三方应用仍归各自作者和原始许可证所有，WinKit 不会打包或重新分发它们。

---

## 维护者备忘：发布相关

普通贡献者不需要操作这两份工作流，了解即可：

- `.github/workflows/release.yml`：推送 `v*` 标签时，在 `windows-latest` 上使用 Tauri 2 + `tauri-apps/tauri-action` 构建 MSI、NSIS 安装包并上传独立可执行文件，自动创建草稿 Release。
- `.github/workflows/winget-publish.yml`：Release 正式发布（`published`）后，通过 `wingetcreate update --submit` 更新 Winget 清单。需要配置：
  - 仓库 Secret `WINGET_TOKEN`：具有 `public_repo` 权限的 GitHub PAT；
  - 仓库 Variable `WINGET_PACKAGE_ID`（可选，默认 `WinKit.WinKit`）：已存在的 Winget 包 ID。

再次感谢你的贡献，让我们一起把 Windows 11 折腾得既好看又安心！✨
