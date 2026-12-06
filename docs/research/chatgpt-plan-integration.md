# ChatGPT（订阅额度）接入插件 — 可行性调研与方案

> 调研日期：2026-12-05。目标：做一个与 `plugins/copilot` 同构的插件，让用户用 **ChatGPT Go/Plus/Pro/Business 订阅**（而非 API Key）在本应用的 Agent 里调用 OpenAI 模型，并由 `ai-usage` 展示额度。

## 1. 结论

**可做，且应走 OpenAI 官方公开的「Sign in with ChatGPT（SIWC）— 开源/本地应用套餐共享」路线**，不要冒用 Codex CLI 的客户端身份。

**套餐资格（真机确认，2026-12-05）**：SIWC 套餐使用只对 **Go / Plus / Pro / Business** 开放（帮助中心「在其他应用中使用 ChatGPT 套餐」）。**Free 套餐不能通过任何官方路线把订阅用于本应用**：授权页直接提示「所需权限不可用…升级订阅」，坚持继续后拿到授权码，带 `resource` 换码被拒（`invalid_grant`）；去掉 `resource` 重试可换到仅身份的令牌（无 `refresh_token`）。Free 仅含「Codex 桌面端试用」，不含 CLI/第三方应用额度。Free 用户的出路只有内置 API Key 提供商或其他套餐；不做任何绕过。

| 路线 | 做法 | 合规 | 契约稳定性 | 用量 API | 结论 |
| --- | --- | --- | --- | --- | --- |
| **A. 官方 SIWC** | 动态注册 OAuth（PKCE + `127.0.0.1` 回调）→ `POST https://api.openai.com/v1/responses` | ✅ 官方文档 + 专门条款面向开源/本地应用 | 高（有公开文档、结构化错误码） | ❌ 只能跳转 ChatGPT 设置页 | **推荐** |
| B. 冒用 Codex CLI 身份 | 固定 `client_id=app_EMoam…` → `chatgpt.com/backend-api/codex/responses` | ⚠️ 非官方用途（CLIProxyAPI 等先例），SIWC 条款明令禁止冒充他人客户端 | 低（随时可变） | ✅ `GET /codex/usage` + `x-codex-*` 头 | 不采用 |
| C. 驱动本机 `codex app-server` | spawn `codex`，用它的 thread/turn 跑推理 | ✅（就是 Codex 本体） | 中 | ✅（ai-usage 已用） | 兜底：需装 CLI，且 Agent 工具链要改由 Codex 掌控，与「模型 + 本应用工具」架构不匹配 |
| D. API Key | `openai-compatible` / `openai` 内置工厂 | ✅ | 高 | ❌ | 已支持，不属于本需求 |

路线 A 的硬约束（来自官方 Preview limitations 与 SIWC 条款）：

- 请求必须 `store:false` + `stream:true`；`input` 为数组；**显式 `role:"system"` 消息会被拒绝**（用 `instructions` 或 `developer` 角色）。
- 不支持字段：`max_output_tokens`、`temperature`、`top_p`、`previous_response_id`、`truncation`、`metadata`、`user` 等。
- 函数工具需放进 **namespace** 或 **`{type:"additional_tools", role:"developer", tools:[…]}` 输入项**，不接顶层扁平 function 工具；不支持 image_generation / file_search / code_interpreter / 托管 MCP / `tool_search`。
- 仅 `POST /v1/responses` 一条推理路由；模型列表 `GET /v1/models` 返回 `{models:[{slug, display_name, visibility, supported_reasoning_levels…}]}`（不是标准 `data[]`）。
- **没有额度查询 API**：用量只在 `https://chatgpt.com/settings/usage`；Plus 的 5 小时额度在 ChatGPT 与所有接入应用间共享。
- 条款：只能用于本地运行的开源/个人项目；必须用应用自己的名字注册；不得多账号轮换/池化/转售；不得把套餐做成给其他工具用的通用 API 网关；不得向用户收费。本插件（MIT、桌面端本地运行、模型只供本应用 Agent 使用）满足这些条件。

## 2. 已验证事实（应用内 execute_js 实测，2026-12-05）

