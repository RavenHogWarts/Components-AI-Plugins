# 应用服务总览（88 项 · 2026-12-06 抓取）

> 由 `scripts/snapshot-api.mjs` 从 `docs/api/snapshot.json` 生成，请勿手改。方法签名见 `api/services.md`，
> 类型索引见 `api/symbols.md`，完整声明见 `vendor/ai-api/index.d.ts`；重新抓取步骤见 AGENTS.md §4。

## 核心容器与应用能力

| 服务 | 说明 | 文档 ID |
| --- | --- | --- |
| agentManager | Create, query, update, and delete saved Agent definitions with reusable instructions, tool choices, and defaults | `@obsidian-components/ai-api#AgentManager` |
| aiApp | Access the AI application APIs from a plugin. Use the named Service for each capability to read its API | `@obsidian-components/ai-api#AiApp` |
| appDataManager | Read and persist application-wide settings such as the default Agent, default model selection, and tool permission mode | `@obsidian-components/ai-api#AppDataManager` |
| atraServices | Internal execution service. Use agentManager, sessionManager, modelProviderManager, toolManager, or hookManager for application operations | `atraServices` |
| attachmentStore | Save imported bytes in shared application attachment storage and return an absolute path | `@obsidian-components/ai-api#AttachmentStore` |
| botProviderManager | Register and query messaging Bot Providers that connect external chats to Agent Sessions | `@obsidian-components/ai-api#BotProviderManager` |
| composerEditorViewService | Register Conversation editor controls and CodeMirror extensions | `@obsidian-components/ai-internal-plugins#ComposerEditorViewService` |
| composerViewService | Register ordered controls in the Composer header or Composer footer | `@obsidian-components/ai-internal-plugins#ComposerViewService` |
| contextUsageService | Estimate model request input tokens and read provider usage for a Session | `@obsidian-components/ai-internal-plugins#ContextUsageService` |
| conversationViewService | Open Sessions and register ordered blocks in the Conversation panel | `@obsidian-components/ai-internal-plugins#ConversationViewService` |
| databaseManager | Open an existing .xdb file by its vault-relative path to query and edit a database programmatically | `@obsidian-components/xdb-api#DatabaseManager` |
| eventBus | Publish and subscribe to live application and Agent execution events, or wait for the next matching event | `@atra/api#EventBusApi` |
| files | Access files by absolute path. Use workspaceManager for paths relative to a Session workspace | `@obsidian-components/ai-api#FileApi` |
| hookManager | Register ordered Agent execution Hooks around Turns, Steps, model requests, and tool calls | `@atra/api#HookManagerApi` |
| httpClient | Send HTTP or HTTPS requests through the application's selected transport | `@atra/api#HttpClient` |
| httpClients | Install an HTTP transport for matching requests or override streaming transport only | `@obsidian-components/ai-api#HttpClients` |
| i18n | Register translation dictionaries for a module or plugin and look up text through its Localizer | `@obsidian-components/ai-api#I18n` |
| interruptionManager | Register definitions for displaying, projecting, and continuing Turn interruptions such as tool approvals and user questions | `@obsidian-components/ai-api#InterruptionManager` |
| markdownRenderer | Render Markdown into a DOM container. Available when the installation supplies a renderer | `@obsidian-components/ai-api#MarkdownApi` |
| mcpManager | Add, update, remove, and look up configured Model Context Protocol (MCP) servers | `@atra/mcp#McpManager` |
| messageTransformerManager | Register ordered transforms that append, prepend, or replace content on matching newly created messages | `@atra/api#MessageTransformerManager` |
| modelProviderManager | Manage saved provider and model settings, register factories, and create provider and model clients | `@atra/api#ModelProviderManagerApi` |
| modelProviderTemplateManager | Register and list presets for provider settings pages and observe template changes | `@obsidian-components/ai-api#ModelProviderTemplateManagerApi` |
| obsidianApp | Access the native Obsidian App, including the Vault, Workspace, and MetadataCache | `obsidianApp` |
| obsidianEditorExtensions | Install native CodeMirror 6 extensions in Obsidian note editors for features such as inline suggestions and selection actions | `@obsidian-components/ai-api#ObsidianEditorExtensions` |
| panelViewManager | Register, look up, and open application pages by ID | `@obsidian-components/ai-api#PanelViewManager` |
| pluginManager | Find installed plugins, check load status, and enable, disable, or delete them | `@obsidian-components/ai-api#PluginManager` |
| pluginStyleSheets | Internal service that applies plugin styles to application windows. Put a plugin stylesheet in xdb-ai/styles.css | `pluginStyleSheets` |
| sessionListView | Open the Session List panel or mount the list in a DOM container. Extend it with ordered items such as banners, buttons, and links | `@obsidian-components/ai-internal-plugins#SessionListViewService` |
| sessionManager | Create, update, or delete Agent Sessions, fork a conversation branch, and read saved history | `@obsidian-components/ai-api#SessionManager` |
| sessionMessageInboxManager | Manage queued user messages, observe Inbox changes, and deliver messages to Turns | `@atra/api#SessionMessageInboxManager` |
| sessionToolApprovalService | Manage tool permission modes and handlers. Request, list, and resolve tool approvals in a Session | `@obsidian-components/ai-internal-plugins#SessionToolApprovalService` |
| settingsPanelService | Register Settings pages and groups, observe changes, and open the Settings view at a page | `@obsidian-components/ai-api#SettingsPanelService` |
| skillManager | Register Skill sources and observe source changes. Discover Skills by source, name or path and delete selected Skill directories | `@atra/skill#SkillManager` |
| toolManager | Register, remove, and look up Agent Tools, and observe registration changes | `@atra/api#ToolManagerApi` |
| transcriptFactory | Create the Transcript that follows a Session: it interprets the Session's events with the rules of transcriptProjectorManager and keeps up with every update | `@obsidian-components/ai-api#TranscriptFactory` |
| transcriptProjectorManager | Register and observe rules that turn recorded Session events into Transcript nodes | `@obsidian-components/ai-api#TranscriptProjectorManager` |
| webSearchProviderManager | Register and list providers for the web_search and web_fetch Agent Tools | `@obsidian-components/ai-internal-plugins#WebSearchProviderManager` |
| workspaceManager | Create, update, order, and remove workspaces. Use getWorkspaceFileApi for paths relative to a registered directory | `@obsidian-components/ai-api#WorkspaceManager` |
| yaml | Parse YAML text and serialize JSON-compatible values as YAML | `@obsidian-components/ai-api#YamlApi` |

