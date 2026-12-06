# AGENTS.md — 给 AI 编码代理的工作指南

本工作区用于开发 **Obsidian Components（xdb-ai）AI 应用插件**。任何 IDE 中的 AI 代理（Claude Code / Cursor / Copilot 等）请按本文件的工作流与规范开发，避免踩已知的坑。

## 1. 项目结构

```text
plugins/<name>/        插件工程（只放业务代码）
  ├── plugin.json      清单：id（kebab 身份）+ name（显示名）+ version + authors/platforms/translations + 开源元数据(license/homepage/repository/keywords) + extensions(更新声明)
  ├── src/             TypeScript 源码；入口 main.ts，default export Plugin 子类
  └── build.mjs        两行：调用 scripts/build-kit.mjs
packages/ai-plugin-kit 共享包（设置 UI/存储/弹层/轮询/格式化/视图挂载/工作区指南注入）
vendor/ai-api/         @obsidian-components/ai-api 类型声明（npm 未发布；运行时由插件加载器提供）
templates/plugin/      新插件模板
scripts/               build-kit（统一构建）/ deploy（复制到目标库）/ release（打包 zip）/ new（脚手架）
docs/                  离线 API 参考：services-overview.md（85 服务）、api/core-types.md、api/services.md、api/symbols.md、api/snapshot.json
LICENSE / THIRD-PARTY-NOTICES.md / CONTRIBUTING.md   开源协议（MIT）、第三方与授权范围声明、贡献指南
```

- 目标库路径在根目录 `.env`：`VAULT_ROOT=E:\WorkSpace\Obsidian\Scriptorium`
- 部署产物：`<VAULT_ROOT>/.agents/plugins/<id>/{plugin.json, xdb-ai/main.js}`（目录名 = 清单 `id`）；静态样式放插件根目录 `styles.css`（部署自动复制，加载期生效、卸载自动移除）

## 2. 环境与命令

Node ≥ 20 + pnpm ≥ 10。常用命令（在仓库根执行）：

```bash
pnpm install                                  # 首次
pnpm new my-plugin 显示名 描述                # 生成 plugins/my-plugin（含版本/扩展元数据/kit 依赖）
pnpm --filter my-plugin typecheck             # tsc --noEmit
pnpm --filter my-plugin deploy                # 类型检查 + 生产构建 + 复制到目标库
pnpm --filter my-plugin release               # 类型检查 + 生产构建 + 打包为分发 zip（由 CI 的 Release Plugin workflow 调用）
pnpm --filter my-plugin release:gh            # 将本地 zip 发布为 GitHub Release（需 gh 已登录；由 CI 调用，已存在则跳过）
pnpm docs:readme                              # 从各 plugin.json 重新生成 README 插件列表（含未发布；发版后跑一次并提交）
pnpm --filter my-plugin watch                 # 源码变更自动构建并部署
pnpm --filter my-plugin build:dev             # 调试构建（带 inline sourcemap）
```

**发版流程（标准，无需手动发布）**：提交后 `git push origin main`，再打 tag 并逐个推送（**禁止 `git push --tags` 一次推多个 tag**，GitHub Actions 不会为批量推送的 tag 触发工作流，实测 5 个 tag 一次推 → 0 个运行；必须一个插件一个 tag 单独 push）：

```bash
git tag <name>-v<version>
node scripts/release-tags.mjs <name>            # 逐个推送（多插件可一次传多个，脚本内部逐个 push 并间隔）
# 或手动逐个：git push origin <name>-v<version>
```

GitHub Actions 的 `release.yml` 工作流（触发条件 `push: tags: ['*-v*']`）会自动解析插件名/版本 → `pnpm --filter <name> release` 构建 zip → `gh-release.mjs` 发布 GitHub Release（tag 已存在则跳过）→ 更新并提交 README 插件列表。**不要手动跑 `release`/`release:gh` 发版**，这些命令由 CI 调用；本地仅用于调试构建。tag 规范 `<name>-v<version>`（如 `workspace-management-v0.3.0`）。`scripts/release-tags.mjs` 会跳过已有 Release 的 tag，并清理上次批量推送遗留的孤儿远端 tag（删除后重推以恢复触发）。