| 项目 | 结果 |
| --- | --- |
| 运行时 | Electron 43.7.7 / Node 24.21；`require('node:http').createServer` 可绑定 `127.0.0.1:1455`；`node:crypto` 可用；`fetch` 可用 |
| 凭据存储 | `obsidianApp.secretStorage` 存在（copilot 已用）；`window.open` 可拉起系统浏览器 |
| 网络 | `GET https://auth.openai.com/.well-known/openid-configuration` → 200，`authorization_endpoint=/api/accounts/authorize`、`token_endpoint=/api/accounts/oauth/token`、`revocation_endpoint=/api/accounts/oauth/revoke`、`jwks_uri=/.well-known/jwks.json`、`code_challenge_methods=[S256]`（与文档一致）；`GET https://api.openai.com/v1/models` → 401（可达） |
| 内置委托行为 | `openai-compatible` + `apiFormat:'openai_responses'` 发 `POST {baseUrl}/responses`，体为 `{"model","input":[{"role":"system","content":…},{"role":"user","content":[…]}],"max_output_tokens":N,"store":false,"tools":[{type:"function",name,parameters,strict:false}],"tool_choice":"auto","stream":true?}`；`generate()` 不带 `stream` |

→ 内置委托发出的体 **有 4 处与 SIWC 不兼容**（system 角色、`max_output_tokens`、扁平 tools、非流式），必须像 copilot 的 `withThinking` 那样在共享传输层改写，而不是改 SDK。

## 3. SIWC 协议要点（官方文档摘录）

授权（`https://auth.openai.com/api/accounts/authorize`，系统浏览器打开）：

| 参数 | 值 |
| --- | --- |
| `client_id` | 首次 `dynamic_agent_client`；之后用回调签发的 `oaiapp_…`（按账号保存） |
| `agent_name_hint` | 应用真名，仅首次注册携带 |
| `ext_agent_host_id` | 每台主机稳定 ID，`urn:uuid:<v4>`（或 JWK thumbprint URI），首次登录前生成并持久化 |
| `redirect_uri` | `http://127.0.0.1:<port>/auth/callback`（必须是 `127.0.0.1`，不能 `localhost`；端口可变） |
| `scope` | 身份 scope：`openid profile email`；套餐使用 scope：`offline_access resource.invoke chatgpt.tokens.use.direct`（完整请求取并集） |
| `resource` | `https://api.openai.com/v1`（仅申请套餐使用时携带；仅登录的授权与换码都不带） |
| 其它 | `response_type=code`、`state`、`nonce`、`code_challenge_method=S256`、`code_challenge`；重新授权可带 `id_token_hint` / `login_hint` |

回调：`?code&state&client_id=<签发>&scope`；`error=access_denied` 表示用户拒绝。换码：`POST https://auth.openai.com/api/accounts/oauth/token`（form：`grant_type=authorization_code, client_id, code, code_verifier, redirect_uri, resource`），无 client secret。响应含 `access_token`（1h）、`refresh_token`（30 天，轮换；**仅授予 `offline_access` 时下发**）、`id_token`、`scope`、`earliest_refresh_at`。

套餐使用未启用分支（官方 errors-and-recovery「ChatGPT plan use isn't enabled」）：换码成功但 scope 不含 `chatgpt.tokens.use.direct` 时**保留登录、标记套餐使用未启用**，不得推理；由用户选择启用套餐使用（用已签发 client_id 以完整 scope 重新授权）或改用其他计费方式（如 API Key）。

刷新：同端点 `grant_type=refresh_token, client_id=<签发>, refresh_token, resource`（省略 scope）；同一会话串行刷新。永久失败码：`invalid_grant`/`invalid_refresh_token`/`token_expired`/`refresh_token_expired|invalidated|reused` → 清凭据重新授权。

ID token：用 JWKS 验签，校验 `iss`、`aud=<签发 client_id>`、`exp`、`nonce`；`sub` 为账号身份。必须检查授予的 scope 含 `chatgpt.tokens.use.direct` 才能推理。

登出：`POST revocation_endpoint`（form `token=<refresh_token>&token_type_hint=refresh_token&client_id`），空 200 即成功。

错误码（`error.code`）：`subscription_sharing_usage_limit_exceeded`(429)、`subscription_sharing_usage_unavailable`(503)、`subscription_sharing_user_not_eligible`(403)、`subscription_sharing_unsupported_capability`(400, 看 `error.param`)、`subscription_sharing_route_not_supported`(403)、`subscription_sharing_invalid_user`(401)。流可能在开始后才以 `response.failed` 报用量错误；只有 `response.completed` 算成功。

## 4. 推荐架构（镜像 `plugins/copilot`）

