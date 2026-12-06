# 方案：plugin.json 对齐官方新 Manifest，并重新设计更新源字段

> 状态：已实施（2026-12-06）。D1–D5 均按建议执行，实施记录见 §8。涉及：全部插件清单、`ravenhogwarts-plugin-updater`、`dev-hot-reload`、`turn-loading-style`、`scripts/*`、模板与文档。

## 0. 结论

1. 官方新 `Manifest` 把**身份字段从 `name` 改为 `id`**，`name` 变成显示名；`platforms`、`authors` 升到顶层；新增 `translations`。应用升级后已把库内旧清单**就地迁移**，仓库源文件仍是旧格式，且已经造成 3 处实际故障（见 §1）。
2. `extensions["xdb-ai"].updateUrl` 仍然可用（迁移保留了 `extensions`），但 `xdb-ai` 是**官方平台命名空间**（官方插件自带 `"xdb-ai": {}`），我们是在别人的命名空间里放私有约定。重设计为自有命名空间下的显式结构：
   ```json
   "extensions": {
     "io.github.ravenhogwarts.plugins": {
       "update": { "type": "github-releases", "url": "https://github.com/RavenHogWarts/Components-AI-Plugins" }
     }
   }
   ```
3. 更新器必须**先于**其他插件发布，并改为以 `id` 为身份；≤0.1.2 的旧更新器在新应用下无法自更新，用户需手动覆盖一次。

## 1. 已验证的事实

| # | 事实 | 验证方式 |
| --- | --- | --- |
| F1 | 库内 `ai-usage/plugin.json` 于 2026-12-06 13:29 被应用重写为新格式：`id` ← 旧 `name`；`name` ← 旧 displayName；`author` → `authors[]`；`platforms` 上提；删除 `$schema` 与 `extensions["io.github.vran-dev.xdb"]`；保留 `license/homepage/repository/keywords` 与 `extensions["xdb-ai"]` | 直接读取库文件 + `pluginManager.list()` |
| F2 | 已含 `id` 的新格式清单**原样保留**：任意 `extensions` 子命名空间、甚至未知顶层字段都不会被改写或过滤（用临时探针插件验证后已删除） | 在库内写入探针清单 → `list()` → 读回磁盘 |
| F3 | `pluginManager.get()`/`disable()`/`enable()` 只接受 `id`；传显示名返回 undefined / reject | `get('加载指示器')` → undefined |
| F4 | `turn-loading-style` 动画素材列表为空（磁盘上有 15 个文件） | `plugin.turn-loading-style` 实例 `anims.entries.length === 0` |
| F5 | 应用语言 `zh`；设置页插件列表行标题显示本地化后的名字（内置插件显示「桌面 HTTP 代理」，无翻译的第三方插件显示英文） | 读取 `.xdb--PluginListActions` 所在行标题 |
| F6 | 官方外部插件（feishu-bot / migration / next-suggestion / playwright / wechat-bot）清单含 `"extensions": { "xdb-ai": {} }` | 读取库内文件 |
| F7 | 仓库 GitHub Releases 当前 35 个；更新器用匿名 API `releases?per_page=100` 单页枚举 | `gh release list` |

## 2. 第一部分：清单迁移到新 Manifest

### 2.1 目标格式

```json
{
  "id": "ai-usage",
  "name": "AI 用量监控",
  "description": "监控已配置模型的用量……",
  "version": "0.6.0",
  "authors": [{ "name": "RavenHogWarts", "url": "https://github.com/RavenHogWarts" }],
  "platforms": ["all"],
  "license": "MIT",
  "homepage": "https://github.com/RavenHogWarts/Components-AI-Plugins/tree/main/plugins/ai-usage",
  "repository": "https://github.com/RavenHogWarts/Components-AI-Plugins",
  "keywords": ["usage", "quota"],
  "translations": {
    "zh-CN": { "name": "AI 用量监控", "description": "监控已配置模型的用量……" },
    "zh-TW": { "name": "AI 用量監控", "description": "……" },
    "en": { "name": "AI Usage Monitor", "description": "Monitor usage of configured models…" }
  },
  "extensions": {
    "io.github.ravenhogwarts.plugins": {
      "update": { "type": "github-releases", "url": "https://github.com/RavenHogWarts/Components-AI-Plugins" }
    }
  }
}
```

- 删除：`$schema`、`extensions["io.github.vran-dev.xdb"]`、`extensions["xdb-ai"].updateUrl`。
- `chatgpt`、`dev-hot-reload` 的 `platforms` 为 `["desktop"]`，其余 `["all"]`（或省略）。
- `custom-provider` 没有 plugin.json（未成型的半成品），不在本次范围。

### 2.2 `translations` 的约束