**部署后需在应用内启用/重载**：在应用的 AI 设置里开关一次；或（若你正运行于应用的 Creator Agent）调用 `pluginManager.refresh()` → `setEnabled(name, true)` / `reload(name)`。其他 IDE 无法直接操作应用，请让用户在设置里切换。

## 3. 插件编写规范

### 清单 plugin.json

```json
{
  "id": "my-plugin",
  "name": "显示名",
  "description": "……",
  "version": "0.1.0",
  "authors": [{ "name": "RavenHogWarts", "url": "https://github.com/RavenHogWarts" }],
  "platforms": ["all"],
  "license": "MIT",
  "translations": {
    "zh-CN": { "name": "显示名", "description": "……" },
    "zh-TW": { "name": "顯示名", "description": "……" },
    "en": { "name": "Display Name", "description": "…" }
  },
  "extensions": {
    "io.github.ravenhogwarts.plugins": {
      "update": { "type": "github-releases", "url": "https://github.com/RavenHogWarts/Components-AI-Plugins" }
    }
  }
}
```

**身份与显示名**：`id` 是稳定身份（kebab-case，与目录名、部署目录、tag `<id>-v<version>`、资产 `<id>-v<version>.zip`、`pluginManager` 的参数一致）；`name` 只是默认显示名。代码里凡当身份用的地方一律取 `manifest.id` / `PluginInfo.name`，**不要用 `manifest.name`**。

**多语言**：顶层文本为中文（与 README、Release 说明一致）；`translations` 按 BCP 47 标签给出各语言的 `name`/`description`，应用查找顺序为精确 locale → 中文别名（zh-HK → zh-TW）→ 基础语言 → `en` → 顶层。加了 `en` 就必须同时写 `zh-CN`，否则简中用户会先命中 `en` 看到英文。`pnpm new` 生成后记得补 `translations`。

**更新声明**：`extensions["io.github.ravenhogwarts.plugins"].update`（`type`: `github-releases` | `manifest`，`url`，可选 `prerelease`），统一指向本仓库地址。`ravenhogwarts-plugin-updater`（RavenHogWarts 插件更新器，非官方）据此在 AI 设置的插件列表里提供「检查/更新」按钮：`github-releases` → 从 Releases 资产 `<id>-v<version>.zip` 取最高稳定版；`manifest` → 自托管 JSON `{ id, version, url, notes? }`。更新只覆盖包内文件（不动 `data.json`），**不改写任何插件的清单**，完成后自动重载；包内清单的 `id` 必须与目标插件一致。旧约定 `extensions["xdb-ai"].updateUrl` 只读兼容（`xdb-ai` 是官方平台命名空间，不要再往里写字段），设置页会提示迁移。未声明来源的外部插件走「默认更新源」兜底（更新器设置，缺省为本仓库地址）：该仓库 Releases 里有 `<id>-v*.zip` 资产才纳入管理。应用本身没有该扩展点，按钮是 DOM 注入（列表工具栏的「检查更新」触发全量检查；仅在有新版本时在对应行显示更新按钮，按行标题匹配「顶层 name ∪ 各翻译 name」；MutationObserver 跟随重渲染）。

### 入口骨架（src/main.ts）

```ts
import { Plugin } from '@obsidian-components/ai-api';
import type { EventBusApi } from '@obsidian-components/ai-api';

export default class MyPlugin extends Plugin {
  static inject = ['eventBus'] as const;   // 必需服务；通过 this.dependencies['eventBus'] 读取
  private release?: () => void;

  async onResolving(): Promise<void> {
    const settings = await this.api.readData();          // 插件 data.json（卸载重载后保留）
    const bus = this.dependencies['eventBus'] as EventBusApi;
    this.release = bus.subscribe(m => { /* … */ });
    // 可选服务：const footer = this.api.getService('composerViewService')
  }

  async onDisposing(): Promise<void> {
    this.release?.();                                     // 必须释放自有资源
  }
}
```