```text
plugins/chatgpt/
  plugin.json      platforms: ["desktop"]（需要 Node http 回调监听；移动端无 require/node:http）
  src/siwc.ts      协议层：OIDC 发现（issuer/origin 校验，失败回退内置常量）、PKCE(S256)、授权 URL、
                   回调解析（state 校验）、换码/刷新/撤销、ID token RS256+JWKS 验签（iss/aud/exp/iat/nonce/sub）
  src/loopback.ts  127.0.0.1 回调监听（调用时才 require('node:http')，10 分钟超时，取消即关闭）
  src/auth.ts      ChatGptAuth：动态注册/重新授权/换账号、刷新串行化与轮换、终止性刷新错误清凭据、
                   revoke 后清本地；凭据只存 secretStorage（issued client_id / tokens / scope / exp / sub）
  src/transport.ts httpClients.installClient：按内部标记头捕获 → 注入 Bearer →
                   改写请求体（见下）→ 仅允许发往 https://api.openai.com/v1 → 401 刷新重试一次 → 错误码翻译
  src/factory.ts   type:'chatgpt' 工厂，委托 openai-compatible(openai_responses)；
                   listModelInfos 走 GET /v1/models 并映射 slug/display_name/visibility/reasoning levels
  src/settingsView.tsx  设置页（布局见 §4.1）：「Continue with ChatGPT」/ 已连接账号 / 重新授权 / 断开 /
                   模型目录刷新 / 「管理用量」(打开 chatgpt.com/settings/usage)
  src/snapshot.ts   非敏感快照写入 data.json：{ hostId, email, name, planSharingEnabled, expiresAt,
                   lastError, usage? }，供设置页与 ai-usage 读取；令牌永不进入 data.json
  src/i18n.ts
```

传输层改写规则（`POST /v1/responses`，`src/transport.ts`，与 copilot 同样经 `httpClients.installClient` 按内部标记头 `x-xdb-chatgpt-internal: 1` 捕获；工厂委托请求带此头，捕获后删除再转发）：

1. 目标只允许 `https://api.openai.com/v1/*`，否则抛 `unexpected_endpoint`（凭据绝不发往别处）；注入 `Authorization: Bearer <access_token>`。
2. 强制 `store:false, stream:true`；删除 `max_output_tokens`、`temperature`、`top_p`、`previous_response_id`、`truncation`、`metadata`、`user` 等不支持字段。
3. `input` 为字符串时包装为 user 消息；`role:'system'` → `developer`。
4. 顶层 `tools`（function/custom）→ 前置输入项 `{type:"additional_tools", role:"developer", tools}` 并删除顶层 `tools`；`tool_choice` 为 `auto` 或已无工具时删除。
5. 上游始终 SSE：`stream()` 用 TransformStream 旁路透传并记录失败事件；`request()`（非流式 `generate()`）消费 SSE，把 `response.completed|incomplete` 的 `.response` 作为完整 JSON（200）返回；`response.failed` → 合成 `{error:{code,message,param}}` 并按错误码映射状态（`usage_limit_exceeded`→429、`usage_unavailable`→503、`not_eligible`/`route_not_supported`→403、`unsupported_capability`→400、`invalid_user`→401、其余 502）；流结束仍无终态 → 502 `stream_incomplete`。
6. 401 → 使访问令牌失效、经 `ChatGptAuth` 刷新后重试一次（刷新请求也走同一 `app.httpClient`，不带内部头）；非 2xx / `response.failed` 的错误码与文案写入 `data.json.lastError`（供设置页与 ai-usage 读取）。

模型目录（`src/models.ts`）：`GET /v1/models`（URL 以 `API_ORIGIN` 为准，`API_BASE` 已含 `/v1`），`slug→modelId`、`display_name→name`、`supported_reasoning_levels[].effort→reasoning:{efforts,toggle:true}`，仅保留 `visibility==='list'`；缓存 5 分钟，设置页「刷新」强制拉取。

工厂（`src/factory.ts`）：`type:'chatgpt'`，`create()` 校验 `baseUrl === API_BASE`，委托 `openai-compatible`(`openai_responses`)（删除 `apiKey`、带内部头）；`listModelInfos/getModelInfo/createModelClient` 用目录结果为模型客户端补 `name/reasoning`（委托本身不暴露这些）。`main.ts` 注册模板 `{id:'chatgpt', type:'chatgpt', baseUrl}`，用户在模型服务商里「添加 ChatGPT」即可选模型。

与 copilot 的差异：有 ID token 验签与 scope 检查；无短时令牌换取（access token 直接用 1h）；回调为 loopback 服务器而非设备码轮询；「恢复码」改为「手机配对码」（见 §4.3）。

### 4.1 设置页与可展示的数据（参考截图）

参考图是同类的「ChatGPT」插件设置页，分三块：**ChatGPT 订阅授权**（已连接 / 断开连接 / 「在模型服务商中添加 ChatGPT，然后从列表中选择模型」）、**手机配对**（配对码输入 + 为手机授权）、**Codex 用量**（周额度「38 小时 58 分钟后重置」、5 小时额度到期时间、周额度到期时间、「更新于 20:37」、Codex 可执行路径、刷新间隔），右侧卡片显示剩余百分比、「可用 2」、「管理用量」「刷新」。