查找顺序：精确 locale → 中文别名（如 `zh-HK → zh-TW`）→ 基础语言 → `en` → 顶层文本。

- **顶层保持中文**（与 README、Release 说明一致，`gen-readme`/`gh-release` 无需改动），显式提供 `zh-CN`、`zh-TW`、`en`。
- 必须同时写 `zh-CN`：若只加 `en`，zh-CN 用户的查找会在基础语言 `zh` 未命中后落到 `en`，反而看到英文。
- 加了翻译后，更新器 `listButtons.matchRow` 不能再用「顶层 name」去比对行标题，要改为比对「顶层 name ∪ 各翻译 name」的集合。

### 2.3 代码与脚本：身份一律取 `id`

| 位置 | 现状 | 改为 |
| --- | --- | --- |
| `turn-loading-style/src/main.ts:33` | `pluginManager.get(api.manifest.name)` | `get(api.manifest.id)`；回退路径同样用 id |
| `dev-hot-reload/src/main.ts:33-53` | `info.manifest.name` 作比较、`disable/enable(name)` | `info.manifest.id` |
| `ravenhogwarts-plugin-updater` 全部 `info.manifest.name`（main/source/installer/listButtons/settings/store 的键） | 显示名 | `info.manifest.id`（或 `info.name`） |
| `scripts/deploy-lib.mjs:82` | 部署目录 `<manifest.name>` | `<manifest.id ?? manifest.name>` |
| `scripts/release-lib.mjs:17/24` | zip 名与包根目录 `<manifest.name>` | 同上 |
| `scripts/gh-release.mjs:20-28` | tag/资产用 `name`，显示名读旧扩展 | 身份用 id；显示名读顶层 `name` |
| `scripts/gen-readme.mjs:26` | 标题/tag 用 `name`，描述读 `description` | 标题用 id（或 `name`），tag/链接用 id；描述优先 `translations["zh-CN"].description` |
| `scripts/release-tags.mjs` | 目录名即身份 | 保持（目录名 = id），增加与 `manifest.id` 一致性校验 |
| `templates/plugin/plugin.json`、`scripts/new.mjs` | 旧格式 | 新格式（§2.1） |
| `vendor/ai-api/index.d.ts` `PluginManifest` | 12-04 旧契约 | 应用内跑 `scripts/snapshot-api.crawl.js` → `node scripts/snapshot-api.mjs` 重生成；6 个插件的 `PluginManifest` 改为 `Manifest` |
| AGENTS.md §1/§3/§7、README L13/90/171、CONTRIBUTING | 描述旧格式 | 同步 |

## 3. 第二部分：更新源字段重设计

### 3.1 现状问题

| # | 问题 | 说明 |
| --- | --- | --- |
| P1 | 命名空间越界 | `xdb-ai` 是官方平台扩展键（F6），`updateUrl` 不是官方字段；官方将来若校验或定义 `xdb-ai.*`，我们的约定首当其冲 |
| P2 | 一个字符串承担两种语义 | GitHub 仓库地址 → 枚举 Releases 资产；其他 URL → 自托管 JSON 清单。靠正则嗅探区分，非 GitHub 的仓库地址（Gitea/GitLab）会被当成 JSON 去请求，报出误导性的「更新清单缺少 version」 |
| P3 | 隐式约定硬编码 | 资产名 `<id>-v<version>.zip`、tag `<id>-v<version>`、跳过 prerelease 全部写死在更新器里，清单无法表达 |
| P4 | 与身份字段耦合 | 所有查找以 `manifest.name` 拼资产名；新契约下变成显示名，更新器整体失效（§1 F3/F4 同源） |
| P5 | 改写他人清单 | 「默认更新源」兜底会把地址写回**第三方插件**的 plugin.json；应用加载器自身也会重写清单（F1），多方写同一文件增加冲突面（参见踩坑录 EPERM） |
| P6 | 自托管清单用 `name` 校验身份 | `{ version, url, notes?, name? }`，新契约下应校验 `id` |

### 3.2 新字段定义

命名空间：`extensions["io.github.ravenhogwarts.plugins"]`（反向域名，归属作者；`update` 是其下的一个约定，后续可放 `docs` 等而不冲突）。

```jsonc
"extensions": {
  "io.github.ravenhogwarts.plugins": {
    "update": {
      // 必填。"github-releases"：url 为仓库地址，从 Releases 资产取 <id>-v<version>.zip 的最高稳定版；
      // "manifest"：url 为自托管版本清单 JSON（见 §3.3）
      "type": "github-releases",
      // 必填。http(s) 绝对地址
      "url": "https://github.com/RavenHogWarts/Components-AI-Plugins",
      // 可选，默认 false。为 true 时把 GitHub 预发布也纳入候选
      "prerelease": false
    }
  }
}
```