生命周期：`onResolving`（await 初始化）→ `onResolved` → `onApplicationReady`（可选启动后）→ `onDisposing`/`onDisposed`（清理）。`this.api.signal` 观察卸载取消。

### 设置界面（用 kit，勿手写 DOM）

```ts
import { SettingsStore, createReactView, mountSettingsView, SettingSelect } from 'ai-plugin-kit';

const store = new SettingsStore(this.api, loadSettings(await this.api.readData()), loadSettings);
const Form = createReactView((input: { store: SettingsStore<S>; app: AiApp; manifest: PluginManifest }) =>
  createElement(MySettingsView, input));
mountSettingsView(this.api, Form, () => ({ app: this.api.app, manifest: this.api.manifest, store }));
```

组件内用 kit 的 `SettingsSection/SettingItem(.Label/.Control)/SettingText/SettingTextarea/SettingSelect/Button`——它们使用应用全局类名 `xdb--Setting*`，自动获得官方皮肤。改动即时生效（onChange/onBlur → `store.update(patch)` → 自动持久化），**不要放保存按钮**。

### Composer 底部状态项

```ts
const footer = this.api.getService('composerViewService') as
  { registerFooterItem(i: { id: string; order?: number; renderer: unknown }): void;
    unregisterFooterItem(id: string): void } | undefined;
if (footer) {
  const renderer = createReactView(() => createElement(MyStatusView, { store }));
  footer.registerFooterItem({ id: 'my-plugin', order: 10, renderer });
  this.resources.push(() => footer.unregisterFooterItem('my-plugin'));
}
```

order：官方项 conversation-agent=-1000、conversation-usage=1000；自己取 -2000（最左）/10（中）/2000（最右）。

## 4. API 参考（写代码前先查）

| 需求 | 服务 / 方法 | 备注 |
| --- | --- | --- |
| 监听对话变化 | `eventBus.subscribe`，过滤 `type === 'session.updated'` | 消息含 sessionId |
| 读/改会话 | `sessionManager.getById(id)` → `session.update({...session.data, title})` | status 非idle时别写 |
| 直接调 LLM | `modelProviderManager.createModelClient({provider, model})` → `.generate({messages, signal})` | provider 为保存的配置名；无需建会话；messages 用 parts 形式 `{type:'text',text}` |
| 读对话内容 | `transcriptFactory.create(session).nodes` → `close()` | 实测结构：turn→(message/step)→message；`cursor` 单调可做判重 |
| 模型连接/凭据 | `modelProviderManager.getProviderByName(name)`（或 `getProviders()`） | 配置的 `baseUrl`/`apiKey` 属 provider 自有字段（识别供应商、复用凭据） |
| HTTP | `app.httpClient.request({url, method, headers})` | 响应 body 为 ArrayBuffer；状态≥400 需自抛 |
| 注册 Agent 工具 | `toolManager.register({ spec, execute })` | spec.parameters 为 JSON Schema |
| 定时任务 | `jobManager.saveJob({id,title,instruction,schedule})` | schedule 为 iCalendar 文本 |
| 打开页面 | `panelViewManager.openView(viewId, params, mode)` | mode: current/tab/split/panel |

- **完整类型**：`vendor/ai-api/index.d.ts`（约 290KB，IDE 直接补全；覆盖会话/消息/模型/工具/Hook 上下文/中断/MCP/文件/HTTP/界面扩展/xdb 数据库）
- **方法速查**：`docs/api/services.md`；**类型契约**：`docs/api/core-types.md`；**服务总览**：`docs/services-overview.md`；**内置功能与官方插件、设置格式、用量协议**：`docs/api/builtin-plugins.md`；**符号索引**：`docs/api/symbols.md`；**清单格式与更新声明的决策记录**：`docs/design/manifest-v2-and-update-source.md`
- 以上为全量离线快照（2026-12-06 抓取；`core-types.md`/`builtin-plugins.md` 为手工摘录，不是生成物），一般开发无需联网/无需应用内 Agent。若应用升级后契约变化，在应用内按下列流程机械刷新：
  1. `pnpm --filter <x> build` 前先在应用内运行 `node scripts/snapshot-api.mjs --crawl` 打印的抓取脚本（用 Creator Agent 的 `execute_js` 执行），把每个已注册 Service 与 `inspect_docs` 的全部文档写入 `docs/api/snapshot.json`；
  2. 回到仓库根执行 `node scripts/snapshot-api.mjs`：由 `snapshot.json` 重新生成 `vendor/ai-api/index.d.ts`、`docs/services-overview.md`、`docs/api/services.md`、`docs/api/symbols.md`；
  3. 运行 `pnpm -r --no-bail run typecheck` 校验新契约，修复各插件与 kit 后提交（`snapshot.json`/`symbols.md`/生成脚本一并提交，勿删）。