本插件按同样信息架构设计，但 **用量块不属于本插件**（见 §5）。SIWC 路线下能拿到的数据如下：

| 展示项 | 来源 | 可得性 | 展示位置 |
| --- | --- | --- | --- |
| 连接状态（未连接 / 已连接 / 套餐使用未授权 / 需重新登录） | secretStorage 凭据 + 授予 scope 是否含 `chatgpt.tokens.use.direct` + 刷新结果 | ✅ 确定可得 | 订阅授权块标题 |
| 账号邮箱、昵称、头像 | ID token 的 `email` / `name` / `picture`（`openid profile email`） | ✅ 身份 scope 必请求；头像取决于用户授权 | 订阅授权块描述 |
| 账号标识（`sub`） | ID token 校验后的 `sub` | ✅ | 仅用于本地区分多账号，不展示全文 |
| 套餐类型（Go/Plus/Pro/Business） | ID token/访问令牌声明 | ⚠️ 官方 token 参考只列了访问令牌的 `sub/aud/scope/exp` 与不透明 `https://api.openai.com/auth` 元数据；ID token 的套餐字段**未文档化**，需登录后实测 | 若可得显示在账号行；否则不显示，不猜测 |
| 套餐使用是否启用 | 授予 scope | ✅ | 「已连接但未启用套餐使用」时提示重新授权 |
| 访问令牌到期 / 刷新令牌寿命 | `expires_in`、`saved_at`（刷新令牌 30 天轮换） | ✅ 本地推算 | 描述行「凭据有效至 …」 |
| 已注册客户端 ID、主机 ID | 回调签发的 `client_id`、本地 `ext_agent_host_id` | ✅ | 仅脱敏显示（后 6 位），供排障 |
| 模型目录（名称、slug、可见性、支持的推理档位） | `GET /v1/models`（`models[]`：`slug`、`display_name`、`visibility`、`supported_reasoning_levels`） | ✅ | 「可用模型 N 个」+ 刷新按钮；模型选择仍在模型服务商页 |
| 最近一次错误（含结构化错误码，如 `subscription_sharing_usage_limit_exceeded`） | 传输层捕获 | ✅ | 订阅授权块底部提示；额度类错误附「管理用量」按钮 |
| 「管理用量」入口 | 固定链接 `https://chatgpt.com/settings/usage` | ✅ | 按钮打开系统浏览器 |
| 额度百分比 / 重置时间 | ❌ SIWC 无额度 API | 仅当响应头带有配额字段时才可能（**待实测**：观察 `/v1/responses` 是否返回类似 `x-codex-*` 的头） | 归 ai-usage |
| Codex 可执行路径、刷新间隔 | — | — | 归 ai-usage（已有） |

设置页布局（官方皮肤 `SettingsSection/SettingItem/SettingNote`，改动即时生效、无保存按钮）：

```text
ChatGPT 订阅授权 · v0.1.0
  [状态标题]  user@example.com（套餐使用已启用）        [断开连接]
             描述：凭据有效至 12-06 14:30 · 刷新令牌 30 天内有效 · 客户端 …a1b2c3
  [未连接时]  [Continue with ChatGPT]（进行中显示取消；等待浏览器授权）
  [提示]      在模型服务商中添加 ChatGPT，然后从列表中选择模型。
  [模型]      可用模型 N 个：gpt-…、gpt-…                      [刷新]
  [用量]      套餐额度由「AI 用量监控」插件显示                  [管理用量]
手机配对（二期）
  [为手机授权] 生成配对码   [手机配对码] 输入后导入
```

### 4.2 与 copilot 设置页的对应关系

| copilot | chatgpt | 差异原因 |
| --- | --- | --- |
| GitHub 设备码 + 轮询 | 系统浏览器 OAuth + `127.0.0.1` 回调 | OpenAI 不提供设备码给 SIWC；回调需本地监听 |
| 连接后换短时 Copilot 令牌 | 直接用 1 小时访问令牌，到期前刷新 | SIWC 访问令牌即推理凭据 |
| 恢复码（AES-GCM 加密访问令牌，密钥即恢复码） | 手机配对码（同一加密方案） | 用于无回调监听能力的移动端 |

### 4.3 手机配对（二期）

