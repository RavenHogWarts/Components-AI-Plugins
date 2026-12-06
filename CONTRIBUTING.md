# 贡献指南 / Contributing

感谢你对 Components AI Plugins 的兴趣！本仓库是面向 Obsidian Components（xdb）的社区 AI 插件集合，任何形式的贡献（Issue、PR、文档改进、翻译）都欢迎。

## 开始之前

- 本仓库是**非官方**社区项目，与 Obsidian / Obsidian Components 无关联；请勿向上游提交本仓库插件的问题。
- 提交 Issue 前先搜索是否已有相同报告；提需求请说明使用场景而不仅是实现方式。
- 行为准则见 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

## 开发环境

```bash
git clone https://github.com/RavenHogWarts/Components-AI-Plugins.git
cd Components-AI-Plugins
pnpm install
cp .env.example .env          # 填入你的 VAULT_ROOT（Obsidian 库根目录）
pnpm new my-plugin 显示名 描述   # 新建插件（脚手架）
pnpm --filter my-plugin deploy   # 类型检查 + 构建 + 部署到 <VAULT_ROOT>/.agents/plugins/
```

要求 Node >= 20、pnpm >= 10。详细的工程结构、API 速查、构建铁律与踩坑录都在 [AGENTS.md](AGENTS.md)，**提交代码前请务必阅读**——它同样适用于人类贡献者。

## 代码规范速览

- **构建**：统一走 `scripts/build-kit.mjs`；`@obsidian-components/ai-api` 必须保持 external，其余依赖随插件打包。
- **设置界面**：使用 `ai-plugin-kit` 的 `SettingsSection / SettingItem / SettingText …`，不要手写 DOM；改动即时生效，不放保存按钮。
- **生命周期**：`onResolving` 初始化，`onDisposing` 必须释放所有自有订阅 / 定时器 / footer 注册。
- **注释**：只写 Why 与契约，不写修复史；`pnpm lint` 通过。
- **新增第三方依赖**：优先MIT/ISC 等宽松许可证；其许可证全文会在构建时自动写入 `dist/xdb-ai/THIRD-PARTY-LICENSES.txt` 并随 zip 分发，无需手工维护；若引入带非宽松许可证的资产（字体、动画、图片），请在 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) 登记。

## 提交与 PR

- 提交信息遵循 Conventional Commits（`feat(scope): …` / `fix(scope): …` / `docs:` / `chore:` / `build:` / `refactor:`），scope 用插件名。
- 一个 PR 只做一件事；新插件请同时补齐 `plugin.json`（`id`/`name`/`version`/`authors`/`license`、`translations` 与更新声明，格式见 AGENTS.md §3）与 README 描述，运行 `pnpm docs:readme` 更新插件列表。
- PR 提交前自查（见 PR 模板）：`pnpm lint`、`pnpm --filter <name> typecheck`、`pnpm --filter <name> deploy` 成功；在应用内实际触发一次核心功能，并确认禁用后资源释放、重载后功能恢复。

## 发版（维护者）

发版由 CI 自动完成，贡献者无需操作：合并到 `main` 后维护者打 tag `<name>-v<version>` 并逐个推送，`release.yml` 会构建 zip、创建 GitHub Release 并更新 README。细节见 README「发版 / 打包发布」。

## 许可证

提交 PR 即表示你同意自己的贡献以 [MIT 许可证](LICENSE) 授权。请不要提交未经授权的第三方代码或素材。