## 系统内置功能（system.*）

| 服务 | 说明 | 文档 ID |
| --- | --- | --- |
| system.agent-folder | Makes saved Markdown Agent definitions available in the app. Use agentManager to manage Agents | `system.agent-folder` |
| system.conversation | Provides the Conversation panel for sending messages and reviewing replies. Use conversationViewService to open or extend it | `system.conversation` |
| system.editor-references | Suggests files, folders, and Agents after @ and Skills after / | `system.editor-references` |
| system.enter-to-submit | Sends the message with Enter in AI message editors | `system.enter-to-submit` |
| system.mcp | Provides the list_server_tools and call_server_tool Agent Tools for configured MCP servers. Use mcpManager to manage servers | `system.mcp` |
| system.model-providers | Makes built-in model providers available in Settings. Use modelProviderManager to configure connections and models | `system.model-providers` |
| system.new-conversation | Starts a new Conversation in the current workspace panel | `system.new-conversation` |
| system.obsidian-editor | Supports native Obsidian note editor extensions. Use obsidianEditorExtensions to add an extension | `system.obsidian-editor` |
| system.plugin-panel | Adds a shortcut to AI Settings in the Session List | `system.plugin-panel` |
| system.session-list | Provides the searchable Session List. Use sessionListView to extend it or sessionManager to manage Sessions | `system.session-list` |
| system.settings | Provides the Settings view for models, Agents, Skills, MCP servers, and plugins. Use settingsPanelService to open or extend it | `system.settings` |
| system.skills | Provides the skill Agent Tool to load Skills during a Session. Use skillManager to manage Skills | `system.skills` |
| system.system-info-reminder | Records the Session working directory, execution time and environment in the model context | `system.system-info-reminder` |
| system.tool-output | Truncates long tool results and links to the complete text saved in the Session | `system.tool-output` |

## 官方与外部插件（plugin.*）