参考图的「手机配对」解决的是移动端没有 loopback 监听、无法完成 OAuth 的问题（图中文案：先在手机 ChatGPT 插件设置页生成配对码，再粘贴到桌面端，使用同一账号和工作区完成浏览器授权）。对应实现：

1. 手机端生成随机配对码（AES-GCM 密钥，本地保存）；
2. 桌面端粘贴配对码，用它加密本次授权得到的凭据（复用 copilot `auth.ts` 的 `saveRecoveryCredential`，AES-GCM + AAD），输出一段加密凭据串；
3. 手机端粘贴凭据串，用本地配对码解密（`readRecoveryCredential`）并写入 `secretStorage`，随后可销毁配对码。

前提与未验证项：

- 移动端加载路径不得触碰 `require('node:http')`（只在桌面点击「连接」时动态 require），清单改回 `platforms: ["all"]`；
- 同一 `issued client_id` 可跨主机复用，但每个主机要有自己的 `ext_agent_host_id`（官方「一个客户端多个主机」），导入时为手机生成新的主机 ID；
- `secretStorage` 在移动端的可用性未验证，需真机确认。

首版先做桌面端，`platforms: ["desktop"]`。

## 5. 与 ai-usage 的联动（用量统一交给 ai-usage）

分工：**chatgpt 插件只负责授权、账号信息、模型目录与错误提示；所有额度/用量展示都在 ai-usage**（参考图把「Codex 用量 / 可执行路径 / 刷新间隔」放进 ChatGPT 插件，本方案不做这种重复）。

- 现状：`ai-usage` 的 Codex 目标靠 spawn `codex app-server` → `account/rateLimits/read`，要求本机装了 CLI 并 `codex login`；Copilot 目标靠 `type==='copilot'` 连接 + secretStorage 令牌。
- SIWC 无额度 API，因此 **不能**像 Copilot 那样直接拉百分比。ai-usage 的改动：
  1. `classifyConnections` 识别 `type==='chatgpt'`，新增 `kind:'chatgpt'` 目标，标题「ChatGPT」；副标题显示账号邮箱（来自 chatgpt 插件 `data.json` 的非敏感快照，经 `pluginManager.readData('chatgpt')` 读取，不碰 secretStorage）。
  2. 读数来源按优先级：
     - 若实测 `/v1/responses` 响应头带配额字段：chatgpt 插件把最近一次快照写入 `data.json.usage`，ai-usage 直接显示窗口百分比与重置时间（无需 CLI）；
     - 否则若本机 Codex CLI 可用且已登录（Plus 的 5 小时额度在所有应用间共享）：复用现有 `fetchCodexReading` 显示窗口，并在副标题标注「经 Codex CLI 读取，需为同一账号」；
     - 否则只显示「已连接 / 需重新登录 / 上次错误码」，卡片提供「管理用量」打开 `chatgpt.com/settings/usage`。
  3. chatgpt 插件在收到 `subscription_sharing_usage_limit_exceeded` 时写入 `data.json.lastError`，ai-usage 下一次轮询即显示「已达套餐上限」，而不必等 CLI 读数；推理成功后 chatgpt 插件清除 `lastError`（已实现）。
- 不建议为了用量去走路线 B（有 `/codex/usage` 但不合规）。

## 6. 风险与待实测项

