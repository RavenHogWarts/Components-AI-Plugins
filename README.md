# Components AI Plugins

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![GitHub Release](https://img.shields.io/github/v/release/RavenHogWarts/Components-AI-Plugins?sort=semver&label=Release)](https://github.com/RavenHogWarts/Components-AI-Plugins/releases)

Obsidian Components AI 插件开发工作区：TypeScript 源码 → esbuild 编译（CJS）→ 部署脚本复制到目标库 `.agents/plugins/`。

> 非官方社区项目，与 Obsidian 及 Obsidian Components（xdb）无关联。

## 安装（使用者）

1. 在 [Releases](https://github.com/RavenHogWarts/Components-AI-Plugins/releases) 下载所需插件的 `<id>-v<version>.zip`（列表见文末「已发布插件」）。
2. 解压到 Obsidian 库的 `<VAULT_ROOT>/.agents/plugins/`，得到 `.agents/plugins/<id>/{plugin.json, xdb-ai/main.js, …}`（`<id>` 即压缩包根目录名，如 `ai-usage`）。
3. 在应用的 AI 设置 → 插件中启用。升级：用新 zip 覆盖同名目录后重载，或安装「RavenHogWarts 插件更新器」一键更新。

> **更新器 ≤ v0.1.2 的用户需手动升级一次**：应用改用清单 `id` 作为插件身份后，旧版更新器按显示名查找发布包，会一直显示「已是最新」。请下载 `ravenhogwarts-plugin-updater-v0.2.0.zip`，覆盖到 `.agents/plugins/ravenhogwarts-plugin-updater/` 后在 AI 设置里重载该插件。

## 环境

- Node >= 20，pnpm >= 10（本机：Node 24 / pnpm 12）
- 目标库路径在根目录 `.env`（参考 `.env.example`）：

```ini
VAULT_ROOT=E:\WorkSpace\Obsidian\Scriptorium
```

## 目录结构

```text
plugins/<name>/        插件工程（只放业务代码，共享内容在 kit）
packages/ai-plugin-kit 共享包：设置 UI 体系/设置存储/弹层/轮询存储/格式化/视图挂载
vendor/ai-api/         @obsidian-components/ai-api 本地类型声明（npm 未发布；运行时由加载器提供，构建保持 external）
templates/plugin/      新插件模板（pnpm new 使用）
scripts/               构建与部署：build-kit / deploy / deploy-lib / release / release-lib / third-party-notices / env / new
docs/                  离线开发参考：services-overview.md（72 服务总览）、api/core-types.md、api/services.md
LICENSE                MIT 许可证
THIRD-PARTY-NOTICES.md 不属于 MIT 授权范围的内容与第三方依赖声明
CONTRIBUTING.md        贡献指南（提交 PR 前必读 AGENTS.md）
```

## 工作流

```bash
pnpm install                          # 安装依赖
pnpm new my-plugin 显示名 描述        # 从模板生成 plugins/my-plugin
pnpm --filter my-plugin deploy        # 类型检查 + 生产构建 + 复制到目标库
pnpm --filter my-plugin release       # 类型检查 + 生产构建 + 打包为分发 zip
pnpm --filter my-plugin watch         # 源码变更自动构建并部署
pnpm --filter my-plugin build:dev     # 调试构建（带 inline sourcemap）
pnpm --filter my-plugin typecheck     # 仅类型检查
```

- **首次部署**后在应用 AI 设置中启用，或让 Agent 调用 `pluginManager.refresh()` + `setEnabled(name, true)`。
- **更新已启用插件**：`deploy` 后重载（Agent 调 `pluginManager.reload(name)`，或在设置里开关一次）。

## 发版 / 打包发布

每个插件可独立打包为分发 zip，**内容与部署产物完全一致**（`dist/` 已在 .gitignore，产物不提交）：

```bash
pnpm --filter turn-loading-style release
# → plugins/turn-loading-style/dist/release/turn-loading-style-v0.2.1.zip
pnpm release                          # 根目录：全部插件各自打包
```

zip 内含（与 `<VAULT_ROOT>/.agents/plugins/<id>/` 一一对应）：

```text
<id>/
  ├── plugin.json
  ├── xdb-ai/main.js
  ├── xdb-ai/styles.css              （存在才带：优先插件根 styles.css，其次构建产物）
  ├── xdb-ai/THIRD-PARTY-LICENSES.txt（构建时自动生成：main.js 内打包依赖的许可全文）
  ├── LICENSE                        （仓库 MIT 许可证，随分发附带）
  └── assets/                        （存在才带：整目录递归，如 turn-loading-style 的 anims 与素材版权声明）
```

- 版本号取自 `plugin.json` 的 `version`，zip 文件名 `<id>-v<version>.zip`；**发版前先改 `plugin.json` 的 `version`**。
- 分发：解压到目标库 `.agents/plugins/` 后启用；或覆盖已部署目录后重载。带静态资源的插件（如 turn-loading-style）`assets/` 会被自动带上，无需额外配置。
- 生产构建会剥离许可注释，因此构建时由 esbuild metafile 反查实际打包的依赖（React、lucide-react 等），把许可全文写入 `THIRD-PARTY-LICENSES.txt` 随 zip 分发，无需手工维护。

### GitHub 发布（每插件一个 Release）

- 发版 = 打 tag `<id>-v<version>` 并 push；`.github/workflows/release.yml` 自动构建打包并 `gh release create` 上传 zip（也可用 `workflow_dispatch` 手选插件+版本）。
- 本地发布：`pnpm --filter <name> release && pnpm --filter <name> release:gh`（需本机已 `gh auth login`）。
- 下载地址（带版本）：`https://github.com/RavenHogWarts/Components-AI-Plugins/releases/download/<id>-v<version>/<id>-v<version>.zip`
- 已发布插件列表与下载链接由 `pnpm docs:readme` 从各 `plugin.json` 自动生成（写一次，版本自动更新）。

## 插件工程约定

- 入口 `src/main.ts`，`export default class extends Plugin`；`static inject` 声明必需服务。
- 清单 `plugin.json`（官方 `Manifest`）：`id`（kebab-case，稳定身份，与目录名/tag/资产名一致）+ `name`（显示名）+ `version` + `authors`/`platforms` + `translations`（`zh-CN`/`zh-TW`/`en` 的 `name`、`description`）；`license`/`homepage`/`repository`/`keywords` 为开源元数据字段；更新声明写在 `extensions["io.github.ravenhogwarts.plugins"].update`（`{ type, url }`），供 RavenHogWarts 插件更新器 `ravenhogwarts-plugin-updater` 使用。详见 `docs/design/manifest-v2-and-update-source.md`。
- 构建产物 `dist/xdb-ai/main.js`；`@obsidian-components/ai-api` 保持 external，其余依赖（含 React）打包。
- 设置界面：`mountSettingsView(api, Form, getInput)` + kit 设置组件，改动即时生效。
- 生命周期：`onResolving` 初始化（await readData 等），`onDisposing` 释放自有订阅/定时器。

## 共享包 ai-plugin-kit

| 导出                                                     | 用途                                                                        |
| -------------------------------------------------------- | --------------------------------------------------------------------------- |
| `SettingsStore<T>`                                       | 官方模式设置存储：`getSettings/subscribe/update(patch)`，自动规范化并持久化 |
| `createReactView(component)`                             | 生成与官方一致的 React 视图类（尺寸上下文 + ErrorBoundary）                 |
| `mountSettingsView(api, form, getInput)`                 | 标准设置视图挂载（density→size 映射 + 包装类样板）                          |
| `Popover`                                                | 通用浮层：Portal 到 body、锚定 fixed、外部点击/Esc 关闭、resize 重对齐      |
| `PollingStore<T>`                                        | 通用轮询存储：稳定快照 + subscribe，供 useSyncExternalStore                 |
| `createWorkspaceGuideTransformer(opts)`                  | 注入工作区根目录指南文件为上下文（AGENTS.md 等）：匹配 role（默认 user，可 system），prepend/append `<system_reminder>` 块；按行数/字符数截断，截断时用 `readMoreHint` 生成“读取更多”提示；含 `WorkspaceFileAccess` / `WorkspaceGuideTransformerOptions` / `WorkspaceGuideReadMoreInfo` 类型与 `joinWorkspacePath` |
| `formatPercent/formatClock/formatCountdown/formatAmount` | 展示格式化                                                                  |
| `SettingsSection / SettingItem(.Label/.Control)`         | 官方 `xdb--Setting*` 布局组件（应用全局样式）                               |
| `SettingText / SettingTextarea / SettingSelect / Button` | 官方风格控件（select 自带 `dropdown` 类，Button 支持原生 data 属性）        |

## 体积优化

生产构建（默认）：**无 sourcemap、无许可注释、优先 ESM 入口（mainFields: module→main）保证树摇**。

| 插件               | 优化前 | 优化后        | 说明                                                             |
| ------------------ | ------ | ------------- | ---------------------------------------------------------------- |
| ai-usage           | 1.74MB | 253KB（-85%） | 去 inline sourcemap；修复 lucide-react 被 CJS 全量打包（~570KB） |
| live-session-title | 1.74MB | 241KB（-86%） | 去 inline sourcemap                                              |

调试需要源码映射时用 `build:dev`。React/react-dom 需按官方约定随插件打包（加载器不提供），跨插件无法共享运行时副本。

## API 参考

- 快速索引：`docs/services-overview.md`（72 个服务）+ `docs/api/services.md`（方法签名）
- 类型契约：`docs/api/core-types.md` + `vendor/ai-api/index.d.ts`
- 需要最新/更深的契约时，请 Creator Agent 调用 `query_services` / `inspect_docs`（按 Service 名或文档 ID）

## Git 提交约定

Conventional Commits（`feat` / `fix` / `chore` / `docs` / `build` / `refactor`），完成一个逻辑单元即时本地提交。

## 已发布插件

<!-- PLUGIN-LIST:START -->
### agents-md（v0.2.4）

自动读取仓库根目录的 AGENTS.md 作为项目工作指南，在 Agent 执行仓库任务前注入模型上下文。

[![下载 agents-md-v0.2.4.zip](https://img.shields.io/github/v/release/RavenHogWarts/Components-AI-Plugins?filter=agents-md-v*&label=%E4%B8%8B%E8%BD%BD)](https://github.com/RavenHogWarts/Components-AI-Plugins/releases/download/agents-md-v0.2.4/agents-md-v0.2.4.zip)

### ai-usage（v0.6.1）

监控已配置模型的用量（GLM/DeepSeek/Codex CLI/GitHub Copilot），支持正向/逆向显示与按模型开关

[![下载 ai-usage-v0.6.1.zip](https://img.shields.io/github/v/release/RavenHogWarts/Components-AI-Plugins?filter=ai-usage-v*&label=%E4%B8%8B%E8%BD%BD)](https://github.com/RavenHogWarts/Components-AI-Plugins/releases/download/ai-usage-v0.6.1/ai-usage-v0.6.1.zip)

### chatgpt（v0.1.2）

通过 Sign in with ChatGPT 授权使用 ChatGPT 订阅内的模型（用量由 ai-usage 插件负责）。

[![下载 chatgpt-v0.1.2.zip](https://img.shields.io/github/v/release/RavenHogWarts/Components-AI-Plugins?filter=chatgpt-v*&label=%E4%B8%8B%E8%BD%BD)](https://github.com/RavenHogWarts/Components-AI-Plugins/releases/download/chatgpt-v0.1.2/chatgpt-v0.1.2.zip)

### copilot（v0.1.1）

通过设备授权使用 GitHub Copilot 模型（无用量检查，额度由 ai-usage 插件负责）。

[![下载 copilot-v0.1.1.zip](https://img.shields.io/github/v/release/RavenHogWarts/Components-AI-Plugins?filter=copilot-v*&label=%E4%B8%8B%E8%BD%BD)](https://github.com/RavenHogWarts/Components-AI-Plugins/releases/download/copilot-v0.1.1/copilot-v0.1.1.zip)

### dev-hot-reload（v0.1.2）

开发工具：部署文件变化时自动重载对应插件，deploy 即时生效

[![下载 dev-hot-reload-v0.1.2.zip](https://img.shields.io/github/v/release/RavenHogWarts/Components-AI-Plugins?filter=dev-hot-reload-v*&label=%E4%B8%8B%E8%BD%BD)](https://github.com/RavenHogWarts/Components-AI-Plugins/releases/download/dev-hot-reload-v0.1.2/dev-hot-reload-v0.1.2.zip)

### live-session-title（v0.3.3）

根据对话最新内容持续更新会话标题；支持按会话 ID、标题正则、Agent 名单排除，可配置标题模型与提示词。

[![下载 live-session-title-v0.3.3.zip](https://img.shields.io/github/v/release/RavenHogWarts/Components-AI-Plugins?filter=live-session-title-v*&label=%E4%B8%8B%E8%BD%BD)](https://github.com/RavenHogWarts/Components-AI-Plugins/releases/download/live-session-title-v0.3.3/live-session-title-v0.3.3.zip)

### ravenhogwarts-plugin-updater（v0.3.0）

RavenHogWarts 插件更新器（非官方）：在 AI 设置的插件列表工具栏提供「检查更新」按钮，为声明了更新来源（extensions['io.github.ravenhogwarts.plugins'].update）的插件检查新版本，有更新时在对应行显示更新按钮；从 GitHub Releases 或版本清单获取，下载覆盖后自动重载。

[![下载 ravenhogwarts-plugin-updater-v0.3.0.zip](https://img.shields.io/github/v/release/RavenHogWarts/Components-AI-Plugins?filter=ravenhogwarts-plugin-updater-v*&label=%E4%B8%8B%E8%BD%BD)](https://github.com/RavenHogWarts/Components-AI-Plugins/releases/download/ravenhogwarts-plugin-updater-v0.3.0/ravenhogwarts-plugin-updater-v0.3.0.zip)

### session-toc（v0.1.4）

在对话窗口侧边提供会话内目录（TOC）：悬浮预览各轮次用户输入内容，点击快速滚动跳转到对应轮次。

[![下载 session-toc-v0.1.4.zip](https://img.shields.io/github/v/release/RavenHogWarts/Components-AI-Plugins?filter=session-toc-v*&label=%E4%B8%8B%E8%BD%BD)](https://github.com/RavenHogWarts/Components-AI-Plugins/releases/download/session-toc-v0.1.4/session-toc-v0.1.4.zip)

### turn-loading-style（v0.2.5）

自定义对话处理中的加载动画与提示文字

[![下载 turn-loading-style-v0.2.5.zip](https://img.shields.io/github/v/release/RavenHogWarts/Components-AI-Plugins?filter=turn-loading-style-v*&label=%E4%B8%8B%E8%BD%BD)](https://github.com/RavenHogWarts/Components-AI-Plugins/releases/download/turn-loading-style-v0.2.5/turn-loading-style-v0.2.5.zip)

### workspace-management（v0.4.2）

工作区增强，设置中逐项开关：拖拽会话到其他工作区；删除工作区按钮默认关闭（可强制彻底删除会话），优先使用官方「更多 → 删除工作区」。

[![下载 workspace-management-v0.4.2.zip](https://img.shields.io/github/v/release/RavenHogWarts/Components-AI-Plugins?filter=workspace-management-v*&label=%E4%B8%8B%E8%BD%BD)](https://github.com/RavenHogWarts/Components-AI-Plugins/releases/download/workspace-management-v0.4.2/workspace-management-v0.4.2.zip)

<!-- PLUGIN-LIST:END -->

### 验证记录（2026-11-20，应用内实测）

| 检查项 | 结果 |
| --- | --- |
| live-session-title：加载/标题更新/排除/禁用释放/重载 | 全部通过 |
| ai-usage：加载/footer 注册与释放/位置三档/GLM 端点 200 | 全部通过 |
| ai-usage：弹层 Portal 渲染/外点关闭/进度条/倒计时 | DOM 实测通过 |
| ai-usage：重载孤儿根自愈 | 连续 3 次重载压测单根稳定 |
| kit 公共件迁移后两插件回归 | loaded 零错误，功能正常 |

未覆盖：设置界面的视觉外观（类名结构与官方插件一致，由应用全局样式渲染）。

## 参与贡献

见 [CONTRIBUTING.md](CONTRIBUTING.md)。要点：Node ≥ 20 + pnpm ≥ 10；提交前阅读 [AGENTS.md](AGENTS.md)（工程规范、构建铁律、踩坑录）；`pnpm lint` + `pnpm --filter <name> typecheck` 零错误，并在应用内实际触发一次核心功能。提交 Issue 请使用模板；安全问题请勿公开，见 [SECURITY.md](SECURITY.md)。

## 许可证

[MIT](LICENSE) © 2026 RavenHogWarts

以下内容不属于 MIT 授权范围，详见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)：

- `vendor/ai-api/`、`docs/`：Obsidian Components 的类型声明与文档快照，版权归上游作者；
- `plugins/turn-loading-style/assets/anims/` 内的 Lottie / SVG 动画素材：按各自的许可证使用（wired-outline 系列为 Lottie Simple License，声明随 `assets/NOTICE.txt` 分发）；
- 分发包内打包的运行时依赖（React、lucide-react、fflate、lottie-web 等）：版权归各自作者，许可全文随 zip 内 `THIRD-PARTY-LICENSES.txt` 附带。