## 4.5 注释规范

**核心原则：注释只回答代码不能回答的问题。**

- 该写：Why（决策理由/约束/坑与违反后果）、导出 API 的契约（用途/参数语义/释放义务）；kit 全部导出必须有 JSDoc
- 禁止：修复史与过程叙述（属于 commit message）、复述代码的行级注释、死代码、裸 TODO
- TODO 格式：`// TODO(领域): 说明`；分节统一 `// ===== 名称 =====`；语言用中文
- 自查：删掉这条注释会损失信息吗？不会则删
- 机器约束：`pnpm lint`（spaced-comment 强制；其余警告标记禁用；templates 含占位符不参与 lint）
## 5. 构建铁律（违反即产物不可用/暴涨）

1. `@obsidian-components/ai-api` **必须保持 external**（加载器运行时提供同一 Plugin 类）。
2. 其余依赖（含 React/react-dom/lucide-react）**随插件打包**——加载器不提供。
3. 统一走 `scripts/build-kit.mjs`：已内置 `mainFields: ['module','main']`（否则 lucide-react 命中 CJS 全量包 ~570KB 无法树摇）、生产无 sourcemap/许可注释；打包依赖的许可全文由 metafile 自动生成为 `dist/xdb-ai/THIRD-PARTY-LICENSES.txt`，连同仓库 `LICENSE` 随 zip/部署产物分发（新增第三方依赖无需手工维护，但引入非宽松许可证的素材须登记到 `THIRD-PARTY-NOTICES.md`）。
4. 产物体积参考：React 型插件 ≈ 240-260KB。

## 6. 踩坑录（实战验证过的教训）