| 项 | 说明 | 处理 |
| --- | --- | --- |
| 工具形态 | 官方只说「namespace 或 additional_tools」；社区（relmio 实测、senpi、magpie）用 `additional_tools` + 扁平 function 两轮工具调用成功 | 已按 `additional_tools` 实现，本地 mock 验证了请求体形状与工具调用解析；真机验证多轮工具调用 |
| reasoning | `/v1/models` 返回 `supported_reasoning_levels`，说明 `reasoning:{effort}` 应可用，但未实测 | 目录已把档位映射到 `reasoning.efforts`；委托 `openai_responses` 是否把 `reasoning.effort` 写入请求体待真机确认，失败则删除该字段 |
| 非流式聚合 | `generate()` 需要我们把 SSE 聚合为完整 response JSON | ✅ 已实现并经本地 mock 验证（`generate()` 返回文本/推理/工具调用与 usage） |
| 聚合错误的状态码 | 合成 429 后委托抛出的 `AI_APICallError` 未带 `status`（HTTP 层 429 则带） | 错误码已写入 `data.json.lastError`，ai-usage 以此识别额度错误；不依赖 status |
| 地区 | 403 `permitted serving region`：OpenAI 不对中国大陆提供服务，`api.openai.com`/`auth.openai.com` 需用户自行具备可达网络（本机实测当前可达） | 文档说明，不做代理逻辑 |
| 套餐类型展示 | ID token 是否带 `chatgpt_plan_type` 等字段未文档化 | 登录后解码 ID token 实测；拿不到就不显示 |
| 额度快照 | SIWC 未文档化任何配额响应头 | 登录后观察 `/v1/responses`/`/v1/models` 响应头；有则写入 `data.json.usage` 供 ai-usage，无则走 CLI/错误码兜底 |
| 移动端 | 无 Node 回调服务器；`secretStorage` 移动端可用性未验证 | 首版 `platforms: ["desktop"]`；二期按 §4.3 做手机配对 |
| 许可证 | 官方 DevKit（`openai/sign-in-with-chatgpt-devkit`, `@siwc/local`）为 **Noncommercial License**，与 MIT 仓库不兼容 | **不引入**，按文档自行实现（约 300 行） |
| 条款 | 不得做通用 API 网关、不得多账号轮换、不得收费 | 插件只注册本应用的模型工厂；不做账号池 |
| 预览期 | 标注 Preview，限制可能变化 | 错误处理保留原始状态/`error.code`/request id |
| 仅登录的续期 | 仅身份授权没有 `refresh_token`：访问令牌 1 小时后到期，无法刷新 | 到期按终止性错误处理（`sign_in_expired`：清凭据、保留登记、提示重新登录）；断开时无可撤销会话，直接清本地 |
| `prolite` 识别 | 本机 Codex 桌面端登录令牌的 `chatgpt_plan_type=prolite`（Pro $100 档），帮助中心只列 Go/Plus/Pro/Business；openai/codex issue #29243 显示其限流器把 prolite 当 plus | 未实测 SIWC 是否接受；若被拒应返回 `subscription_sharing_user_not_eligible`，按原文展示 |

## 7. 实施里程碑

1. ✅ **已完成（2026-12-05）**：`plugins/chatgpt`。`src/siwc.ts`（协议：发现文档校验、PKCE、授权 URL、回调解析、换码/刷新/撤销、ID token JWKS 验签）、`src/loopback.ts`（`127.0.0.1` 回调监听，首选 1455、被占用回退随机端口，`node:http` 仅在登录时 require）、`src/auth.ts`（`ChatGptAuth`：登录/重新授权/换账号、刷新串行化与令牌轮换、终止性刷新错误清凭据、撤销后清本地）、`src/snapshot.ts`（data.json 非敏感快照：`hostId`/`registration`/`account`/`lastError`）、`src/settingsView.tsx` + `src/i18n.ts`、`src/main.ts`。凭据只存 secretStorage（`xdb-ai-chatgpt-credentials`）。
   - 应用内已验证：`loaded`/`errors: []`；授权 URL 参数正确（`dynamic_agent_client`、`ext_agent_host_id`、scope/resource、S256）；回调 state 不匹配 / `access_denied` / 缺 code / 假 code 换码（OpenAI 返回 `invalid_grant`）四条失败分支；重新授权（已登记 `oaiapp_…` + `login_hint`，无 `agent_name_hint`）与「使用其他账号」两条路径；取消/卸载后端口释放；禁用→启用后 `hostId` 保留、状态恢复；授权端点对该请求返回 302 到登录页（无 `invalid_client`）。
   - 待用户真机验证：浏览器登录后的换码、ID token 验签（是否带套餐字段）、访问令牌刷新。
   - 增补（2026-12-05，Free 账号实测）：完整 scope → 授权页提示套餐不含该权限，换码 `invalid_grant`；新增 **仅登录模式**（设置页「仅登录（不使用套餐）」，scope=`openid profile email`、无 `resource`）与**换码回退**（带 `resource` 被拒后去掉 `resource` 重试一次，命中「套餐使用未启用」分支）。首版仅登录 scope 误含 `offline_access`（它属于套餐使用 scope，不会被授予）→ 换码 200 但无 `refresh_token` → `invalid_token_response`；已改为 `refresh_token` 可选、错误信息列出缺失字段名。**仅登录链路已真机通过**（Free 账号：`status=planUsageDisabled`、账号邮箱/昵称正确、无刷新令牌、访问令牌 1 小时）。