规则：
- 缺 `type`：兼容旧式嗅探（GitHub 仓库 → `github-releases`，否则 → `manifest`），设置页提示补全。
- `url` 非法或 `type` 未知：该插件状态置 `error`（不影响其他插件）。
- 未知字段忽略。预留（本期不实现）：`asset`/`tag`（命名模板）、`minAppVersion`、`integrity`。
- 为什么不放顶层：`Manifest` 类型没有该字段；虽然今天会被保留（F2），但在契约之外，不受后续迁移保护。
- 为什么不沿用 `xdb-ai`：P1。

### 3.3 自托管清单格式（`type: "manifest"` 指向的 JSON）

```json
{
  "id": "ai-usage",
  "version": "0.7.0",
  "url": "https://example.com/ai-usage-v0.7.0.zip",
  "notes": "可选",
  "prerelease": false
}
```

`id` 必须与目标插件 id 一致；旧字段 `name` 兼容读取一版后移除。`prerelease` 缺省按清单声明。

### 3.4 更新器读取规则（兼容矩阵）

| 已安装清单 | 新更新器行为 |
| --- | --- |
| 有 `io.github.ravenhogwarts.plugins.update` | 按声明解析 |
| 仅有旧键 `extensions["xdb-ai"].updateUrl` | 兼容读取（嗅探 type），视为 legacy，设置页提示迁移 |
| 两者都没有 | 仅当「默认更新源」（GitHub 仓库）的 Releases 里存在 `<id>-v*.zip` 时纳入管理；**不再写回清单** |

安装校验：包内 `plugin.json` 的 `id ?? name`（旧包只有 `name = id`）必须等于目标 `info.manifest.id`；zip 根目录名不参与校验（以 `plugin.json` 所在目录为包根，现状不变）。

### 3.5 取消写回（决策点）

现状：安装时若包内清单缺 `updateUrl`，把本地地址（或默认源）注入后再落盘。建议取消：
- 本仓库每个 Release 都带声明，写回对自家插件已无必要。
- 第三方插件的归属应由其清单决定；改写他人清单既越权，又与加载器的清单重写抢同一文件。
- 代价：用户清空默认源后，未声明的插件退出管理——这正是「默认源」应有的语义。

### 3.6 与 id 的联动

- tag `<id>-v<version>`、资产 `<id>-v<version>.zip`、zip 根目录 `<id>/`、部署目录 `.agents/plugins/<id>/` 全部由 `id` 派生，脚本与更新器共用同一规则（§2.3）。
- GitHub 枚举：`releases?per_page=100` 单页。Releases 按时间倒序，某插件的发布全部掉出首页时意味着不存在更新版本，不影响正确性；匿名 API 每小时 60 次由同一检查周期内的仓库级缓存分摊。后续优化见 §7。

## 4. 迁移顺序

1. **更新器 0.2.0 先行**：改为 id 身份、读取新键并兼容旧键、校验 `id ?? name`、取消写回、`matchRow` 按候选名集合匹配。本地部署验证后单独打 tag 发布。
2. **一次性手动更新**：≤0.1.2 的旧更新器在新应用下以显示名查找 `插件更新器（RavenHogWarts）-v*.zip`，永远「已是最新」，无法自愈。README 增加说明：下载 `ravenhogwarts-plugin-updater-v0.2.0.zip` 覆盖到 `.agents/plugins/ravenhogwarts-plugin-updater/` 后重载。
   - 可选自愈通道：在 0.2.0 的 Release 上额外上传别名资产 `插件更新器（RavenHogWarts）-v0.2.0.zip`。旧更新器能发现并写入文件，但随后 `disable(显示名)` 失败，用户看到「更新失败」而文件已就位，重启应用后生效。资产名丑且提示误导，**不推荐**，仅在用户量大时考虑。
3. **脚本**改为 id（兼容读取 `id ?? name`），`pnpm -r typecheck`。
4. **11 个 plugin.json** 改为 §2.1 格式（含 `translations`、新更新键），`deploy` 逐个验证。
5. **类型快照**刷新（crawl → snapshot-api → typecheck）。
6. **文档**：AGENTS.md、README、CONTRIBUTING、本文件状态改为「已实施」。
7. 提交后逐插件打 tag（`node scripts/release-tags.mjs <name>`，一个一个推）。

## 5. 验证清单