1. **useSyncExternalStore 契约**：通知后若快照引用未变（`Object.is` 相同），React 跳过重渲染。跨 store 联动时，被读取的每个 store 都要用 `useSyncExternalStore` 订阅（设置直读曾导致“改设置不刷新”）。
2. **footer 项延迟挂载**：注销后立即重注册同 ID 安全（服务延迟收敛）；但 reload 风暴可能遗留孤儿 DOM——视图挂载时按根 ref 自愈清理同名根。
3. **弹层必须 Portal 到 body + fixed 定位**：容器内 absolute 会被 Composer 裁切（kit `Popover` 已处理，含外点/Esc 关闭）。
4. **官方皮肤=官方类名**：`xdb--Setting*`、`xdb--Button`（含 data-variant/data-size/data-color 等属性）、`dropdown`。自写 all:unset 会得到怪异按钮。
5. **GLM 用量语义**（z.ai / bigmodel.cn）：`TOKENS_LIMIT`＝剩余额度（仅 percentage）；`TIME_LIMIT`＝工具调用配额（usage/currentValue/usageDetails，明细 modelCode: search-prime/web-reader/zread）。重置显示：24h 内「剩余 X小时Y分 · HH:mm 重置」，更远「M月D日 重置」（kit `formatReset`）。
6. **Codex 用量**走本地 `codex -s read-only -a never app-server` 的 stdio JSON-RPC（initialize → account/rateLimits/read）；DeepSeek `GET /user/balance`（Bearer）。
7. **会话标题自动更新防循环**：用 `transcript.cursor` 判重——自己写标题触发 session.updated，但游标未前进即跳过。
8. **Windows/PowerShell 写文件**：必须 `[IO.File]::WriteAllText(绝对路径, 内容, [Text.UTF8Encoding]::new($false))`。相对路径在 .NET API 下相对进程目录而非 PowerShell 当前目录；含中文的 here-string 用单引号 `@' '@`；双引号字符串里 `` `n ``/`${}` 会被插值损坏。git commit 中文请用 `-F <UTF-8 文件>`。
9. **插件数据**：`this.api.readData()/writeData()`（data.json）；外部管理用 `pluginManager.readData/writeData(name)` + `reload(name)`。
10. **改设置立即生效**：设置保存在视图层即时 `store.update`，运行逻辑用 getter 读取当前值；不要只在加载时读一次。
11. **EPERM rename 是并发读取撞车**：应用 `files.process` 用「写 `.ca-<uuid>` 临时文件 + rename」原子写且无重试；Windows 下 rename 瞬间只要有人 `readText` 同一文件（`getById` 即触发）就抛 `EPERM: operation not permitted, rename …session.json.ca-… -> …session.json`。回合结束时读取最密集，写 session 一律：避开回合结束窗口、用 `fileApi.process` 而非 read+write、对 EPERM/EBUSY 退避重试（kit `withFsRetry`）。根因与上游建议见 `docs/upstream/issue-files-process-eperm.md`。
12. **`sessionManager.delete()` 当前整体失败**：它依赖 `files.trash`，而 trash 在当前版本对任意路径都抛 `Failed to create FileOperation instance`，官方「删除会话」同样失败（行内红字，记录与文件夹原样保留）。删会话一律用 kit `createSessionRemover`：先走官方 delete，失败则永久删除会话文件夹、`getById` 确认记录消失、补发 `session.removed`；不要在各插件里各自实现退级。上游问题见 `docs/upstream/issue-session-delete-file-operation.md`。
13. **`manifest.name` 不是身份**：官方 `Manifest` 以 `id` 为稳定身份，`name` 是默认显示名（可被 `translations` 本地化）。`pluginManager.get/disable/enable`、`info.manifest` 相关判断、发布资产与 tag 一律用 `manifest.id`（即 `PluginInfo.name`）；用显示名会静默失败（`get()` 返回 undefined、控制调用 reject）——曾导致 `turn-loading-style` 读不到素材目录、更新器全部报「安装包不匹配」。应用会把旧格式清单（无 `id`）就地迁移重写，所以仓库里的 `plugin.json` 必须直接写新格式，否则每次部署都会覆盖掉迁移结果。

## 7. 验证清单（每个插件发布前）

- [ ] `typecheck` 零错误；`deploy` 成功
- [ ] `release` 本地运行成功，且 zip 内容与部署产物一致（含可选 `styles.css`/`assets/`，以及 `LICENSE` 与 `xdb-ai/THIRD-PARTY-LICENSES.txt`）；实际发版走「推送 + 打 tag，CI 自动发布」（见 §2 发版流程）
- [ ] `pnpm docs:readme` 运行，README 插件列表已更新并提交（新插件/版本变更后必做；`release`/`new` 不会自动调用它）
- [ ] 应用内：启用后 `loaded` 且 `errors: []`；插件列表行出现 RavenHogWarts 插件更新器注入的「检查更新」按钮
- [ ] 核心功能实际触发一次（不要只看加载状态）
- [ ] 禁用 → 自有注册（footer 项/订阅/定时器）确实释放
- [ ] 重新启用/重载 → 功能恢复，无孤儿 DOM
- [ ] 设置修改 → 立即生效（含 UI 与运行行为两条链路）
- [ ] `git status` 干净，提交信息符合 Conventional Commits

## 8. Git 规范

Conventional Commits（`feat`/`fix`/`chore`/`docs`/`build`/`refactor`），完成一个逻辑单元即时本地提交；范围用插件名（如 `feat(ai-usage): …`）。提交信息一律经 UTF-8 文件 `-F` 传入，避免命令行编码损坏。