2. ✅ **已完成（2026-12-05）**：`src/transport.ts` + `src/models.ts` + `src/factory.ts`（规则见 §4），`src/main.ts` 注册模板与工厂，设置页新增「模型」（可用模型 N 个 + 刷新）与「套餐用量」（管理用量）两行，`src/i18n.ts` 补文案。应用内验证（Free 账号无套餐资格，推理链路用本地 mock 服务器 + 临时 `httpClients` 客户端转发 `api.openai.com`/`auth.openai.com`，测试后凭据与 data.json 已还原）：
   - 禁用 → 工厂与模板消失；启用 → `loaded`、工厂 `chatgpt` 与模板重新出现，无孤儿注册；
   - `/v1/models` → 401（令牌吊销）→ 自动走刷新端点（带 `resource`）→ 轮换后的令牌重试成功；目录隐藏项被过滤、推理档位映射正确；
   - `generate()`：SSE 聚合为完整消息（reasoning / text / tool_call、finishReason、usage）；`stream()`：增量 reasoning / text / tool_call + usage；
   - 实际发出的请求体：无内部头、无 `max_output_tokens`、`system→developer`、`additional_tools` 输入项、无顶层 `tools/tool_choice`、`store:false, stream:true`；
   - `response.failed`（`subscription_sharing_usage_limit_exceeded`）：`generate()` 抛 `AI_APICallError`、`stream()` 抛 `AI_StreamProviderError`，`data.json.lastError.code` 写入该错误码；流无终态：抛错并写入 `stream_incomplete`；
   - 非 OpenAI 目标带内部头的请求被拒绝（`unexpected_endpoint`）。
   - 待有资格套餐真机验证：真实 `additional_tools` 接受度、`reasoning.effort` 透传、多轮工具调用、响应头是否含配额字段。
3. ✅ **已完成（2026-12-05）**：`ai-usage` v0.5.0 识别 `type:'chatgpt'`（§5）。`classifyConnections` 新增 `kind:'chatgpt'` 目标；`fetchChatGptReading` 经 `pluginManager.readData('chatgpt')` 读非敏感快照（不触碰 secretStorage）：已登录 → 卡片显示邮箱、「未启用套餐」标签或上次错误码的中文提示（`subscription_sharing_usage_limit_exceeded` →「已达套餐上限」等，未知码显示原码与文案）、未登录 → 错误卡片「请先在 ChatGPT 插件中完成登录」；卡片内「管理用量」按钮打开 `chatgpt.com/settings/usage`。配套改动：chatgpt 插件推理成功（`response.completed|incomplete`）时清除 `lastError`，避免已恢复的错误一直显示。未做：按 Codex CLI 读数合并显示（Codex 目标本就独立列出）；`data.json.usage` 额度快照解析待真机确认响应头后再加。
   - 应用内验证（临时添加 ChatGPT 连接，验证后移除、快照还原）：四种快照（套餐未启用 / 额度超限 / 未知错误码 / 未登录）的读数与底部弹层卡片文案均正确；卡片内渲染「管理用量」按钮；底部状态项显示 `ChatGPT —`；移除连接后目标随之消失，GLM/DeepSeek/Copilot 读数不受影响。
4. 按 AGENTS.md §7 清单验证（加载/卸载释放/重载/设置即时生效/typecheck/deploy），再 `docs:readme` 提交。

## 8. 与官方 `chatgpt-plan` 插件的对比（2026-12-06 逆向其打包产物 `main.js` 3.1MB）

应用官方随后发布了同题插件 `chatgpt-plan`（v0.1.0，`displayName: ChatGPT`）。它把四件事做在一个插件里：SIWC 登录、Codex CLI 用量（桌面）、手机配对、手机端用量；**用量与「套餐」标签全部来自 Codex 凭据，与 SIWC 无关**，印证了 §1/§5「SIWC 无额度 API」的结论。