- [ ] `turn-loading-style`：`anims.entries.length === 15`；设置页可选动画恢复。
- [ ] `dev-hot-reload`：改动任一插件产物后 2 秒内 `disable → enable` 成功（控制台出现「已重载 <id>」）。
- [ ] 更新器：
  - [ ] 全部受管插件状态为 `up-to-date` 或 `available`，无「安装包不匹配」。
  - [ ] 用本地 zip 走 `extractPackage`：新格式包（`id`）、旧格式包（仅 `name`）均通过；`id` 不一致被拒绝。
  - [ ] 安装后落盘清单不含被注入的更新键；`extensions` 其他内容原样保留。
  - [ ] 列表按钮在 zh-CN 下仍能匹配到行（含带 `translations` 的插件）。
  - [ ] 禁用更新器后，注入的按钮/芯片全部移除。
- [ ] `release` 产物：zip 名 `<id>-v<version>.zip`，根目录 `<id>/`，内含 `plugin.json`、`xdb-ai/main.js`、`LICENSE`、`xdb-ai/THIRD-PARTY-LICENSES.txt`。
- [ ] `deploy` 目标目录为 `.agents/plugins/<id>/`，应用 `list()` 中 `manifest.id` 正确、`status: loaded`、`errors: []`。
- [ ] 设置页：zh-CN 显示简中、切到 zh-TW/en 显示对应翻译（如可切换语言）。
- [ ] `pnpm docs:readme` 后 README 列表链接指向 `<id>-v<version>.zip`。

## 6. 决策点

| # | 决策 | 建议 |
| --- | --- | --- |
| D1 | 顶层 `name`/`description` 语言 | 保持中文，另给 `zh-CN`/`zh-TW`/`en` 翻译 |
| D2 | 新命名空间名 | `io.github.ravenhogwarts.plugins`（备选：`ravenhogwarts-updater`，更短但不是反向域名） |
| D3 | 是否保留「写回清单」 | 取消（§3.5） |
| D4 | 是否启用旧更新器自愈通道 | 不启用，README 写手动步骤 |
| D5 | `type` 是否强制 | 不强制（兼容嗅探 + 提示），下个大版本再强制 |

## 7. 后续（不在本期）

- CI 发布静态索引（如 `releases.json`，更新器增加 `type: "index"`）：一次请求覆盖全部插件，摆脱匿名 GitHub API 的频率限制与 `api.github.com` 可达性问题。
- 插件设置页文案走 `i18n.register(namespace, { en, … })`，与清单翻译分开管理。
- `minAppVersion`（应用版本门槛）与 `integrity`（sha256）字段。

## 8. 实施记录（2026-12-06）

决策：D1 顶层中文 + `zh-CN`/`zh-TW`/`en`；D2 `io.github.ravenhogwarts.plugins`；D3 取消写回；D4 不启用自愈通道，README 写手动步骤；D5 `type` 不强制。

与方案的两处补充：

- 行匹配更严格：行标题命中候选名但描述与任何候选描述都不符时视为不匹配，避免官方同名插件（`chatgpt-plan` 的显示名同为 ChatGPT）那一行也被注入按钮。
- 声明了 `update` 但 `type`/`url` 不合法的插件仍受管，状态显示具体错误而不是静默消失。

验证结果（应用内实测）：

| 项 | 结果 |
| --- | --- |
| 10 个插件 `disable → enable` 后 | 全部 `loaded`、`error` 为空；`manifest.id` = 目录名；`translations` 含 zh-CN/zh-TW/en；库内清单未被改写 |
| `turn-loading-style` | `anims.entries.length` 0 → 15 |
| `dev-hot-reload` | 改动 `session-toc` 产物 mtime 后 1–3 秒内完成一次 unloading → loading → loaded；静置 20 秒无重复重载 |
| 更新器 0.2.0 | `loaded`；10 个受管插件全部按新键解析、状态 `up-to-date` 且 `latest` 为 GitHub 上的实际发布版本（证明按 id 查找资产成功）；列表 17 行注入 10 个按钮，官方 `chatgpt-plan` 行不再误注入 |
| `extractPackage` | 旧格式包（仅 `name`）+ 正确 id 通过；错误 id 拒绝；新格式包（`id`）+ 任意根目录通过且跳过 `data.json`；传显示名作为目标被拒绝 |
| `release` | `turn-loading-style-v0.2.4.zip`，根目录 `turn-loading-style/`，21 个文件，内含新格式 `plugin.json` |
| `pnpm -r typecheck` / `pnpm lint` | 零错误 |
| 类型快照 | crawl 得 512 篇文档、缺失 0；`PluginManifest`/`XdbPluginExtension` 已不存在，统一改用 `Manifest` |

未做：推送与打 tag（发版由维护者执行；更新器需先行单独发 `ravenhogwarts-plugin-updater-v0.2.0`）。设置页按语言切换显示翻译的效果未实测（当前应用语言固定为 zh）。
