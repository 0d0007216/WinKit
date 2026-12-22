## 这次 PR 改了什么？

- [ ] 新增 / 修改优化规则（`config/tweaks.json`）
- [ ] 新增 / 修改应用目录（`config/apps.json`）
- [ ] 新增 / 修改优化预设或桌面风格（`config/presets.json`）
- [ ] 新增 / 修改避坑说明（`config/myths.json`）
- [ ] 修改 Schema / 校验脚本 / 文档 / 工作流

> 提示：只改 JSON 就能贡献规则或应用，详细步骤见 [CONTRIBUTING.md](../../CONTRIBUTING.md)。

## 变更内容

- 新增或修改的规则 / 应用 / 预设 ID：
- 对应的 Windows 11 版本（21H2 / 22H2 / 23H2 / 24H2 / 25H2）：
- 大白话说明（为什么值得加、用户会感受到什么变化）：
- 参考来源（微软官方文档、Winget 包页面或项目仓库链接）：

## 安全自查（请逐项确认）

- [ ] 我确认所有文案都是清晰、友好的简体中文，没有照搬晦涩术语。
- [ ] 我没有加入破坏性操作：没有手删 WinSxS、没有 DISM `/ResetBase`、没有关闭分页文件、没有永久关闭 Windows 更新、没有移除 Defender。
- [ ] 我没有移除 Microsoft Store、VCLibs、UI.Xaml、ShellExperienceHost 等关键系统组件。
- [ ] 我没有收录 ModernFlyouts、DropIt、第三方火绒改版或破解 / 捆绑软件。
- [ ] 我填写了准确的 `minBuild`（以及必要时的 `maxBuild`）和版本注意事项。
- [ ] 如果修改了 CLSID、Recall、Copilot、小组件等敏感项，我已核对官方行为与 Win11 版本差异。
- [ ] 我已在本地运行 `node scripts/validate-config.mjs`，结果为 0 个错误。
- [ ] 我只修改了与本次贡献相关的文件，没有改动无关的源码、许可证或文档。

## 本地校验结果

```text
（把 node scripts/validate-config.mjs 的完整输出粘贴到这里）
```

## 截图 / 补充说明（可选）

<!-- 如果规则涉及界面变化，可以附上修改前后的截图；如果是新应用，可以附上 Winget 安装命令验证结果。 -->