| 服务 | 说明 | 文档 ID |
| --- | --- | --- |
| plugin.agent-group-chat | Chat with a group of configured Agents in one conversation | `plugin.agent-group-chat` |
| plugin.agents-md | 自动读取仓库根目录的 AGENTS.md 作为项目工作指南，在 Agent 执行仓库任务前注入模型上下文 | `plugin.agents-md` |
| plugin.ai-usage | 监控已配置模型的用量（GLM/DeepSeek/Codex CLI/GitHub Copilot），支持正向/逆向显示与按模型开关 | `plugin.ai-usage` |
| plugin.ask-user-tool | Provides the ask_user Agent Tool to ask the user questions and wait for answers | `@obsidian-components/ai-internal-plugins#AskUserPlugin` |
| plugin.auto-session-title | Generates titles for new conversations. Configure the title model, prompt, and fallback length | `@obsidian-components/ai-internal-plugins#TitleSettings` |
| plugin.bash-tool | Provides the bash Agent Tool to run shell commands on desktop. Configure the shell and command timeouts | `@obsidian-components/ai-internal-plugins#BashToolSettingsData` |
| plugin.bot-send-tool | Provides the bot_send Agent Tool to send files and progress updates to the chat connected to the current Session | `plugin.bot-send-tool` |
| plugin.chatgpt | 通过 Sign in with ChatGPT 授权使用 ChatGPT 订阅内的模型（用量由 ai-usage 插件负责） | `plugin.chatgpt` |
| plugin.context-usage | Measures model request inputs and displays context usage in the Composer | `plugin.context-usage` |
| plugin.context-usage/composer |  | `plugin.context-usage/composer` |
| plugin.copilot | 通过设备授权使用 GitHub Copilot 模型（无用量检查，额度由 ai-usage 插件负责） | `plugin.copilot` |
| plugin.creator | Provides the Creator Agent and the query_services, inspect_docs, and execute_js Agent Tools for discovering APIs and configuring plugins | `plugin.creator` |
| plugin.desktop-proxy | Streams HTTP responses through Obsidian on desktop. Use http to send requests | `plugin.desktop-proxy` |
| plugin.dev-hot-reload | 开发工具：部署文件变化时自动重载对应插件，deploy 即时生效 | `plugin.dev-hot-reload` |
| plugin.editor-context | Adds the active Obsidian note or selected text to message drafts. Configure the default or toggle a draft with /Context | `@obsidian-components/ai-internal-plugins#EditorContextSettings` |
| plugin.feishu-bot | Chat with an AI Agent through Feishu / Lark. Direct messages to the bot start or continue an Agent session | `plugin.feishu-bot` |
| plugin.file-read-tools | Provides Agent Tools to read and search workspace files and open them where supported. Use files for programmatic reads | `plugin.file-read-tools` |
| plugin.file-write-tools | Provides Agent Tools to write, edit, move, and delete workspace files. Use files for programmatic changes | `plugin.file-write-tools` |
| plugin.live-session-title | 根据对话最新内容持续更新会话标题；支持按会话 ID、标题正则、Agent 名单排除，可配置标题模型与提示词 | `plugin.live-session-title` |
| plugin.mobile-connection | Helps model connections that fail on mobile. Select which existing model connections use Obsidian networking | `@obsidian-components/ai-internal-plugins#MobileConnectionSettings` |
| plugin.next-suggestion | Proposes the next user message after each completed turn; Tab accepts it, typing dismisses it | `plugin.next-suggestion` |
| plugin.playwright | Browse, interact and extract content using persistent authenticated browser profiles | `plugin.playwright` |
| plugin.ravenhogwarts-plugin-updater | RavenHogWarts 插件更新器（非官方）：在 AI 设置的插件列表中为声明了更新来源（extensions['io.github.ravenhogwarts.plugins'].update）的插件提供检查/更新按钮，从 GitHub Releases 或版本清单获取新版本，下载覆盖后自动重载 | `plugin.ravenhogwarts-plugin-updater` |
| plugin.session-compaction | Summarizes earlier messages in long conversations. Configure when to summarize, which model to use, and what the summary should cover | `@obsidian-components/ai-internal-plugins#SessionCompactionPlugin` |
| plugin.session-compaction/editor |  | `plugin.session-compaction/editor` |
| plugin.session-notification | Shows system notifications when a conversation finishes, encounters an error, or needs a reply or tool approval | `plugin.session-notification` |
| plugin.session-toc | 在对话窗口侧边提供会话内目录（TOC）：悬浮预览各轮次用户输入内容，点击快速滚动跳转到对应轮次 | `plugin.session-toc` |
| plugin.subagent | Provides the run_agent Agent Tool to delegate work to another Agent. Use sessionManager to find the resulting child Sessions | `plugin.subagent` |
| plugin.todo-tool | Provides the todo_write Agent Tool to track Session tasks and show progress in the conversation | `@obsidian-components/ai-internal-plugins#TodoPlugin` |
| plugin.tool-approval-view | Asks the user to approve tool calls when a Session requires approval. Set the default for new Sessions in plugin settings | `@obsidian-components/ai-internal-plugins#ToolApprovalPlugin` |
| plugin.tool-approval-view/editor |  | `plugin.tool-approval-view/editor` |
| plugin.turn-loading-style | 自定义对话处理中的加载动画与提示文字 | `plugin.turn-loading-style` |
| plugin.web-search | Provides the web_search and web_fetch Agent Tools to search the web and read pages. Use webSearchProviderManager to configure providers | `plugin.web-search` |
| plugin.workspace-management | 工作区增强，设置中逐项开关：拖拽会话到其他工作区；删除工作区按钮默认关闭（可强制彻底删除会话），优先使用官方「更多 → 删除工作区」 | `plugin.workspace-management` |