| 维度 | 官方 chatgpt-plan | 本仓库 chatgpt + ai-usage | 结论 |
| --- | --- | --- | --- |
| SIWC 端点/scope/端口/agent 名 | 完全一致（`auth.openai.com/api/accounts/*`、`openid profile email offline_access resource.invoke chatgpt.tokens.use.direct`、`127.0.0.1:1455/auth/callback`、`agent_name_hint=Obsidian Components`） | 一致 | — |
| ID token | 只解码 claims 校验 iss/aud/exp/nonce/sub，**不验签**；端点写死，不做发现 | JWKS RS256 验签 + 发现文档校验 | 保留本实现（更严） |
| 仅登录 / 套餐未启用 | 不支持：换码后 scope 不含 `chatgpt.tokens.use.direct` 直接报错 | 支持仅登录模式与「套餐使用未启用」状态 | 保留（Free 账号需要） |
| 重新授权 | 带 `id_token_hint`，拒绝换账号、拒绝同 refresh_token | 带 `login_hint`，区分「重新授权 / 使用其他账号」 | 等价 |
| 请求头 | 令牌与 API 请求都显式设置 `User-Agent`（注释：令牌端点要求应用的明确身份） | 同样显式设置：发现/令牌/撤销/JWKS 与 SIWC API 请求带 `navigator.userAgent`（缺失时回退 `obsidian-components-chatgpt`） | 已对齐 |
| 传输接入方式 | 自建包装 http 传给插件内的 AI SDK 工厂 | `httpClients.installClient` + 内部头（copilot 同款） | 等价 |
| 401 重试 | 仅当 `WWW-Authenticate` 含 `error="invalid_token"` 才刷新重试 | 同款判定；响应未带 `WWW-Authenticate` 时仍按令牌失效重试（无法排除过期的情况），明确为其它错误（如 `insufficient_scope`）不再无谓刷新 | 已收紧 |
| 请求体改写 | 只删不支持字段 + 强制 `store:false, stream:true`；**不改 system 角色、不改工具形态** | 自适应：先发 `siwc` 形态（`system→developer`、`tools→additional_tools`），HTTP 400 且 `error.param` 指向 `input`/`tools`/`tool_choice`（或消息提到这些字段）时换 `native` 形态（官方做法）重试一次，成功则记住；换后仍被拒则恢复原形态 | 已实现；真机确认后可固定为其中一种 |
| `generate()` | 由 `stream()` 聚合 | HTTP 层聚合 SSE 为完整 response JSON | 等价 |
| 模型目录 | 只映射 `slug/display_name`，**失败时静默返回 `[]`**（未登录也能先添加服务商） | 工厂 `listModelInfos` 失败回退 `[]`、`getModelInfo` 回退仅含 ID（未登录/未启用套餐也能先添加服务商）；目录本身仍映射 name + reasoning 档位，设置页「模型」行直接读目录、照常显示失败原因 | 已对齐 |
| 用量数据 | 桌面：`codex app-server` `account/read` + `account/rateLimits/read`，含 **`rateLimitResetCredits`（Bank 额度）**；手机：`chatgpt.com/backend-api/wham/usage` + `wham/rate-limit-reset-credits`（Bearer Codex 令牌 + `ChatGPT-Account-ID`） | ai-usage 读同一 RPC：先 `account/read`，非 ChatGPT 登录报「请先运行 codex login」；窗口 + Bank 额度（可用个数与各项到期时间）；时间戳按秒 ×1000（原实现直接当毫秒用，且多解了一层 `result` 导致窗口恒为空，已修）；Windows 下 `.cmd/.bat` 经 cmd.exe 启动（Node ≥ 20.12 直接 spawn 抛 `EINVAL`） | 已对齐 |
| 手机配对 | 配对码 `xdb1.urn:uuid:<installationId>.<uuid>.<key>`（AES-GCM-256），桌面用临时 `CODEX_HOME` 跑 `codex account/login/start` 取得 Codex 凭据，与 SIWC 凭据一起加密写入 `data.json.phoneHandoff`，手机解密导入 | 未实现（§4.3 二期） | 二期按此协议实现 |
| 状态项 | 自带 `chatgpt-codex-usage` footer | ai-usage footer | 等价 |
| 并存 | 模板同名「ChatGPT」、同用 1455 端口 | 同 | 同时安装时模板列表会出现两个 ChatGPT，仅同时登录时才会抢端口 |

## 9. 参考

- 官方总览：<https://developers.openai.com/siwc/token-sharing-open-source>
- 注册与登录：<https://developers.openai.com/siwc/token-sharing-open-source/sign-in>
- 账号与会话（刷新/撤销/凭据安全）：<https://developers.openai.com/siwc/token-sharing-open-source/profiles-and-sessions>
- 模型与推理：<https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference>
- Preview 限制：<https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations>
- 错误与恢复：<https://developers.openai.com/siwc/token-sharing-open-source/errors-and-recovery>
- Token 参考：<https://developers.openai.com/siwc/token-sharing-open-source/token-reference>
- Cookbook（Electron 示例 Paste Perfect）：<https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt>
- SIWC 条款（2026-11-04 生效）：<https://openai.com/policies/sign-in-with-chatgpt-terms/>
- 帮助中心「在其他应用中使用 ChatGPT 套餐」：<https://help.openai.com/en/articles/20001542>
- DevKit（Noncommercial，不引入）：<https://github.com/openai/sign-in-with-chatgpt-devkit>
- 路线 B 参考（仅供对比，不采用）：Codex CLI 登录源码 `codex-rs/login/src/server.rs`；<https://github.com/router-for-me/CLIProxyAPI/issues/6240>（维护者对比两条路线的评估）
- 请求体改写的社区实现：senpi `packages/ai/src/api/openai-responses.ts#shapeSiwcRequest`、magpie `internal/provider/chatgpt_api.go#siwcBody`
