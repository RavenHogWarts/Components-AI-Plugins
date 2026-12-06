# 服务方法速查

> 由 `scripts/snapshot-api.mjs` 生成（2026-12-06 抓取），请勿手改。每个 Service 的接口成员签名与注释摘要；
> 完整注释、示例与关联类型见 `vendor/ai-api/index.d.ts`（按文档 ID 或符号名 grep）。

## agentManager → AgentManager

> `@obsidian-components/ai-api#AgentManager` · Create, query, update, and delete saved Agent definitions with reusable instructions, tool choices, and defaults

```ts
register(agent: AgentData, signal?: AbortSignal): Promise<Cleanup>;   // * * Register a read-only definition for this plugin load without writing an Agent file. * Rejects an empty ID or an ID already present in the Store, including another registration. * The Store captures a copy and sets writable to false. Existing records are never replaced. * Cancellation before admission rejects; cancellation after admission withdraws the definition. * Successful admission and withdrawal publish the existing agent.added and agent.removed events. * @param agent - A complete definition with a stable, unique, nonempty ID. * @param signal - Cancels admission or withdraws this registration after admission. * @returns An idempotent release that withdraws only this registration. It does not delete saved data or Sessions. * @throws If the definition cannot be admitted or the registration is already cancelled.
```

## aiApp → AiApp

> `@obsidian-components/ai-api#AiApp` · Access the AI application APIs from a plugin. Use the named Service for each capability to read its API

```ts
readonly applicationContext: ApplicationContext;   // * The shared Summer application context supplied during assembly.
readonly i18n: I18n;   // * Register translations and look up text in the application's language.
readonly agentManager: AgentManager;   // * Find and manage saved Agent definitions.
readonly sessionManager: SessionManager;   // * Manage Session records and trees, start, stop or resume Turns, and read execution history.
readonly sessionMessageInboxManager: SessionMessageInboxManager;   // * Manage queued user messages and deliver them to Session Turns.
readonly hookManager: HookManagerApi;   // * Register Hooks around Agent execution.
readonly messageTransformerManager: MessageTransformerManager;   // * Register transforms that change new messages before saving.
readonly interruptionManager: InterruptionManager;   // * Manage plugin definitions for interpreting Turn interruptions and offering views and continuation actions.
readonly transcriptProjectorManager: TranscriptProjectorManager;   // * Manage the projection rules that interpret Session events as Transcript nodes.
readonly transcriptFactory: TranscriptFactory;   // * Create live Transcripts that project Session history and ongoing execution into displayable nodes.
readonly modelProviderManager: ModelProviderManagerApi;   // * Manage provider settings, model configurations and factories.
readonly modelProviderTemplateManager: ModelProviderTemplateManagerApi;   // * Manage provider presets for settings pages.
readonly toolManager: ToolManagerApi;   // * Register or find tools that Agents can call.
readonly eventBus: EventBusApi;   // * Publish or subscribe to live application and Agent execution events.
readonly panelViewManager: PanelViewManager;   // * Register, find, and open application pages.
readonly files: FileApi;   // * File access by absolute path. Use `vault:/…` inside the Vault and system absolute paths on desktop. * For paths relative to a Session's Workspace, use workspaceManager.getWorkspaceFileApi(workspaceId).
readonly appDataManager: AppDataManager;   // * Read and save application-wide defaults.
readonly pluginManager: PluginManager;   // * Find, enable, reload, and configure installed plugins.
readonly skillManager: SkillManager;   // * Discover, read, and manage Skills.
readonly botProviderManager: BotProviderManager;   // * Register messaging Bot Providers and find their Bots.
readonly mcpManager: McpManager;   // * Configure MCP servers and access their remote tools.
readonly httpClient: HttpClient;   // * Send HTTP requests and read complete or streamed responses.
```

## appDataManager → AppDataManager

> `@obsidian-components/ai-api#AppDataManager` · Read and persist application-wide settings such as the default Agent, default model selection, and tool permission mode

```ts
get(): AppData;   // * Read the current usable values. Reading does not persist defaults or discard opaque data. Treat it as immutable.
path(...parts: readonly string[]): AbsolutePath;   // * * Resolve relative path parts under this application's initial data folder, without I/O. * Returns a `vault:/…` absolute path under the root selected at application creation. * @throws When a path is absolute or leaves the data folder.
on(eventName: AppDataUpdatedEvent['type'], listener: EventListener<AppDataUpdatedEvent>): () => void;   // * Observe successful writes. The returned function releases only this subscription.
update(change: AppDataChange): Promise<void>;   // * * Transform the latest usable application settings synchronously. * Persist each supplied replacement, including equal values, while retaining opaque source data and unedited missing fields. * @param change - A synchronous immutable replacement; undefined skips the write. Must not perform I/O. * @returns Resolves after persistence and publication; rejects without publishing on failure. * @throws When the application has stopped accepting data writes.
```

## attachmentStore → AttachmentStore

> `@obsidian-components/ai-api#AttachmentStore` · Save imported bytes in shared application attachment storage and return an absolute path

```ts
save(bytes: Uint8Array, mediaType?: string, fileName?: string): Promise<AbsolutePath>;   // * Save a copy of the bytes and return its `vault:/…` absolute path after writing succeeds.
```

## botProviderManager → BotProviderManager

> `@obsidian-components/ai-api#BotProviderManager` · Register and query messaging Bot Providers that connect external chats to Agent Sessions

```ts
add(provider: BotProvider, signal?: AbortSignal): Promise<void>;   // * Register a unique nonempty Provider ID and read its initial Bots. Cancellation withdraws this registration.
remove(id: string): void;   // * Withdraw synchronously and initiate cleanup. Old cancellation cannot remove a replacement registration.
list(): Promise<readonly BotProvider[]>;   // * Borrow currently registered Providers; an empty collection means none are registered.
getById(id: string): Promise<BotProvider | null>;   // * Borrow one Provider by its stable ID; return null when it is not registered.
```

## composerEditorViewService → ComposerEditorViewService

> `@obsidian-components/ai-internal-plugins#ComposerEditorViewService` · Register Conversation editor controls and CodeMirror extensions

```ts
renderEditor(container: HTMLElement, editorProps: ComposerEditorViewProps): void;   // * Mount in a connected DOM container, or update its existing editor. Removing the container releases the mount.
registerHeaderItem(item: View<ComposerEditorItemViewProps>): void;
unregisterHeaderItem(id: string): void;
listHeaderItems(): readonly View<ComposerEditorItemViewProps>[];
registerFooterItem(item: View<ComposerEditorItemViewProps>): void;
unregisterFooterItem(id: string): void;
listFooterItems(): readonly View<ComposerEditorItemViewProps>[];
registerCodemirrorExtension(id: string, extension: EditorExtension): void;   // * Install into existing and future Composer editors.
unregisterCodemirrorExtension(id: string): void;
listCodemirrorExtensions(): readonly EditorExtension[];
on<Type extends ComposerEditorViewEvent['type']>(eventName: Type, listener: EventListener<Extract<ComposerEditorViewEvent, { readonly type: Type; }>>): () => void;   // * Reload the changed collection. Release the subscription when done.
```

## composerViewService → ComposerViewService

> `@obsidian-components/ai-internal-plugins#ComposerViewService` · Register ordered controls in the Composer header or Composer footer

```ts
registerHeaderItem(item: View<ComposerViewProps>): void;
unregisterHeaderItem(id: string): void;
listHeaderItems(): readonly View<ComposerViewProps>[];   // * Read the ordered header items. The snapshot is stable until the collection changes.
registerFooterItem(item: View<ComposerViewProps>): void;
unregisterFooterItem(id: string): void;
listFooterItems(): readonly View<ComposerViewProps>[];   // * Read the ordered footer items. The snapshot is stable until the collection changes.
on<Type extends ComposerViewEvent['type']>(eventName: Type, listener: EventListener<Extract<ComposerViewEvent, { readonly type: Type; }>>): () => void;   // * Reload the changed collection. Release the subscription when done.
```

## contextUsageService → ContextUsageService

> `@obsidian-components/ai-internal-plugins#ContextUsageService` · Estimate model request input tokens and read provider usage for a Session

```ts
estimateTokens(request: ModelRequest, context: UsageContext): number | undefined;   // * Estimate the input of a single request, including system messages and tool definitions.
getLatestUsage(sessionId: string, context: UsageContext): Promise<Usage | undefined>;   // * Read the latest provider usage for this model from a completed main request on the current execution branch.
```

## conversationViewService → ConversationViewService

> `@obsidian-components/ai-internal-plugins#ConversationViewService` · Open Sessions and register ordered blocks in the Conversation panel

```ts
readonly transcript: TranscriptView;
registerBlock(block: View<ConversationViewProps>): void;   // * Order relative to the built-in Transcript (0) and Composer (1000).
unregisterBlock(id: string): void;   // * Withdraw the block registered with this ID. Call from the contributing plugin's onDisposing.
open(options: { readonly container: HTMLElement; readonly defaultContent?: readonly UserMessagePart[]; }): () => Promise<void>;   // * Mount a new draft in an empty container. Await the returned release before reusing the container.
open(): Promise<void>;   // * Open a fresh workspace panel without creating a Session. Resolves when navigation completes.
openSession(sessionId: string, options?: { readonly reuseExisting: boolean; }): Promise<void>;   // * * Open a Session's Conversation in a new tab by default. * Pass `reuseExisting: true` to activate a matching tab in the main workspace when available. * The Conversation may still be loading when this resolves. * @throws If the service is closing or the platform cannot open the Session.
```

## databaseManager → DatabaseManager

> `@obsidian-components/xdb-api#DatabaseManager` · Open an existing .xdb file by its vault-relative path to query and edit a database programmatically

```ts
open(path: string): Promise<Database>;   // * * Open an existing XDB file for queries and changes. * Use the returned Database to read data, edit records, and change database settings. * * @param path - A path relative to the vault root. Include the `.xdb` extension. * @returns A Database ready for queries and changes. * @throws {Error} If the XDB file cannot be opened or its data source is unavailable.
close(database: Database): Promise<void>;   // * * Close a database when your work is complete. * Other pages and tools can continue to use the file. * This call also saves pending changes when no other caller has the database open. * * After a save error, reopen the file and call `flush()` to retry saving. * Do not repeat the failed `close()` call. * * @param database - The Database returned by this Service's `open`, including after a file rename. * @returns Resolves after your use ends and any required save finishes. * @throws {Error} If pending changes cannot be saved.
```

## eventBus → EventBusApi

> `@atra/api#EventBusApi` · Publish and subscribe to live application and Agent execution events, or wait for the next matching event

```ts
publish<Input extends Message>(message: Input | readonly Input[], signal?: AbortSignal): Promise<void>;   // * * Admit and publish one message or a batch; durable facts in a batch belong to one Session. * Save the whole batch before notifying observers in input order. After saving or notification begins, * later cancellation does not alter completion guarantees or cancel observers' work. * * @param message - Messages interpreted and validated by the owning publisher. * @param signal - Cancels admission; an already aborted signal rejects with its reason before saving or notification. * @returns Resolves after admission and initiation of notification, without waiting for observers' long-running work. * @throws If admission fails, a pre-admission signal is aborted, or durable publication is requested after closure. * Temporary notifications after closure are ignored.
subscribe(listener: EventListener<Message>): () => void;   // * * Observe future messages without replaying history. * * @param listener - The message observer. * @returns An idempotent subscription release owned by the subscriber. * @throws If the bus is already closed.
once(predicate: (message: Message) => boolean, signal?: AbortSignal): Promise<Message>;   // * * Await the first future message matching the predicate, without replaying history or advancing its publisher. * Unsubscribe on a match, predicate failure, cancellation or bus closure. This wait is process-local; * callers needing recovery first query saved facts. * * @param predicate - Selects a future message; a thrown error rejects this wait. * @param signal - Cancels only this wait. * @returns The first matching message. * @throws If the predicate fails, the signal is cancelled, or the bus closes before a match.
```

## files → FileApi

> `@obsidian-components/ai-api#FileApi` · Access files by absolute path. Use workspaceManager for paths relative to a Session workspace

```ts
on?<Type extends FileChangeEvent['type']>(eventName: Type, listener: EventListener<Extract<FileChangeEvent, { readonly type: Type; }>>): () => void;   // * Observe changes from storage that publishes them. Both event paths use absolute paths.
getFile(path: FilePath): Promise<FileInfo | undefined>;   // * Look up a file or directory and return its absolute path with its spelling and symbolic link name preserved. * Missing targets return undefined.
stat(path: FilePath): Promise<FileStat | undefined>;   // * Metadata only, without enumerating children. Missing paths return undefined.
readText(path: FilePath): Promise<string>;   // * Read UTF-8 text; reject when the resource cannot be read.
read(path: FilePath): Promise<Uint8Array>;   // * Read binary contents; reject when the resource cannot be read.
write(path: FilePath, content: string | Uint8Array): Promise<void>;   // * Create or replace UTF-8 text or bytes, creating missing parent directories.
process(path: FilePath, change: (current: string | undefined) => string | undefined): Promise<void>;   // * * Atomically transform the latest UTF-8 text. Undefined input means the file is * missing; undefined output leaves it unchanged. A thrown error writes nothing. * Creates missing parent directories only when the callback produces text. * Atomicity includes creation at this path; unrelated paths progress independently.
list(path: FilePath): Promise<readonly FileInfo[]>;   // * List all direct files and directories, including hidden entries and links with valid targets. * A missing or non-directory path fails.
move(source: FilePath, destination: FilePath): Promise<void>;   // * Move a file/directory, creating parents. An existing destination fails.
remove(path: FilePath): Promise<void>;   // * Permanently remove a file or directory, including all children. Missing paths are a no-op.
trash(path: FilePath): Promise<void>;   // * Move a file/directory to trash. Never falls back to permanent deletion; missing paths are a no-op.
append(path: FilePath, content: string | Uint8Array): Promise<void>;   // * * Append UTF-8 text or bytes to an existing file, without adding a newline. * Missing files and directories fail. Content writes at the same normalized * path are serialized; unrelated paths progress independently.
mkdir(path: FilePath): Promise<void>;   // * Create a directory and missing parents. Existing directories, including the root, are a no-op.
copy(source: FilePath, destination: FilePath): Promise<void>;   // * * Recursively copy a file or directory tree: files, binaries and empty folders, * leaving the source unchanged. Never overwrites: a missing source or an existing * destination fails. On failure, clean up only what this call created; if that * cleanup fails too, reject with an AggregateError carrying both errors.
getAbsolutePath(path: FilePath): AbsolutePath;   // * * Return the absolute path to pass to file operations or include in AI data and output. * Uses path strings only. Does not check whether the file exists. * @throws When the path has an unsupported form or leaves an explicit Vault root.
getSystemPath(path: FilePath): SystemPath;   // * * Return the native address for the result of getAbsolutePath. Map Vault paths into the native Vault directory. * System paths also normalize parent segments. Do not store the result or show it to a model or user. * @throws When the path is unsupported or native filesystem access is unavailable.
getObsidianPath(path: FilePath): ObsidianPath;   // * * Return the Obsidian API address for a path inside the Vault. `vault:/a/b.md` returns `a/b.md`. * `vault:/` returns `/`. * Use the result only as an Obsidian API argument. Do not store it or show it to a model or user. * When you need to distinguish Vault paths, call getAbsolutePath and check for the `vault:/` prefix. * @throws When the path is unsupported or outside the Vault.
getAbsolutePathFromObsidianPath(obsidianPath: ObsidianPath): AbsolutePath;   // * * Convert an Obsidian Vault path such as `TFile.path` before including it in a message, completion, context, or tool result. * `a/b.md` returns `vault:/a/b.md`. `/` and the empty string denote the Vault root and return `vault:/`. * Always interprets the input from the Vault root, including on a WorkspaceFileApi. * @throws For any other input that starts with `/`, or for a drive prefix, UNC root, parent segment (`..`), * backslash, protocol prefix, or NUL character.
```

## hookManager → HookManagerApi

> `@atra/api#HookManagerApi` · Register ordered Agent execution Hooks around Turns, Steps, model requests, and tool calls

```ts
register(hook: AgentHook, ownerId: string, signal: AbortSignal, order?: number): symbol;   // * * Register an independent contribution; order defaults to zero and the signal owns only this contribution. * * @param hook - Execution and projection callbacks supplied by the feature. * @param ownerId - The contribution owner's identity. * @param signal - Ends eligibility for future entries into this contribution. * @param order - Ascending invocation order; equal values retain registration order. * @returns The independent registration ref.
unregister(ref: symbol): void;   // * Withdraw a contribution from future entries; already entered results remain subject to the owning domain's acceptance rules.
aroundTurnExecution(context: TurnExecutionContext, next: TurnExecutionHookNext): Promise<void>;   // * Wrap one Turn advancement. The Turn checks cancellation and pending interruptions before accepting completion.
aroundStep(context: StepHookContext, next: StepHookNext): Promise<void>;   // * Wrap one Step; successful completion means this Step's result has been accepted.
aroundModelRequest(context: ModelRequestHookContext, next: ModelRequestHookNext): Promise<ModelResponse>;   // * Wrap one logical model request and return a candidate response.
aroundToolCall(context: ToolCallHookContext, next: ToolCallHookNext): Promise<ToolResult>;   // * Wrap one tool call and return a candidate result.
beforeToolCalls(context: ToolCallsHookContext): Promise<void>;   // * Invoke contributions before executing the unfinished tool-call batch.
projectContext(events: readonly EventData[], turnId: string, model: ModelInfo, sessionData?: Readonly<SessionData>, signal?: AbortSignal): Promise<Message[]>;   // * * Build base messages from the selected facts, then await each active projector in order and * return the resulting message list for this read. Cancellation of the owning signal propagates * to the reader; a contribution withdrawn after entry keeps its returned result. * * @see {@link AgentHook.projectContext} for guidance on choosing a message extension.
```

## httpClient → HttpClient

> `@atra/api#HttpClient` · Send HTTP or HTTPS requests through the application's selected transport

```ts
request(request: HttpRequest): Promise<HttpResponse<ArrayBuffer>>;   // * * Send a request and collect the complete body as bytes before resolving. * @param request - URL, optional method, headers, body and transport cancellation signal. * @returns The status, lowercase headers and collected body, including HTTP error responses. * @throws If transport I/O fails or the requested redirect policy is unsupported.
stream(request: HttpRequest): Promise<HttpResponse<ReadableStream<Uint8Array> | null>>;   // * * Return a readable response body. Transports may deliver bytes as they arrive or collect the * complete response before returning a single chunk. No header timing or chunk boundaries are guaranteed. * Consumers read or cancel the body; cancellation follows the transport's support.
```

## httpClients → HttpClients

> `@obsidian-components/ai-api#HttpClients` · Install an HTTP transport for matching requests or override streaming transport only

```ts
installClient(client: HttpClient, matches: (request: HttpRequest) => boolean, signal: AbortSignal): Cleanup;   // * * Select a client for both request and stream when matches returns true. * Match at call time; callbacks must be synchronous and must not send requests. * Aborting signal or calling the returned cleanup immediately withdraws this registration. * Withdrawal does not cancel borrowed clients or requests already assigned to them. * Rejects registration after application shutdown or cancellation.
installStreamClient(client: HttpClient): Cleanup;   // * * Override only stream access, leaving complete requests with the existing selection. * Used by the desktop streaming plugin. Cleanup restores the preceding selection. * The creator cancels its own requests after withdrawing the registration.
```

## i18n → I18n

> `@obsidian-components/ai-api#I18n` · Register translation dictionaries for a module or plugin and look up text through its Localizer

```ts
readonly language: string;   // * The implementation's canonical language, fixed for this instance.
get<Name extends keyof I18nNamespaces>(namespace: Name): Readonly<I18nNamespaces[Name]> | undefined;   // * * Read a registered namespace's immutable translation snapshot for this application. * Returns undefined if the namespace is unavailable or the application has closed.
register<T extends Texts<T>>(namespace: string, translations: Translations<T>): Localizer<T>;   // * * Register a module's translations and return its typed text lookup. * English is required. Matching uses the requested language, Chinese aliases, the base language, then English. * Registration exposes an immutable snapshot; text functions are retained without being executed. * Rejects duplicate namespaces, invalid dictionaries, or registration after application shutdown. * The registering owner releases the Localizer after its consumers; borrowers never dispose the service.
```

## interruptionManager → InterruptionManager

> `@obsidian-components/ai-api#InterruptionManager` · Register definitions for displaying, projecting, and continuing Turn interruptions such as tool approvals and user questions

```ts
register(definition: InterruptionDefinition<AiApp>, signal?: AbortSignal): symbol;   // * * Register one contribution; the latest registration with this type becomes effective. * @param definition - A definition with a nonempty interruption type. * @param signal - Withdraws only this contribution on cancellation; an already aborted signal rejects admission. * @returns An independent ref used to withdraw this contribution. * @throws If the type is empty, admission is cancelled, or this service is disposed.
unregister(ref: symbol): void;   // * Withdraw only this ref, restoring a preceding definition if present. Unknown refs are harmless.
getRegistration(type: string): InterruptionRegistration | undefined;   // * Read the effective definition and its activation signal; undefined means no registration exists.
get(type: string): InterruptionDefinition<AiApp> | undefined;   // * Read the effective definition for this type, or undefined when none is registered.
list(): readonly InterruptionDefinition<AiApp>[];   // * Read one effective definition per registered type.
listContinuable(interruptions: readonly Interruption[]): readonly Interruption[];   // * Return unresolved requests only when every pending type has a continuation handler; otherwise return an empty array.
on<Type extends InterruptionDefinitionEvent['type']>(eventName: Type, listener: EventListener<Extract<InterruptionDefinitionEvent, { readonly type: Type; }>>): () => void;   // * Observe future effective-definition changes. The subscriber releases the returned subscription.
```

## markdownRenderer → MarkdownApi

> `@obsidian-components/ai-api#MarkdownApi` · Render Markdown into a DOM container. Available when the installation supplies a renderer

```ts
render(content: string, container: HTMLElement, signal: AbortSignal): Promise<void>;   // * * Replace the container contents after Markdown renders successfully. Keep the signal active while using the result. * Aborting releases the render's resources and prevents a pending render from changing the container. * The caller owns the container. Abort a pending render before starting its replacement. * A completed render can stay active until the replacement succeeds. * @throws If rendering fails or the signal is aborted before rendering completes.
```

## mcpManager → McpManager

> `@atra/mcp#McpManager` · Add, update, remove, and look up configured Model Context Protocol (MCP) servers

```ts
containsMcpServer(agent: AgentData, serverId: string): boolean;   // * Check whether the Agent definition selects this server ID independently of its configuration and connection.
getServer(id: string): Promise<McpServer | null>;   // * Borrow a configured server without connecting it; null when absent.
listServers(): Promise<readonly McpServer[]>;   // * Borrow configured servers without connecting them; each server owns its connection state.
addServer(config: McpServerData): Promise<void>;   // * Persist a new declaration; invalid or duplicate identities and names reject.
updateServer(config: McpServerData): Promise<void>;   // * Persist a replacement and reconcile the connection; unknown identities reject.
removeServer(id: string): Promise<void>;   // * Remove a declaration and release its connection; missing identities are a no-op.
on<Type extends McpServerEvent['type']>(eventName: Type, listener: EventListener<Extract<McpServerEvent, { readonly type: Type; }>>): () => void;   // * Observe service changes on the shared bus; the subscriber owns the returned release.
```

## messageTransformerManager → MessageTransformerManager

> `@atra/api#MessageTransformerManager` · Register ordered transforms that append, prepend, or replace content on matching newly created messages

```ts
register(transformer: MessageTransformer): void;   // * Register a Transformer with a unique, nonempty identity.
unregister(transformer: MessageTransformer): void;   // * Withdraw this exact registration from subsequent message creation.
list(): readonly MessageTransformer[];   // * Current Transformers in registration order.
```

## modelProviderManager → ModelProviderManagerApi

> `@atra/api#ModelProviderManagerApi` · Manage saved provider and model settings, register factories, and create provider and model clients

```ts
readonly providerFactories: readonly ModelProviderFactory[];   // * Registered implementations in matching order, lowest order first and then registration order.
registerProviderFactory(factory: ModelProviderFactory): void;   // * Replace the registration for this type. Reject unsafe integer orders. Registration emits no settings events.
unregisterProviderFactory(type: string): void;   // * Withdraw a factory by type without deleting settings or closing existing clients.
getProviderByName(name: string): Promise<ModelProviderConfig | null>;   // * Read saved settings by name, or null when absent, even if no implementation is installed.
getProviders(): Promise<ModelProviderConfig[]>;   // * Return all saved configurations in selection order, including unavailable providers.
addProvider(config: ModelProviderConfig): Promise<ModelProviderConfig>;   // * Append a provider. Reject duplicate names or invalid settings and return the saved configuration on success.
updateProvider(name: string, config: ModelProviderConfig): Promise<ModelProviderConfig>;   // * Replace an existing provider by its original name. Renaming emits removed then added. Reject missing or conflicting names.
removeProvider(name: string): Promise<void>;   // * Remove a provider by name. Ignore an absent provider.
reorderProviders(names: readonly string[]): Promise<void>;   // * Set the complete order and emit model.providers.changed. Reject missing, duplicate or unknown names.
getModelConfig(ref: ModelRef): Promise<ModelConfig | null>;   // * Read saved model settings without matching a factory or querying capabilities. Return null when absent.
getModelConfigs(providerName: string): Promise<ModelConfig[]>;   // * List configured models in display order. Return [] for an absent provider.
addModelConfig(providerName: string, model: ModelConfig): Promise<ModelConfig>;   // * Append a model and return its saved settings. Reject missing providers and duplicate IDs.
updateModelConfig(ref: ModelRef, model: ModelConfig): Promise<ModelConfig>;   // * Replace a model by its original reference. Reject missing entries and conflicting IDs.
removeModelConfig(providerName: string, modelId: string): Promise<void>;   // * Remove a model from the provider. Ignore missing entries.
reorderModelConfigs(providerName: string, modelIds: readonly string[]): Promise<void>;   // * Set the complete model order. Reject missing providers and missing, duplicate or unknown model IDs.
createModelProviderClient(config: ModelProviderConfig): ModelProviderClient | null;   // * Bind saved settings or a draft locally. Return null if no factory can serve the configuration.
createModelClient(ref: ModelRef, signal?: AbortSignal): Promise<ModelClient>;   // * * Create a fresh client for a saved reference. The caller reuses it for the execution and closes it afterwards. * @param signal Cancels initialization including capability lookup. * @throws If the provider or model is unavailable, creation fails or the caller cancels.
on<T extends keyof ModelProviderEventMap>(type: T, listener: EventListener<ModelProviderEventMap[T]>): () => void;   // * Observe committed changes of one type. Call the returned function to unsubscribe.
```

## modelProviderTemplateManager → ModelProviderTemplateManagerApi

> `@obsidian-components/ai-api#ModelProviderTemplateManagerApi` · Register and list presets for provider settings pages and observe template changes

```ts
register(template: ModelProviderTemplate): symbol;   // * Register a preset and return its removal token. The latest registration for an ID wins.
unregister(token: symbol): void;   // * Remove one registration and restore the previous preset for its ID, if any.
list(): readonly ModelProviderTemplate[];   // * List active presets in registration order.
on<T extends keyof ModelTemplateEventMap>(type: T, listener: EventListener<ModelTemplateEventMap[T]>): () => void;   // * Observe effective template changes by name. Call the returned function to unsubscribe.
```

## obsidianEditorExtensions → ObsidianEditorExtensions

> `@obsidian-components/ai-api#ObsidianEditorExtensions` · Install native CodeMirror 6 extensions in Obsidian note editors for features such as inline suggestions and selection actions

```ts
register(extension: Extension, signal: AbortSignal): void;   // * * Register one independent contribution until its signal is cancelled. * Cancellation withdraws only this registration, including when the same Extension was registered twice. * Registration accepts the contribution synchronously; native reconfiguration is scheduled separately. * It does not wait for editor installation or the contributor's private work to finish. * * @param extension - Native CM6 configuration, including arrays of extensions. * @param signal - The contributing plugin's cancellation signal. * @throws If the signal is already cancelled or this service has been disposed.
```

## panelViewManager → PanelViewManager

> `@obsidian-components/ai-api#PanelViewManager` · Register, look up, and open application pages by ID

```ts
registerView(view: PanelView): void;   // * Register a unique ID. Each successful registration has a new identity.
unregisterView(viewId: string): void;   // * Withdraw the registration. The registering service owns its resources.
getViews(): PanelView[];   // * * Read all current panel registrations. * Each registered ID appears once, regardless of how many times the panel is mounted.
getView(viewId: string): PanelView | undefined;   // * Read the stable panel registration for this ID.
openView(viewId: string, params?: ViewParams, mode?: PanelOpenMode): Promise<void>;   // * * Open a registered panel in the selected workspace location and await navigation. * Defaults to a new tab. `panel` opens on the left. * @throws If the panel is unregistered, the workspace is unavailable, or navigation fails.
on<Type extends PanelViewEvent['type']>(eventName: Type, listener: EventListener<Extract<PanelViewEvent, { readonly type: Type; }>>): () => void;   // * Observe registration changes. Call the returned function when the observation ends.
```

## plugin.ask-user-tool → AskUserPlugin

> `@obsidian-components/ai-internal-plugins#AskUserPlugin` · Provides the ask_user Agent Tool to ask the user questions and wait for answers

```ts
on<Type extends AskUserEvent['type']>(eventName: Type, listener: EventListener<Extract<AskUserEvent, { readonly type: Type; }>>): () => void;   // * * Receive future matching events without replay. Read business data from event.payload.payload. * Match answers by sessionId and event.payload.requestId. Unsubscribe with the returned function. * Plugin unload also ends delivery.
```

## plugin.auto-session-title → TitleSettings

> `@obsidian-components/ai-internal-plugins#TitleSettings` · Generates titles for new conversations. Configure the title model, prompt, and fallback length

```ts
readonly maxLength?: number;   // * Positive integer limit for generated and fallback titles. Defaults to 60 characters.
readonly model?: ModelRef;   // * Title model; omitted follows the session's model.
readonly prompt?: string;   // * Title instruction; blank uses the built-in prompt.
```

## plugin.bash-tool → BashToolSettingsData

> `@obsidian-components/ai-internal-plugins#BashToolSettingsData` · Provides the bash Agent Tool to run shell commands on desktop. Configure the shell and command timeouts

```ts
readonly defaultTimeoutSeconds?: number;   // * Timeout when the call omits one. Defaults to 120 seconds. Use an integer from 1 to maxTimeoutSeconds.
readonly maxTimeoutSeconds?: number;   // * Largest timeout a call can request. Defaults to 600 seconds. Use an integer from 1 to 3600.
readonly shellPath?: string;   // * Shell executable. Omit or leave blank to use the platform default.
```

## plugin.editor-context → EditorContextSettings

> `@obsidian-components/ai-internal-plugins#EditorContextSettings` · Adds the active Obsidian note or selected text to message drafts. Configure the default or toggle a draft with /Context

```ts
readonly defaultEnabled?: boolean;   // * Defaults to true. Use false to start new drafts without the active note or selection.
```

## plugin.mobile-connection → MobileConnectionSettings

> `@obsidian-components/ai-internal-plugins#MobileConnectionSettings` · Helps model connections that fail on mobile. Select which existing model connections use Obsidian networking

```ts
readonly providers?: readonly string[];   // * Unique, nonempty connection names. Omit or use an empty array to clear the selection.
```

## plugin.session-compaction → SessionCompactionPlugin

> `@obsidian-components/ai-internal-plugins#SessionCompactionPlugin` · Summarizes earlier messages in long conversations. Configure when to summarize, which model to use, and what the summary should cover

```ts
on<Type extends CompactionEvent['type']>(eventName: Type, listener: EventListener<Extract<CompactionEvent, { readonly type: Type; }>>): () => void;   // * Observe future events across Sessions. Unsubscribe with the returned function. Unload also ends delivery.
```

## plugin.todo-tool → TodoPlugin

> `@obsidian-components/ai-internal-plugins#TodoPlugin` · Provides the todo_write Agent Tool to track Session tasks and show progress in the conversation

```ts
on(eventName: TaskUpdatedEvent['type'], listener: EventListener<TaskUpdatedEvent>): () => void;   // * Observe future events across Sessions. Unsubscribe with the returned function. Unload also ends delivery.
```

## plugin.tool-approval-view → ToolApprovalPlugin

> `@obsidian-components/ai-internal-plugins#ToolApprovalPlugin` · Asks the user to approve tool calls when a Session requires approval. Set the default for new Sessions in plugin settings

```ts
on<Type extends ToolApprovalEvent['type']>(eventName: Type, listener: EventListener<Extract<ToolApprovalEvent, { readonly type: Type; }>>): () => void;   // * * Receive future matching events without replay. Read business data from event.payload.payload. * Match answers by sessionId and event.payload.requestId. Unsubscribe with the returned function. * Plugin unload also ends delivery.
```

## pluginManager → PluginManager

> `@obsidian-components/ai-api#PluginManager` · Find installed plugins, check load status, and enable, disable, or delete them

```ts
list(): Promise<readonly PluginInfo[]>;   // * Read valid, uniquely named installed packages and their current load states. Discovery has no load side effects.
get(id: string): Promise<PluginInfo | undefined>;   // * Read current information by manifest ID. Returns undefined when the plugin is absent.
enable(id: string): Promise<void>;   // * * Persist the enable preference and start the latest package when needed. * Resolves after immediately available initialization, including when required Services are still missing. * An explicit call retries a failed load. Rejects when saving or this load attempt fails.
disable(id: string): Promise<void>;   // * * Persist the disabled preference and release the current load and its registrations. * A previously admitted load can be disabled after its package disappears. * Resolves after cleanup. Rejects when saving or cleanup fails.
delete(id: string): Promise<void>;   // * Disable an external plugin, then trash its package. If trash fails, the plugin stays disabled.
readData(id: string): Promise<JsonValue | undefined>;   // * Read saved JSON for an installed plugin. Returns undefined when its data file is absent.
writeData(id: string, value: JsonValue): Promise<void>;   // * Replace the entire saved JSON value. Await saving before applying data in a dependent operation.
on<Type extends PluginEvent['type']>(eventName: Type, listener: EventListener<Extract<PluginEvent, { readonly type: Type; }>>): () => void;   // * * Observe changes made by the Manager and transitions of registered plugins. * Read list or get for external changes to package files. Release the subscription when finished.
```

## sessionListView → SessionListViewService

> `@obsidian-components/ai-internal-plugins#SessionListViewService` · Open the Session List panel or mount the list in a DOM container. Extend it with ordered items such as banners, buttons, and links

```ts
open(): Promise<void>;   // * Open the standalone panel. Resolves when workspace navigation completes and rejects on failure.
open(container: HTMLElement): () => Promise<void>;   // * * Mount the list in a caller-owned, empty container using default navigation and the document's styles. * Call and await the returned release function before reusing the container. * @throws If the service is closing or the container already has a Session List mounted by this service.
registerItem(item: View<Record<string, never>>): void;
unregisterItem(id: string): void;   // * Withdraw the item registered with this ID. Call from the contributing plugin's onDisposing.
```

## sessionManager → SessionManager

> `@obsidian-components/ai-api#SessionManager` · Create, update, or delete Agent Sessions, fork a conversation branch, and read saved history

```ts
resolveDefaults(agent?: string, model?: ModelRef): Promise<SessionConfig<AgentData>>;   // * * Preview the Agent, model, and reasoning settings for a new Session. Omit `agent` to follow the * app's default Agent, with the first available Agent as a fallback. Omit `model` to use the first * available choice from the Agent's model, the app's default model, and the model catalog. * Explicit selections must be available. Return the full Agent definition and the model settings.
```

## sessionMessageInboxManager → SessionMessageInboxManager

> `@atra/api#SessionMessageInboxManager` · Manage queued user messages, observe Inbox changes, and deliver messages to Turns

```ts
list(sessionId: string): Promise<readonly InboxItem[]>;   // * Return queued user messages in delivery order.
getById(sessionId: string, messageId: string): Promise<InboxItem | null>;   // * Read one pending item by its `UserMessage` ID.
submit(sessionId: string, message: UserMessage, previousTurnId?: string, signal?: AbortSignal): Promise<string>;   // * * Return the `UserMessage` ID. Start a Turn directly when the Session is idle and the Inbox is * empty. Otherwise save the message to the Inbox for delivery when idle. If starting a Turn fails, * keep the original message and the error in the Inbox.
sendNow(sessionId: string, messageId: string, previousTurnId?: string, signal?: AbortSignal): Promise<string | null>;   // * Start the specified item immediately, replacing local unfinished work. An explicit parent overrides the item's parent. Take the item before launch. Return its Turn ID, or null if absent. A launch failure appends the original item with the error and rejects.
take(sessionId: string, messageId: string): Promise<InboxItem | null>;   // * Withdraw and return the pending item, or null if no longer pending.
delete(sessionId: string, messageId: string): Promise<boolean>;   // * Delete a pending item and report whether it was removed.
save(sessionId: string, items: readonly InboxItem[], signal?: AbortSignal): Promise<void>;   // * Replace pending content and order. A successful save emits items.changed.
on<Type extends MessageInboxEvent['type']>(eventName: Type, listener: EventListener<Extract<MessageInboxEvent, { readonly type: Type; }>>): () => void;   // * Observe successful Inbox writes. Release the subscription with the returned function.
```

## sessionToolApprovalService → SessionToolApprovalService

> `@obsidian-components/ai-internal-plugins#SessionToolApprovalService` · Manage tool permission modes and handlers. Request, list, and resolve tool approvals in a Session

```ts
registerPermissionMode(definition: ToolPermissionModeDefinition): void;   // * Add a selectable mode. Reject an empty or already registered ID or a nonfinite order.
unregisterPermissionMode(id: string): void;   // * Remove a mode by ID. The ID can be registered again after removal.
listPermissionModes(): readonly ToolPermissionModeDefinition[];   // * List all available modes in display order.
getPermissionModeById(id: string): ToolPermissionModeDefinition | undefined;   // * Return the available mode with this ID, or undefined.
on(eventName: ToolPermissionModeChangedEvent['type'], listener: EventListener<ToolPermissionModeChangedEvent>): () => void;   // * Observe changes to the available modes. Call the returned function to end this subscription.
registerToolPermissionHandler(definition: ToolPermissionHandlerDefinition): void;   // * * Add an approval rule for matching calls in any registered mode. Reject an empty or already registered ID. * Use the matching handler's rule when present. Otherwise use the mode's default rule. * Each call can match one handler per mode. Multiple matches stop the tool batch before execution.
unregisterToolPermissionHandler(id: string): void;   // * Remove the handler with this ID, including during plugin disposal. Calls without a matching handler use the mode rule.
listToolPermissionHandlers(): readonly ToolPermissionHandlerDefinition[];   // * List the registered handlers in registration order.
getToolPermissionHandlerById(id: string): ToolPermissionHandlerDefinition | undefined;   // * Return the registered handler with this ID, or undefined.
request(context: ToolCallsHookContext): Promise<void>;   // * * Check eligible calls against the current Session and all its ancestors. * Request approval if any mode requires it or its definition is unavailable. * SessionManager owns the resulting Turn state.
resolve(resolutions: readonly ToolApprovalResolutionInput[], signal?: AbortSignal): Promise<readonly ToolApprovalResult[] | undefined>;   // * * Validate one batch, then save results in submission order. Returns the first result saved for each request * in the same order, or undefined for an invalid or expired batch. An interrupted write can leave earlier * results saved. SessionManager resumes the original Turn when all its pending requests have been answered.
getToolApprovalResult(sessionId: string, requestId: string): Promise<ToolApprovalResult | undefined>;   // * Read the saved result for this request, including after its Turn ends. Returns undefined when no result exists.
listPending(sessionId: string, turnId: string): Promise<readonly ToolApprovalRequest[]>;   // * List unresolved tool approvals in the specified unfinished Turn of this Session.
resolveMode(preferred?: unknown): ToolPermissionMode;   // * Resolve a registered preference or the saved default for a new Session. * Use approval_request when the saved default has no registered definition.
resolveSessionMode(mode: unknown): ToolPermissionMode;   // * * Pass the permissionMode extension from SessionData. An absent value uses approval_request. * An invalid value uses the application default. This lookup does not evaluate ancestor restrictions.
setDefaultMode(mode: string): Promise<void>;   // * * Save the application default for new Sessions. An unsupported value uses the current effective default. * Resolves after the application settings are saved.
```

## settingsPanelService → SettingsPanelService

> `@obsidian-components/ai-api#SettingsPanelService` · Register Settings pages and groups, observe changes, and open the Settings view at a page

```ts
registerItem(item: PanelItem): void;   // * * Register an item or group. IDs are unique across the full panel, regardless of group or source. * @throws If the ID is already registered, including by a legacy plugin settings page.
unregisterItem(id: string): void;   // * Withdraw a registration made with registerItem. Withdrawing a group retains its item registrations.
getItems(): PanelItem[];   // * Return an ordered copy of the registrations, including items whose groups are unavailable.
getItemById(id: string): PanelItem | undefined;   // * Read the current registration by ID. Legacy plugin settings use their manifest ID.
openItem(id: string): Promise<void>;   // * * Select an item, or the first item in a group, in a Settings tab in the main workspace. * Reuse an existing Settings tab there when available and await workspace navigation. * Rejects if the target is unavailable, the group is empty, or the workspace cannot open the view.
on<Type extends 'settings-panel.item.added' | 'settings-panel.item.removed'>(eventName: Type, listener: EventListener<{ readonly type: Type; readonly item: PanelItem; }>): () => void;   // * * Observe added or removed registrations after the current snapshot has changed. Release the subscription when done. * A legacy plugin that replaces its renderer withdraws the old registration and adds the new one in one snapshot.
```

## skillManager → SkillManager

> `@atra/skill#SkillManager` · Register Skill sources and observe source changes. Discover Skills by source, name or path and delete selected Skill directories

```ts
registerSource(source: SkillSource): void;   // * Register an absolute directory. Reject duplicate normalized paths.
unregisterSource(sourcePath: string): void;   // * Withdraw a source without changing its files. An unknown path has no effect.
getSourceByPath(sourcePath: string): SkillSource | null;
getSources(): SkillSource[];
getAllSkills(): Promise<Skill[]>;   // * Read all registered sources. Equal names from different sources remain distinct.
getSkillsBySource(sourcePath: string): Promise<Skill[]>;   // * An unregistered source has no Skills.
getSkillByName(name: string): Promise<Skill[]>;   // * Return all exact matches in source registration order, then path order.
getSkillByPath(skillPath: string): Promise<Skill | null>;   // * Match the exact instruction file path across all sources.
deleteSkill(skillPath: string): Promise<void>;   // * Reject paths outside the discovered selection.
deleteSkillsBySource(sourcePath: string): Promise<void>;   // * Trash only discovered Skill directories. Keep the source and unrelated entries.
deleteSkills(skillPaths: string[]): Promise<void>;   // * Validate all paths before deletion. A later I/O failure does not roll back completed moves.
on(eventName: 'skill-source.added', callback: (source: SkillSource) => void): () => void;   // * Observe a completed registration. Returns the unsubscribe function.
on(eventName: 'skill-source.removed', callback: (sourcePath: string) => void): () => void;   // * Observe a withdrawal. Returns the unsubscribe function.
```

## toolManager → ToolManagerApi

> `@atra/api#ToolManagerApi` · Register, remove, and look up Agent Tools, and observe registration changes

```ts
containsTool(agent: AgentData, toolName: string): boolean;   // * Check whether the Agent definition selects this tool name. Registration and enablement are separate.
register<Input>(tool: Tool<Input>, signal?: AbortSignal): void;   // * * Register a tool, replacing the current entry with the same name without restoring predecessors. * The owner signal and each call's signal jointly constrain execution. * * @param tool - A complete executable Tool definition. * @param signal - Optional registration ownership and cancellation signal.
unregister(name: string): void;   // * Remove the current entry by name; unknown names are harmless. Do not await active calls or invalidate borrowed references.
on<Type extends ToolEvent['type']>(eventName: Type, listener: EventListener<Extract<ToolEvent, { readonly type: Type; }>>): () => void;   // * Observe future tool-registration changes on the shared bus; the borrower releases its own subscription.
```

## transcriptFactory → TranscriptFactory

> `@obsidian-components/ai-api#TranscriptFactory` · Create the Transcript that follows a Session: it interprets the Session's events with the rules of transcriptProjectorManager and keeps up with every update

```ts
create(sessionId: string): Promise<Transcript>;   // * * Create a Transcript that subscribes to this Session and projects it. * * @param sessionId - The observed Session identity; closing the Transcript never cancels or releases it. * @returns A Transcript owned by the caller, who releases its subscriptions with `close()`. * @throws If the Session's current events cannot be interpreted.
```

## transcriptProjectorManager → TranscriptProjectorManager

> `@obsidian-components/ai-api#TranscriptProjectorManager` · Register and observe rules that turn recorded Session events into Transcript nodes

```ts
register(projector: TranscriptProjector): symbol;   // * Register one rule; each call returns an independent ref.
unregister(ref: symbol): void;   // * Withdraw this ref; earlier interpretations remain available.
list(): readonly TranscriptProjector[];   // * Read enabled rules in registration order.
on(eventName: TranscriptProjectorsChangeEvent['type'], listener: EventListener<TranscriptProjectorsChangeEvent>): () => void;   // * Observe collection changes. The observing scenario owns the returned release.
```

## webSearchProviderManager → WebSearchProviderManager

> `@obsidian-components/ai-internal-plugins#WebSearchProviderManager` · Register and list providers for the web_search and web_fetch Agent Tools

```ts
registerProvider(provider: WebSearchProvider, signal: AbortSignal): () => void;   // * * Register a configured provider when ready to accept requests. Reject an empty, reserved or duplicate ID or * a cancelled signal. Aborting the signal or releasing the registration withdraws the provider and cancels * its active requests.
listProviders(): readonly WebSearchProviderData[];   // * List registered providers in registration order.
getDefaultProvider(): string | undefined;   // * Read the saved ID, including a provider that has been withdrawn. An absent ID follows the default route.
setDefaultProvider(providerId: string | undefined): Promise<void>;   // * Save a registered provider for both tools, or clear the ID to use the current model and local fetch.
on<Type extends WebSearchProviderEvent['type']>(eventName: Type, listener: EventListener<Extract<WebSearchProviderEvent, { readonly type: Type; }>>): () => void;   // * Observe registrations or the default provider after it is saved or cleared. Returns an unsubscribe function.
```

## workspaceManager → WorkspaceManager

> `@obsidian-components/ai-api#WorkspaceManager` · Create, update, order, and remove workspaces. Use getWorkspaceFileApi for paths relative to a registered directory

```ts
getWorkspaceFileApi(workspaceId: string | undefined): WorkspaceFileApi;   // * * Access files relative to the registered workspace. Pass undefined for the Vault workspace. * Paths can be interpreted while the directory is offline. File operations report access failures. * @throws When the workspace ID is unknown.
getWorkspaces(): readonly WorkspaceData[];   // * All registrations, including offline directories. The first entry is the Vault.
getById(id?: string): Promise<WorkspaceData | null>;   // * Look up a registration, including offline directories. An omitted ID selects the open Vault.
isAvailable(id?: string): Promise<boolean>;   // * Check whether the registered directory is accessible on this device.
create(data: { readonly id?: string; readonly path: string; readonly name?: string; readonly defaultAgentId?: string; }): Promise<WorkspaceData>;   // * Register an existing directory. Reuses its registration if the optional name agrees.
update(workspace: WorkspaceData): Promise<void>;   // * Update the name and default Agent. The directory and ID stay fixed.
delete(id: string): Promise<void>;   // * Remove a registration. Missing registrations succeed. The default Vault cannot be removed.
reorder(ids: readonly string[]): Promise<void>;   // * Order all registered workspaces other than the fixed first Vault entry by ID.
on<Type extends WorkspaceEvent['type']>(eventName: Type, listener: EventListener<Extract<WorkspaceEvent, { readonly type: Type; }>>): () => void;   // * Observe a committed change. workspaces.changed fires once after each successful mutation.
```

## yaml → YamlApi

> `@obsidian-components/ai-api#YamlApi` · Parse YAML text and serialize JSON-compatible values as YAML

```ts
parse(content: string): unknown;   // * Parse YAML text. The caller validates the result against its data format.
stringify(value: JsonValue): string;   // * Serialize a JSON-compatible value as YAML.
```

---

## 内置插件与系统模块（Service 文档原文）

以下为不带类型声明的 Service 文档：官方插件的设置格式、系统模块的职责说明。

### atraServices

> Internal execution service. Use agentManager, sessionManager, modelProviderManager, toolManager, or hookManager for application operations



### obsidianApp

> Access the native Obsidian App, including the Vault, Workspace, and MetadataCache



### plugin.agent-group-chat

> Chat with a group of configured Agents in one conversation



### plugin.agents-md

> 自动读取仓库根目录的 AGENTS.md 作为项目工作指南，在 Agent 执行仓库任务前注入模型上下文



### plugin.ai-usage

> 监控已配置模型的用量（GLM/DeepSeek/Codex CLI/GitHub Copilot），支持正向/逆向显示与按模型开关



### plugin.bot-send-tool

> Provides the bot_send Agent Tool to send files and progress updates to the chat connected to the current Session



### plugin.chatgpt

> 通过 Sign in with ChatGPT 授权使用 ChatGPT 订阅内的模型（用量由 ai-usage 插件负责）



### plugin.context-usage

> Measures model request inputs and displays context usage in the Composer



### plugin.context-usage/composer

> 



### plugin.copilot

> 通过设备授权使用 GitHub Copilot 模型（无用量检查，额度由 ai-usage 插件负责）



### plugin.creator

> Provides the Creator Agent and the query_services, inspect_docs, and execute_js Agent Tools for discovering APIs and configuring plugins



### plugin.desktop-proxy

> Streams HTTP responses through Obsidian on desktop. Use http to send requests



### plugin.dev-hot-reload

> 开发工具：部署文件变化时自动重载对应插件，deploy 即时生效



### plugin.feishu-bot

> Chat with an AI Agent through Feishu / Lark. Direct messages to the bot start or continue an Agent session



### plugin.file-read-tools

> Provides Agent Tools to read and search workspace files and open them where supported. Use files for programmatic reads



### plugin.file-write-tools

> Provides Agent Tools to write, edit, move, and delete workspace files. Use files for programmatic changes



### plugin.live-session-title

> 根据对话最新内容持续更新会话标题；支持按会话 ID、标题正则、Agent 名单排除，可配置标题模型与提示词



### plugin.next-suggestion

> Proposes the next user message after each completed turn; Tab accepts it, typing dismisses it



### plugin.playwright

> Browse, interact and extract content using persistent authenticated browser profiles



### plugin.ravenhogwarts-plugin-updater

> RavenHogWarts 插件更新器（非官方）：在 AI 设置的插件列表中为声明了更新来源（extensions['io.github.ravenhogwarts.plugins'].update）的插件提供检查/更新按钮，从 GitHub Releases 或版本清单获取新版本，下载覆盖后自动重载



### plugin.session-compaction/editor

> 



### plugin.session-notification

> Shows system notifications when a conversation finishes, encounters an error, or needs a reply or tool approval



### plugin.session-toc

> 在对话窗口侧边提供会话内目录（TOC）：悬浮预览各轮次用户输入内容，点击快速滚动跳转到对应轮次



### plugin.subagent

> Provides the run_agent Agent Tool to delegate work to another Agent. Use sessionManager to find the resulting child Sessions



### plugin.tool-approval-view/editor

> 



### plugin.turn-loading-style

> 自定义对话处理中的加载动画与提示文字



### plugin.web-search

> Provides the web_search and web_fetch Agent Tools to search the web and read pages. Use webSearchProviderManager to configure providers



### plugin.workspace-management

> 工作区增强，设置中逐项开关：拖拽会话到其他工作区；删除工作区按钮默认关闭（可强制彻底删除会话），优先使用官方「更多 → 删除工作区」



### pluginStyleSheets

> Internal service that applies plugin styles to application windows. Put a plugin stylesheet in xdb-ai/styles.css



### system.agent-folder

> Makes saved Markdown Agent definitions available in the app. Use agentManager to manage Agents



### system.conversation

> Provides the Conversation panel for sending messages and reviewing replies. Use conversationViewService to open or extend it



### system.editor-references

> Suggests files, folders, and Agents after @ and Skills after /



### system.enter-to-submit

> Sends the message with Enter in AI message editors



### system.mcp

> Provides the list_server_tools and call_server_tool Agent Tools for configured MCP servers. Use mcpManager to manage servers



### system.model-providers

> Makes built-in model providers available in Settings. Use modelProviderManager to configure connections and models



### system.new-conversation

> Starts a new Conversation in the current workspace panel



### system.obsidian-editor

> Supports native Obsidian note editor extensions. Use obsidianEditorExtensions to add an extension



### system.plugin-panel

> Adds a shortcut to AI Settings in the Session List



### system.session-list

> Provides the searchable Session List. Use sessionListView to extend it or sessionManager to manage Sessions



### system.settings

> Provides the Settings view for models, Agents, Skills, MCP servers, and plugins. Use settingsPanelService to open or extend it



### system.skills

> Provides the skill Agent Tool to load Skills during a Session. Use skillManager to manage Skills



### system.system-info-reminder

> Records the Session working directory, execution time and environment in the model context



### system.tool-output

> Truncates long tool results and links to the complete text saved in the Session



---

## 其他契约（按包）

不属于任何 Service 的类型（View/Tool/Hook/Message/Job 等）。

### @atra/skill

| 符号 | 说明 | 文档 ID |
| --- | --- | --- |
| Skill | A discovered Skill. Its instruction file path identifies the entry across sources | `@atra/skill#Skill` |
| SkillSource | A registered discovery directory identified by its absolute path | `@atra/skill#SkillSource` |

### @atra/mcp

| 符号 | 说明 | 文档 ID |
| --- | --- | --- |
| McpCallResult |  | `@atra/mcp#McpCallResult` |
| McpContent |  | `@atra/mcp#McpContent` |
| McpServer |  | `@atra/mcp#McpServer` |
| McpServerAddedEvent | An MCP server was added. Read its configuration by serverId | `@atra/mcp#McpServerAddedEvent` |
| McpServerData |  | `@atra/mcp#McpServerData` |
| McpServerEvent |  | `@atra/mcp#McpServerEvent` |
| McpServerRemovedEvent | The server left the configured server list | `@atra/mcp#McpServerRemovedEvent` |
| McpServerStatus |  | `@atra/mcp#McpServerStatus` |
| McpServerUpdatedEvent | The saved declaration or live connection changed; re-read the current server by identity | `@atra/mcp#McpServerUpdatedEvent` |
| McpToolDescriptor |  | `@atra/mcp#McpToolDescriptor` |
| McpToolPage |  | `@atra/mcp#McpToolPage` |

### @atra/extension-todo

| 符号 | 说明 | 文档 ID |
| --- | --- | --- |
| TaskItem |  | `@atra/extension-todo#TaskItem` |
| TaskStatus |  | `@atra/extension-todo#TaskStatus` |
| TaskUpdatedEvent | Full saved task list for this Session branch. Match toolCallId to the todo_write call in the same Turn | `@atra/extension-todo#TaskUpdatedEvent` |

### @atra/api

| 符号 | 说明 | 文档 ID |
| --- | --- | --- |
| AgentAddedEvent | The Agent collection accepted a new record | `@atra/api#AgentAddedEvent` |
| AgentData | A complete Agent definition record, without entity behavior; its owner or Store assigns identity | `@atra/api#AgentData` |
| AgentEvent |  | `@atra/api#AgentEvent` |
| AgentHook | Contribute to Agent execution and context projection | `@atra/api#AgentHook` |
| AgentManagerApi | Read and write Agent records through one Store and observe named collection changes | `@atra/api#AgentManagerApi` |
| AgentRemovedEvent | An Agent record was removed from the collection | `@atra/api#AgentRemovedEvent` |
| AgentUpdatedEvent | The Agent collection accepted a record change; current is the accepted data | `@atra/api#AgentUpdatedEvent` |
| AssistantMessage | Narrow role values share the same snapshot contract | `@atra/api#AssistantMessage` |
| AssistantMessagePart | Ordered model output, including provider-executed tool calls and results. Files share one variant; media types describe their contents | `@atra/api#AssistantMessagePart` |
| BaseMessage | Identity and metadata shared by the existing message roles | `@atra/api#BaseMessage` |
| BasePart |  | `@atra/api#BasePart` |
| BeforeToolCallsHook | Participate in business checks before this tool batch; recovery may invoke the hook again. One invocation can request several independently identified interruptions through the context. Answers received before the current advancement exits do not resume it early. Recovery reuses accepted requests and answers instead of creating duplicate requests | `@atra/api#BeforeToolCallsHook` |
| ContextProjectionContext | Selected facts available during model-context projection | `@atra/api#ContextProjectionContext` |
| ContextProjector | Derive a complete message list from the incoming messages, selected facts, and model configuration. Keep the projection free of saved facts and model calls; capture any live material as a fact before projecting it | `@atra/api#ContextProjector` |
| CreateSessionRequest | Initial selections for a new Session. AI resolves omitted selections; standalone Atra requires a complete configuration | `@atra/api#CreateSessionRequest` |
| EventData | An immutable record of a fact that occurred in a Session; durable facts form an append-only log | `@atra/api#EventData` |
| EventListener | A message observer; asynchronous work does not block later publisher work, and failure does not undo admitted facts | `@atra/api#EventListener` |
| EventMessage | An extensible publisher-defined message; its publisher interprets fields and admission rules | `@atra/api#EventMessage` |
| FileDataPart | File content prepared for one Context read. Projection produces it from a FilePart reference; it is never saved as a message fact, so accepted history keeps durable references only | `@atra/api#FileDataPart` |
| FilePart |  | `@atra/api#FilePart` |
| FinishReason | Provider-reported reason why generation ended | `@atra/api#FinishReason` |
| HttpRequest | HTTP(S) input. Redirects follow the client's default behavior unless explicitly manual | `@atra/api#HttpRequest` |
| HttpResponse | HTTP status is returned even for errors; header names are lowercase | `@atra/api#HttpResponse` |
| InboxItem | A copy of a queued message, without execution identity or progress | `@atra/api#InboxItem` |
| Interruption | An interruption snapshot read from saved request and answer facts; it owns no waiting resources or execution commands | `@atra/api#Interruption` |
| InterruptionEvent | Saved requests and accepted answers, paired by requestId within the Session. Plugins can specialize both payloads in their own on method. Match event.payload.type to the request purpose and validate event.payload.payload before delivering the original event | `@atra/api#InterruptionEvent` |
| InterruptionRequest | One business request requiring resolution | `@atra/api#InterruptionRequest` |
| InterruptionRequestedEvent | The Turn accepted an interruption request | `@atra/api#InterruptionRequestedEvent` |
| InterruptionResolution | A complete business answer correlated with its original request by requestId | `@atra/api#InterruptionResolution` |
| InterruptionResolvedEvent | The Turn accepted the first resolution for an interruption request | `@atra/api#InterruptionResolvedEvent` |
| InterruptionStatus | Whether an interruption already has an accepted resolution fact | `@atra/api#InterruptionStatus` |
| JSONSchema | Minimal JSON Schema document, as consumed by an LLM tool definition | `@atra/api#JSONSchema` |
| JsonValue | A value that survives the EventStore JSON persistence boundary unchanged | `@atra/api#JsonValue` |
| Message | Candidate content or an accepted snapshot of a complete message. Narrow by {@link Role} to read its parts | `@atra/api#Message` |
| MessageCreatedEvent | A complete message and all of its content transforms have been accepted together. System instructions remain active along the branch until another system created fact replaces them | `@atra/api#MessageCreatedEvent` |
| MessageDelta | A temporary content increment before the first complete snapshot is accepted | `@atra/api#MessageDelta` |
| MessageInboxEvent | Transient notifications after Inbox writes. Use the message ID to look up a pending item | `@atra/api#MessageInboxEvent` |
| MessageInboxItemAddedEvent | A message entered the queue, including a failed launch returned for retry | `@atra/api#MessageInboxItemAddedEvent` |
| MessageInboxItemRemovedEvent | A message was withdrawn or taken for delivery. Delivery may still fail | `@atra/api#MessageInboxItemRemovedEvent` |
| MessageInboxItemsChangedEvent | Reload this Session’s pending messages after a successful queue write | `@atra/api#MessageInboxItemsChangedEvent` |
| MessageTransform | One change to the current message content; all other fields remain unchanged | `@atra/api#MessageTransform` |
| MessageTransformer | Contribute content changes that should be saved with a new message. For example, keep shared instructions in a system message or capture Git status with a user message. The original message and its transforms are saved together, so replay and fork can recover the version added at creation | `@atra/api#MessageTransformer` |
| ModelClient | A client bound to one model for an execution. Later configuration edits do not change this client | `@atra/api#ModelClient` |
| ModelConfig | User settings, with provider-owned extensions | `@atra/api#ModelConfig` |
| ModelErrorData | Diagnostic data for one failed model request | `@atra/api#ModelErrorData` |
| ModelEvent | Track one local request with modelRequestId. An automatic retry has a schedule before its start. A request with only a start event has an unknown result. The Session stores start and terminal events. These events omit request and response bodies. A later message or processing failure does not change a completed Provider response | `@atra/api#ModelEvent` |
| ModelInfo | Provider-reported model facts, from discovery or bundled catalogs. Never carries user-owned fields: `maxOutputTokens` belongs to ModelConfig | `@atra/api#ModelInfo` |
| ModelInputType | Input format a model can consume | `@atra/api#ModelInputType` |
| ModelOutputType | Output format a model can produce | `@atra/api#ModelOutputType` |
| ModelProviderAddedEvent | Single configuration commits identify the saved name. Observers can reread it without exposing credentials | `@atra/api#ModelProviderAddedEvent` |
| ModelProviderClient | A provider bound to one configuration. The plugin owns any shared authorization state | `@atra/api#ModelProviderClient` |
| ModelProviderConfig | Persisted settings for one named provider. Multiple configurations can use the same implementation | `@atra/api#ModelProviderConfig` |
| ModelProviderEvent | Committed provider configuration changes. Factory registration does not emit these events | `@atra/api#ModelProviderEvent` |
| ModelProviderEventMap | Provider configuration events indexed by their subscription names | `@atra/api#ModelProviderEventMap` |
| ModelProviderFactory | A plugin registers one factory per implementation, independent of saved configurations | `@atra/api#ModelProviderFactory` |
| ModelProviderRemovedEvent | A saved provider was removed or renamed. Stored model references remain intact | `@atra/api#ModelProviderRemovedEvent` |
| ModelProviderUpdatedEvent | A saved provider or one of its configured models changed without renaming the provider | `@atra/api#ModelProviderUpdatedEvent` |
| ModelProvidersChangedEvent | A collection operation, such as reordering configurations, has committed | `@atra/api#ModelProvidersChangedEvent` |
| ModelRef | A model's structured identity: `provider` is the unique provider name and `model` is the server-side model id — never a display name or a local config id. Stored and exchanged as an object; the `provider / model` text is display-only and is never parsed back | `@atra/api#ModelRef` |
| ModelRequest | One model request's read-only messages, tool declarations and request options | `@atra/api#ModelRequest` |
| ModelRequestCancelledEvent | The caller cancelled a started request before a response was accepted | `@atra/api#ModelRequestCancelledEvent` |
| ModelRequestCompletedEvent | The provider returned a response. This does not imply acceptance of an assistant message or Turn completion. Match modelRequestId to the start event in this Session. Step requests have a turnId and a start stepIndex. Independent requests can omit turnId. Usage is optional even on success | `@atra/api#ModelRequestCompletedEvent` |
| ModelRequestFailedEvent | One request attempt failed. Inspect error for provider diagnostics. Automatic retry may follow. A request failure alone does not establish a Turn error | `@atra/api#ModelRequestFailedEvent` |
| ModelRequestHook | Propose a response, or call and await next at most once | `@atra/api#ModelRequestHook` |
| ModelRequestHookContext | Read-only input and execution context for a Step's model request | `@atra/api#ModelRequestHookContext` |
| ModelRequestHookNext | Continue with the established input and return a response awaiting business acceptance | `@atra/api#ModelRequestHookNext` |
| ModelRequestModel | Model details recorded for one request. The record omits credentials | `@atra/api#ModelRequestModel` |
| ModelRequestScheduledEvent | The current advancement scheduled an automatic retry, with a fresh request ID | `@atra/api#ModelRequestScheduledEvent` |
| ModelRequestStartedEvent | Atra accepted the request and saves this event before invoking the model | `@atra/api#ModelRequestStartedEvent` |
| ModelRequestTerminalEvent | A saved request result. Each start event has at most one terminal event | `@atra/api#ModelRequestTerminalEvent` |
| ModelResponse | Complete output of one model request | `@atra/api#ModelResponse` |
| ModelStreamChunk | One ordered update from a streaming request | `@atra/api#ModelStreamChunk` |
| Part | Message content uses text, reasoning and file values, together with tool proposals and results | `@atra/api#Part` |
| PartMetadata |  | `@atra/api#PartMetadata` |
| ReasoningCapabilities | Reasoning controls supported by the provider for one model | `@atra/api#ReasoningCapabilities` |
| ReasoningOptions | A reasoning selection for one request; never persisted on model configuration | `@atra/api#ReasoningOptions` |
| ReasoningPart |  | `@atra/api#ReasoningPart` |
| ReasoningPartMetadata |  | `@atra/api#ReasoningPartMetadata` |
| Role | The message's role in model input | `@atra/api#Role` |
| SessionAgent | Use an ID to follow a registered Agent or supply an inline definition for this Session | `@atra/api#SessionAgent` |
| SessionConfig | Agent and model selection for a Session | `@atra/api#SessionConfig` |
| SessionData | Saved Session metadata. Use SessionManager for messages, Turns and live commands | `@atra/api#SessionData` |
| SessionDataAddedEvent | A Session record was inserted | `@atra/api#SessionDataAddedEvent` |
| SessionDataEvent | SessionStore notifications. These changes are not saved in Turn history | `@atra/api#SessionDataEvent` |
| SessionDataRemovedEvent | A Session record was removed | `@atra/api#SessionDataRemovedEvent` |
| SessionDataUpdatedEvent | A Session record was saved. Read the current record by ID | `@atra/api#SessionDataUpdatedEvent` |
| SessionEvent | Observe Session changes through sessionManager.on. Filter by sessionId, then by turnId for one Turn. SessionData changes and streaming deltas are transient. Read saved execution facts with getSessionEvents or getTurn. A Session may also contain requests outside a Turn | `@atra/api#SessionEvent` |
| SessionInfo | Read-only Session details with current execution status, history, and branch ends | `@atra/api#SessionInfo` |
| SessionManagerApi | Manage Session records, conversation branches, and Turn execution. Await each command before calling another operation that depends on its result. Queries return snapshots | `@atra/api#SessionManagerApi` |
| SessionModelConfig | A provider-qualified model and the reasoning settings to use with it | `@atra/api#SessionModelConfig` |
| SessionStatus | idle has no unfinished Turn; running has an active advancement; interrupted awaits an answer; unknown has unfinished work without a live advancement | `@atra/api#SessionStatus` |
| Step | One logical iteration that accepts an assistant message and all required tool results | `@atra/api#Step` |
| StepCancelledEvent | Cancelling a Turn cancels its unfinished Step. Completed Steps retain their results | `@atra/api#StepCancelledEvent` |
| StepCompletedEvent | A Step accepted all required messages and action results | `@atra/api#StepCompletedEvent` |
| StepEvent | Events for starting and ending a Step | `@atra/api#StepEvent` |
| StepHook | Enter before the Step reads context; successful completion must call and await next exactly once | `@atra/api#StepHook` |
| StepHookContext | Context available when wrapping a decision and action-processing cycle | `@atra/api#StepHookContext` |
| StepHookNext | Advance the remaining Step work; resolution means the Step result has been accepted | `@atra/api#StepHookNext` |
| StepStartedEvent | A Step started | `@atra/api#StepStartedEvent` |
| StepTerminalEvent | The two terminal events for a Step. A failure or interruption can leave it open | `@atra/api#StepTerminalEvent` |
| SystemMessage |  | `@atra/api#SystemMessage` |
| SystemMessagePart |  | `@atra/api#SystemMessagePart` |
| TextPart |  | `@atra/api#TextPart` |
| Tool |  | `@atra/api#Tool` |
| ToolAddedEvent |  | `@atra/api#ToolAddedEvent` |
| ToolCallCancelledEvent | The Tool call was cancelled | `@atra/api#ToolCallCancelledEvent` |
| ToolCallCompletedEvent | The Tool call completed successfully | `@atra/api#ToolCallCompletedEvent` |
| ToolCallEvent | Events for starting and ending a Tool call | `@atra/api#ToolCallEvent` |
| ToolCallFailedEvent | The Tool call failed | `@atra/api#ToolCallFailedEvent` |
| ToolCallHook | Propose a result, or call and await next at most once | `@atra/api#ToolCallHook` |
| ToolCallHookContext | The accepted tool call and its execution context | `@atra/api#ToolCallHookContext` |
| ToolCallHookNext | Continue the same tool call and return a result awaiting business acceptance | `@atra/api#ToolCallHookNext` |
| ToolCallPart | One proposed tool call in a message | `@atra/api#ToolCallPart` |
| ToolCallResultPart | The complete accepted result of one tool call | `@atra/api#ToolCallResultPart` |
| ToolCallStartedEvent | Reports only the start of tool execution. Core saves this event just before calling `tool.execute()`, which can still reject the arguments | `@atra/api#ToolCallStartedEvent` |
| ToolCallTerminalEvent | The terminal event for a Tool call | `@atra/api#ToolCallTerminalEvent` |
| ToolCallsHookContext | Calls that still need a result and whose arguments parse as JSON objects | `@atra/api#ToolCallsHookContext` |
| ToolContext | Context for checking whether a tool is enabled for this selection; reads a snapshot of the selected configuration | `@atra/api#ToolContext` |
| ToolEvent |  | `@atra/api#ToolEvent` |
| ToolExecutionContext | Access the current Turn, its Tool selection, and its cancellation signal. Each Tool owns its external effects and releases the resources it creates. The Turn reuses accepted results. Retrying a call with no result can repeat its external effects | `@atra/api#ToolExecutionContext` |
| ToolExecutionMode |  | `@atra/api#ToolExecutionMode` |
| ToolExecutionOptions |  | `@atra/api#ToolExecutionOptions` |
| ToolExecutor | Execute the tool call saved in the accepted assistant message. The Turn reuses accepted results when it resumes | `@atra/api#ToolExecutor` |
| ToolMessage |  | `@atra/api#ToolMessage` |
| ToolMessagePart |  | `@atra/api#ToolMessagePart` |
| ToolQueryApi | Query registered tools; availability alone does not override Agent permissions or a tool's enablement rules | `@atra/api#ToolQueryApi` |
| ToolRemovedEvent |  | `@atra/api#ToolRemovedEvent` |
| ToolResult | Tool execution or Hook reply. Call identity belongs to the accepted proposal | `@atra/api#ToolResult` |
| ToolSpec | The description of a tool, as advertised to a model | `@atra/api#ToolSpec` |
| ToolUpdatedEvent |  | `@atra/api#ToolUpdatedEvent` |
| TurnCancelledEvent | The Turn was cancelled by abort or replacement. Model and Tool work can still be ending | `@atra/api#TurnCancelledEvent` |
| TurnCompletedEvent | The Turn completed successfully. Read getTurn().response for its last reply. Inbox delivery may follow | `@atra/api#TurnCompletedEvent` |
| TurnErrorEvent | An established Turn stopped advancing due to an error. It can still be resumed or cancelled | `@atra/api#TurnErrorEvent` |
| TurnEvent | Events for starting, resuming, and ending a Turn | `@atra/api#TurnEvent` |
| TurnExecutionContext | Capabilities borrowed for one advancement of a Turn. Resuming the same Turn creates a fresh context and signal | `@atra/api#TurnExecutionContext` |
| TurnExecutionHook | Wrap one advancement; complete work directly or call and await next at most once | `@atra/api#TurnExecutionHook` |
| TurnExecutionHookNext | Run the remaining work. Turn completion is still pending when next resolves | `@atra/api#TurnExecutionHookNext` |
| TurnId | Stable execution identity shared by its start, recovery, and terminal events | `@atra/api#TurnId` |
| TurnInfo | Read-only information about one Turn. Resume by `UserMessage` ID and answer interruptions by request ID | `@atra/api#TurnInfo` |
| TurnResumedEvent | A fresh advancement of the same unfinished Turn, including recovery or continuation after an interruption | `@atra/api#TurnResumedEvent` |
| TurnStartedEvent | A new Turn has its own event group. It can start without a user message | `@atra/api#TurnStartedEvent` |
| TurnStatus | Current state of one Turn, derived from its accepted events and local execution | `@atra/api#TurnStatus` |
| TurnTerminalEvent | The two terminal events for a Turn. A failure or interruption can leave a Turn open | `@atra/api#TurnTerminalEvent` |
| UpdateSessionRequest | Patch mutable fields of a Session record. Omit a field to keep its saved value. Pass `undefined` to clear an optional saved field such as `title`. Identity, creation time and parent are fixed. Extension fields are interpreted by their owning features. The SessionManager owns `status` | `@atra/api#UpdateSessionRequest` |
| Usage | Token accounting for one actual model request. Missing counts are unknown, not zero. Input/output totals include their respective details; never add the details again. Adapters normalize provider counts, while consumers own Turn and Session aggregation | `@atra/api#Usage` |
| UserMessage | A message with the `user` role in a Session | `@atra/api#UserMessage` |
| UserMessagePart |  | `@atra/api#UserMessagePart` |
| WebFetchInput | A text fetch using the current model's native web tool | `@atra/api#WebFetchInput` |
| WebFetchResponse | Text retrieved from the requested page | `@atra/api#WebFetchResponse` |
| WebSearchInput | A search using the current model's native web tool | `@atra/api#WebSearchInput` |
| WebSearchResponse | Successful search output. An empty results array means the search found no matches | `@atra/api#WebSearchResponse` |
| WebSearchResult | One source returned by a web search | `@atra/api#WebSearchResult` |

### @obsidian-components/summer（Summer 容器）

| 符号 | 说明 | 文档 ID |
| --- | --- | --- |
| ApplicationContext |  | `@obsidian-components/summer#ApplicationContext` |
| ContextEvent |  | `@obsidian-components/summer#ContextEvent` |
| ContextStatus |  | `@obsidian-components/summer#ContextStatus` |
| Dependencies | The resolved dependencies a service receives, by name | `@obsidian-components/summer#Dependencies` |
| EventBus |  | `@obsidian-components/summer#EventBus` |
| EventName |  | `@obsidian-components/summer#EventName` |
| EventsMap |  | `@obsidian-components/summer#EventsMap` |
| ServiceDefinition | What an author registers: a class. The container constructs it with the resolved dependencies, then runs its onResolving and onResolved before exposing it; onDisposing and onDisposed finish before discarding it | `@obsidian-components/summer#ServiceDefinition` |
| ServiceDisposedEvent | `error` is present when `onDisposing` failed. The service is `unresolved` either way | `@obsidian-components/summer#ServiceDisposedEvent` |
| ServiceEvent |  | `@obsidian-components/summer#ServiceEvent` |
| ServiceFailedEvent |  | `@obsidian-components/summer#ServiceFailedEvent` |
| ServiceHook | All hooks are awaited before committing the transition's final state and publishing its completion event. Use the supplied Context for lifecycle commands so their waits retain this operation's source | `@obsidian-components/summer#ServiceHook` |
| ServiceName |  | `@obsidian-components/summer#ServiceName` |
| ServiceStatus |  | `@obsidian-components/summer#ServiceStatus` |
| ServiceWrapper | One registered service: its declared dependencies, its lifecycle and the instance it created. The context is its only writer. Everyone else reads its metadata, `status` and `error` | `@obsidian-components/summer#ServiceWrapper` |
| Services |  | `@obsidian-components/summer#Services` |

### @obsidian-components/ai-ui（对话视图 UI）

| 符号 | 说明 | 文档 ID |
| --- | --- | --- |
| CollapsibleNodeViewDefinition | A title and optional body inside the transcript's standard disclosure | `@obsidian-components/ai-ui#CollapsibleNodeViewDefinition` |
| CompactionPayload |  | `@obsidian-components/ai-ui#CompactionPayload` |
| MessagePart | Native user content projected for display without runtime or host dependencies | `@obsidian-components/ai-ui#MessagePart` |
| MessagePartContext |  | `@obsidian-components/ai-ui#MessagePartContext` |
| MessagePayload |  | `@obsidian-components/ai-ui#MessagePayload` |
| NodeActionDefinition | An operation available to matching nodes; its View owns the action layout | `@obsidian-components/ai-ui#NodeActionDefinition` |
| NodeActionProps |  | `@obsidian-components/ai-ui#NodeActionProps` |
| NodeViewContext | Borrowed context supplied while rendering one transcript node | `@obsidian-components/ai-ui#NodeViewContext` |
| NodeViewDefinition | A matching node renderer; the consuming scene owns each mounted instance | `@obsidian-components/ai-ui#NodeViewDefinition` |
| NodeViewProps | Controlled inputs for a transcript node view | `@obsidian-components/ai-ui#NodeViewProps` |
| ReasoningMessagePayload |  | `@obsidian-components/ai-ui#ReasoningMessagePayload` |
| SystemPromptPayload | The original system message and its recorded transforms | `@obsidian-components/ai-ui#SystemPromptPayload` |
| ToolCallPayload |  | `@obsidian-components/ai-ui#ToolCallPayload` |
| TurnNoticePayload | A terminal Turn's recovery notice, owned by that Turn in the transcript tree | `@obsidian-components/ai-ui#TurnNoticePayload` |
| TurnPayload |  | `@obsidian-components/ai-ui#TurnPayload` |

### @obsidian-components/ai-internal-plugins（内置功能插件）

| 符号 | 说明 | 文档 ID |
| --- | --- | --- |
| AskUserEvent | Saved askUser requests and accepted answers | `@obsidian-components/ai-internal-plugins#AskUserEvent` |
| CollapsibleNodeViewDefinition | Standard node layout with a text or interactive title and optional custom content | `@obsidian-components/ai-internal-plugins#CollapsibleNodeViewDefinition` |
| CompactionCompletedEvent | The Context up to and including throughMessageId is represented by summary. The input of this event's Turn is the request, not history: it is never summarized and stays after the summary | `@obsidian-components/ai-internal-plugins#CompactionCompletedEvent` |
| CompactionEvent | Saved manual and automatic summary attempts in Session history | `@obsidian-components/ai-internal-plugins#CompactionEvent` |
| CompactionFailedEvent | This summary attempt failed. The Turn may still continue | `@obsidian-components/ai-internal-plugins#CompactionFailedEvent` |
| CompactionStartedEvent | A summary attempt started. Match its result by compactionId in this Turn | `@obsidian-components/ai-internal-plugins#CompactionStartedEvent` |
| ComposerEditorCodemirrorExtensionChangedEvent |  | `@obsidian-components/ai-internal-plugins#ComposerEditorCodemirrorExtensionChangedEvent` |
| ComposerEditorContentChangedEvent | The editing area's content after editing, synchronization or clearing | `@obsidian-components/ai-internal-plugins#ComposerEditorContentChangedEvent` |
| ComposerEditorFooterItemChangedEvent |  | `@obsidian-components/ai-internal-plugins#ComposerEditorFooterItemChangedEvent` |
| ComposerEditorHeaderItemChangedEvent |  | `@obsidian-components/ai-internal-plugins#ComposerEditorHeaderItemChangedEvent` |
| ComposerEditorInstance | The editable content of one editing area. Extensions and controls borrow the instance while the area exists and release only their own installations | `@obsidian-components/ai-internal-plugins#ComposerEditorInstance` |
| ComposerEditorItemViewProps | The input of an editor contribution mounted for the lifetime of its Composer editor instance | `@obsidian-components/ai-internal-plugins#ComposerEditorItemViewProps` |
| ComposerEditorViewEvent |  | `@obsidian-components/ai-internal-plugins#ComposerEditorViewEvent` |
| ComposerEditorViewProps | The input of a Composer editor that owns its own instance. Keep callbacks stable while the editor is mounted | `@obsidian-components/ai-internal-plugins#ComposerEditorViewProps` |
| ComposerFooterItemChangedEvent |  | `@obsidian-components/ai-internal-plugins#ComposerFooterItemChangedEvent` |
| ComposerHeaderItemChangedEvent |  | `@obsidian-components/ai-internal-plugins#ComposerHeaderItemChangedEvent` |
| ComposerViewEvent |  | `@obsidian-components/ai-internal-plugins#ComposerViewEvent` |
| ComposerViewProps | The input of a contribution to the Conversation's Composer | `@obsidian-components/ai-internal-plugins#ComposerViewProps` |
| ConversationSessionData | Session fields read and updated through a Conversation | `@obsidian-components/ai-internal-plugins#ConversationSessionData` |
| ConversationSessionDataProps |  | `@obsidian-components/ai-internal-plugins#ConversationSessionDataProps` |
| ConversationViewProps | Input for a registered Conversation block | `@obsidian-components/ai-internal-plugins#ConversationViewProps` |
| EditorExtension | Build a CodeMirror extension for the current editing area | `@obsidian-components/ai-internal-plugins#EditorExtension` |
| Job | A saved instruction delivered to a Session at each scheduled occurrence | `@obsidian-components/ai-internal-plugins#Job` |
| JobAddedEvent | A new Job was saved | `@obsidian-components/ai-internal-plugins#JobAddedEvent` |
| JobEvent | Future Jobs notifications. Read the current records from jobManager. Session history stores the underlying Turn facts | `@obsidian-components/ai-internal-plugins#JobEvent` |
| JobExecution | One scheduled occurrence or manual execution, identified independently of its Session | `@obsidian-components/ai-internal-plugins#JobExecution` |
| JobExecutionCancelledEvent | The execution’s Turn was cancelled | `@obsidian-components/ai-internal-plugins#JobExecutionCancelledEvent` |
| JobExecutionCompletedEvent | The execution’s Turn completed successfully | `@obsidian-components/ai-internal-plugins#JobExecutionCompletedEvent` |
| JobExecutionCreatedEvent | An execution record was saved. Delivery can still be pending | `@obsidian-components/ai-internal-plugins#JobExecutionCreatedEvent` |
| JobExecutionEvent | Use executionId with getJobExecution to read the current execution status | `@obsidian-components/ai-internal-plugins#JobExecutionEvent` |
| JobExecutionFailedEvent | Submission failed. Read the execution for error details | `@obsidian-components/ai-internal-plugins#JobExecutionFailedEvent` |
| JobExecutionPausedEvent | An interruption or recoverable Turn error paused execution | `@obsidian-components/ai-internal-plugins#JobExecutionPausedEvent` |
| JobExecutionResumedEvent | The same Turn resumed | `@obsidian-components/ai-internal-plugins#JobExecutionResumedEvent` |
| JobExecutionStartedEvent | The Session accepted the user message for this execution | `@obsidian-components/ai-internal-plugins#JobExecutionStartedEvent` |
| JobExecutionStatus |  | `@obsidian-components/ai-internal-plugins#JobExecutionStatus` |
| JobExecutionUnavailableEvent | The associated Session was removed | `@obsidian-components/ai-internal-plugins#JobExecutionUnavailableEvent` |
| JobManager | Manage scheduled Jobs and query their executions | `@obsidian-components/ai-internal-plugins#JobManager` |
| JobRemovedEvent | A Job was removed. Already admitted executions can continue | `@obsidian-components/ai-internal-plugins#JobRemovedEvent` |
| JobUpdatedEvent | An existing Job was saved | `@obsidian-components/ai-internal-plugins#JobUpdatedEvent` |
| JobsResetEvent | The Jobs store was reset. Reload the collection | `@obsidian-components/ai-internal-plugins#JobsResetEvent` |
| NodeActionAddedEvent |  | `@obsidian-components/ai-internal-plugins#NodeActionAddedEvent` |
| NodeActionDefinition |  | `@obsidian-components/ai-internal-plugins#NodeActionDefinition` |
| NodeActionEvent |  | `@obsidian-components/ai-internal-plugins#NodeActionEvent` |
| NodeActionRemovedEvent |  | `@obsidian-components/ai-internal-plugins#NodeActionRemovedEvent` |
| NodeActionUpdatedEvent |  | `@obsidian-components/ai-internal-plugins#NodeActionUpdatedEvent` |
| NodeViewDefinition |  | `@obsidian-components/ai-internal-plugins#NodeViewDefinition` |
| NodeViewProps |  | `@obsidian-components/ai-internal-plugins#NodeViewProps` |
| QuestionAnswerData | Distinct answers for one question. Single-choice questions accept exactly one answer | `@obsidian-components/ai-internal-plugins#QuestionAnswerData` |
| QuestionRequestData | One ask_user question. An empty options list allows free text only | `@obsidian-components/ai-internal-plugins#QuestionRequestData` |
| SessionCompactionSettings | Configure automatic summaries for long conversations. Save this JSON using pluginManager with the manifest ID `session-compaction`, then reload the enabled plugin to apply it. Read and preserve existing settings before replacing the JSON | `@obsidian-components/ai-internal-plugins#SessionCompactionSettings` |
| SessionState | Read-only observation owned by a mounted Conversation | `@obsidian-components/ai-internal-plugins#SessionState` |
| ToolApprovalDecision | Allow or reject the proposed call. Approval does not guarantee execution | `@obsidian-components/ai-internal-plugins#ToolApprovalDecision` |
| ToolApprovalEvent | Saved toolApproval requests and accepted decisions | `@obsidian-components/ai-internal-plugins#ToolApprovalEvent` |
| ToolApprovalRequest |  | `@obsidian-components/ai-internal-plugins#ToolApprovalRequest` |
| ToolApprovalRequestData | The proposed call that requires a decision | `@obsidian-components/ai-internal-plugins#ToolApprovalRequestData` |
| ToolApprovalResolutionInput | Answer one pending tool approval. Read the accepted result to learn which decision won | `@obsidian-components/ai-internal-plugins#ToolApprovalResolutionInput` |
| ToolApprovalResult | The first result saved for an approval request within its Session | `@obsidian-components/ai-internal-plugins#ToolApprovalResult` |
| ToolPermissionHandlerDefinition | Defines an approval rule for matching tool calls. The context belongs to the executing Session | `@obsidian-components/ai-internal-plugins#ToolPermissionHandlerDefinition` |
| ToolPermissionMode | A registered permission mode ID stored in Session and application settings | `@obsidian-components/ai-internal-plugins#ToolPermissionMode` |
| ToolPermissionModeChangedEvent | Reload available permission modes after a registration change | `@obsidian-components/ai-internal-plugins#ToolPermissionModeChangedEvent` |
| ToolPermissionModeDefinition | Defines a selectable permission mode and its default approval rule | `@obsidian-components/ai-internal-plugins#ToolPermissionModeDefinition` |
| TranscriptNodeViewAddedEvent |  | `@obsidian-components/ai-internal-plugins#TranscriptNodeViewAddedEvent` |
| TranscriptNodeViewEvent |  | `@obsidian-components/ai-internal-plugins#TranscriptNodeViewEvent` |
| TranscriptNodeViewRemovedEvent |  | `@obsidian-components/ai-internal-plugins#TranscriptNodeViewRemovedEvent` |
| TranscriptView | Register renderers and actions for the Conversation transcript | `@obsidian-components/ai-internal-plugins#TranscriptView` |
| TranscriptViewContext | What node views and node actions borrow from the Transcript that renders them | `@obsidian-components/ai-internal-plugins#TranscriptViewContext` |
| TranscriptViewEvent |  | `@obsidian-components/ai-internal-plugins#TranscriptViewEvent` |
| UsageContext | The model whose input format and reported usage apply | `@obsidian-components/ai-internal-plugins#UsageContext` |
| WebFetchRequest | One request to read text from a public HTTP(S) URL | `@obsidian-components/ai-internal-plugins#WebFetchRequest` |
| WebFetchResult | Retrieved page text and the provider that performed the fetch | `@obsidian-components/ai-internal-plugins#WebFetchResult` |
| WebSearchDefaultProviderUpdatedEvent | The saved default selection changed | `@obsidian-components/ai-internal-plugins#WebSearchDefaultProviderUpdatedEvent` |
| WebSearchProvider | A configured provider with search and optional fetch | `@obsidian-components/ai-internal-plugins#WebSearchProvider` |
| WebSearchProviderAddedEvent | A search provider was registered | `@obsidian-components/ai-internal-plugins#WebSearchProviderAddedEvent` |
| WebSearchProviderData | Identifies a configured provider in settings | `@obsidian-components/ai-internal-plugins#WebSearchProviderData` |
| WebSearchProviderEvent | Changes to the search provider registry or saved default | `@obsidian-components/ai-internal-plugins#WebSearchProviderEvent` |
| WebSearchProviderRemovedEvent | A provider registration was withdrawn | `@obsidian-components/ai-internal-plugins#WebSearchProviderRemovedEvent` |
| WebSearchRequest | One search for public web pages | `@obsidian-components/ai-internal-plugins#WebSearchRequest` |

### @obsidian-components/xdb-api（.xdb 数据库）

| 符号 | 说明 | 文档 ID |
| --- | --- | --- |
| Action | A persisted action. The registered action type defines the payload schema | `@obsidian-components/xdb-api#Action` |
| AggregateConfiguration | A built-in summary operation or a summary expression | `@obsidian-components/xdb-api#AggregateConfiguration` |
| AggregateConfigurationValue | A summary configuration or a legacy expression string | `@obsidian-components/xdb-api#AggregateConfigurationValue` |
| AggregateType | A built-in summary operation | `@obsidian-components/xdb-api#AggregateType` |
| Database | Access one shared database file, its definition, and its current source | `@obsidian-components/xdb-api#Database` |
| DatabaseAvailableField | A field offered by the current data source | `@obsidian-components/xdb-api#DatabaseAvailableField` |
| DatabaseContext | The file containing the current database embed | `@obsidian-components/xdb-api#DatabaseContext` |
| DatabaseCreateRowInput | The view and initial values used to create a row | `@obsidian-components/xdb-api#DatabaseCreateRowInput` |
| DatabaseCreateRowResult | The item created by a row creation command | `@obsidian-components/xdb-api#DatabaseCreateRowResult` |
| DatabaseCreatedItem | A link to the item created by a database source | `@obsidian-components/xdb-api#DatabaseCreatedItem` |
| DatabaseData | A row collection and the fields used to interpret it | `@obsidian-components/xdb-api#DatabaseData` |
| DatabaseDataSnapshot | Data and its definition from one published result. Keep these values together | `@obsidian-components/xdb-api#DatabaseDataSnapshot` |
| DatabaseDefinition | The persisted database configuration. The database implementation owns changes to this value | `@obsidian-components/xdb-api#DatabaseDefinition` |
| DatabaseDefinitionSnapshot | A shallow readonly view of the current database definition. This type does not freeze nested values | `@obsidian-components/xdb-api#DatabaseDefinitionSnapshot` |
| DatabaseDeleteRowsFailedItem | A row that could not be deleted | `@obsidian-components/xdb-api#DatabaseDeleteRowsFailedItem` |
| DatabaseDeleteRowsOptions | Cancellation and progress callbacks for a batch deletion | `@obsidian-components/xdb-api#DatabaseDeleteRowsOptions` |
| DatabaseDeleteRowsProgress | Progress after one deletion attempt. Failed attempts count as processed rows | `@obsidian-components/xdb-api#DatabaseDeleteRowsProgress` |
| DatabaseDeleteRowsResult | The result of sequential deletion attempts. Completed deletions are not rolled back | `@obsidian-components/xdb-api#DatabaseDeleteRowsResult` |
| DatabaseFieldDefinition | A field configured in the database definition | `@obsidian-components/xdb-api#DatabaseFieldDefinition` |
| DatabaseFieldType | A built-in or plugin-defined field type ID | `@obsidian-components/xdb-api#DatabaseFieldType` |
| DatabaseRow | One row identified by the current source. IDs are not stable across all source changes | `@obsidian-components/xdb-api#DatabaseRow` |
| DatabaseSubscriber | Receive a synchronous change notification. Read the current snapshot in the callback. Callback exceptions are logged. Returned promises are not awaited | `@obsidian-components/xdb-api#DatabaseSubscriber` |
| DatabaseUnsubscribe | Remove a subscription. Repeated calls have no effect | `@obsidian-components/xdb-api#DatabaseUnsubscribe` |
| DatabaseViewData | Data prepared for one view, with visible fields, groups, and display options | `@obsidian-components/xdb-api#DatabaseViewData` |
| DatabaseViewDefinition | A persisted view definition. All views are stored in one flat list; `parentId` defines the hierarchy | `@obsidian-components/xdb-api#DatabaseViewDefinition` |
| DatabaseViewGroup | A group of rows with optional child groups and summaries | `@obsidian-components/xdb-api#DatabaseViewGroup` |
| DatabaseViewGroupDefinition | Nested grouping rules and group display settings | `@obsidian-components/xdb-api#DatabaseViewGroupDefinition` |
| DatabaseViewNewRowFileDefinition | File creation settings for a view. These settings are stored separately from a custom new-row action | `@obsidian-components/xdb-api#DatabaseViewNewRowFileDefinition` |
| DatabaseViewStyle | CSS variables and CSS text for one view boundary | `@obsidian-components/xdb-api#DatabaseViewStyle` |
| DatabaseViewTreeDefinition | The field used to build a parent-child row hierarchy | `@obsidian-components/xdb-api#DatabaseViewTreeDefinition` |
| DatabaseViewType | A registered view type ID | `@obsidian-components/xdb-api#DatabaseViewType` |
| ExpressionFilterItem | A filter that evaluates an expression | `@obsidian-components/xdb-api#ExpressionFilterItem` |
| FilterGroup | A group that combines child filters with one logical operation | `@obsidian-components/xdb-api#FilterGroup` |
| FilterItem | A group or leaf filter node | `@obsidian-components/xdb-api#FilterItem` |
| FilterItemBase | The ID and type of a filter node. Plugins can define additional node types | `@obsidian-components/xdb-api#FilterItemBase` |
| FilterJoin | The logical operation used to combine child filters | `@obsidian-components/xdb-api#FilterJoin` |
| FilterLeafItem | An expression filter or another supported leaf filter | `@obsidian-components/xdb-api#FilterLeafItem` |
| GroupByDefinition | Grouping and group ordering at one hierarchy level | `@obsidian-components/xdb-api#GroupByDefinition` |
| GroupSelector | A selector that matches a group by its complete prefix path | `@obsidian-components/xdb-api#GroupSelector` |
| GroupSelectorValue | A value in a group path selector | `@obsidian-components/xdb-api#GroupSelectorValue` |
| GroupSort | Ascending, descending, or manual group order. A manual list does not exclude other values | `@obsidian-components/xdb-api#GroupSort` |
| GroupValue | A normalized group value. Null represents an empty group value | `@obsidian-components/xdb-api#GroupValue` |
| Layout | Grid position and size for one dashboard breakpoint | `@obsidian-components/xdb-api#Layout` |
| NewRowAction | An action that replaces default row creation | `@obsidian-components/xdb-api#NewRowAction` |
| ObsidianLinkModalOpenMode | The screen position of a modal used to open an Obsidian link | `@obsidian-components/xdb-api#ObsidianLinkModalOpenMode` |
| ObsidianLinkOpenMode | The destination used to open a link. The value `none` prevents navigation | `@obsidian-components/xdb-api#ObsidianLinkOpenMode` |
| RootGroupDefinition | The layout and style of the group containing all root-level views | `@obsidian-components/xdb-api#RootGroupDefinition` |
| RootGroupOptions | Settings for the root view layout | `@obsidian-components/xdb-api#RootGroupOptions` |
| RootGroupType | The layout used for root-level views | `@obsidian-components/xdb-api#RootGroupType` |
| SortDefinition | A field and its sort direction | `@obsidian-components/xdb-api#SortDefinition` |
| XdbExpressionReference | Write XDB field formulas, summary expressions, and filter DSL expressions | `@obsidian-components/xdb-api#XdbExpressionReference` |
| XdbFieldApi | Read and edit field definitions, and query source field capabilities. Definition changes use buffered saving | `@obsidian-components/xdb-api#XdbFieldApi` |
| XdbGlobalFilterApi | Edit the filter applied to database data before view processing | `@obsidian-components/xdb-api#XdbGlobalFilterApi` |
| XdbRowApi | Read row capabilities and change source data. A row ID can change after a write | `@obsidian-components/xdb-api#XdbRowApi` |
| XdbViewApi | Read view data and edit view definitions and the root layout. Definition changes use buffered saving | `@obsidian-components/xdb-api#XdbViewApi` |

### @obsidian-components/ai-api（插件直接引用的契约）

| 符号 | 说明 | 文档 ID |
| --- | --- | --- |
| AbsolutePath | `vault:/…` inside the Vault, or a system absolute path outside it. Each location has one spelling | `@obsidian-components/ai-api#AbsolutePath` |
| AiServices | The services of the AI application container. `aiApp` is the domain-service facade; platform services such as `obsidianApp` are separate. Plugins declare service dependencies through inject. Features add their own names, typed in their own packages | `@obsidian-components/ai-api#AiServices` |
| AppData | Readable application settings. Missing or unreadable values use application defaults; the persistence boundary retains their original data until explicitly changed. Unknown fields and unavailable plugin references survive unrelated edits | `@obsidian-components/ai-api#AppData` |
| AppDataChange | Synchronous immutable replacement; undefined declines the write | `@obsidian-components/ai-api#AppDataChange` |
| AppDataUpdatedEvent | Published after application data is successfully saved and applied | `@obsidian-components/ai-api#AppDataUpdatedEvent` |
| BaseItem | A named entry in the Settings panel. Groups and items share the same ID namespace | `@obsidian-components/ai-api#BaseItem` |
| Bot | A plugin-owned messaging endpoint. Configuration and platform state remain with its plugin | `@obsidian-components/ai-api#Bot` |
| BotAddedEvent |  | `@obsidian-components/ai-api#BotAddedEvent` |
| BotMessage | A transport message whose identity supports idempotent delivery | `@obsidian-components/ai-api#BotMessage` |
| BotMessagePart | Supported transport content; conversion to Core message parts happens at the Bot boundary | `@obsidian-components/ai-api#BotMessagePart` |
| BotMessageReceivedEvent | One inbound transport message. The Bot owns protocol acknowledgement | `@obsidian-components/ai-api#BotMessageReceivedEvent` |
| BotProvider | The plugin owns its Bot collection, construction, configuration and persistence. Queries do not connect | `@obsidian-components/ai-api#BotProvider` |
| BotProviderData |  | `@obsidian-components/ai-api#BotProviderData` |
| BotProviderEvent |  | `@obsidian-components/ai-api#BotProviderEvent` |
| BotRemovedEvent |  | `@obsidian-components/ai-api#BotRemovedEvent` |
| BotUpdatedEvent |  | `@obsidian-components/ai-api#BotUpdatedEvent` |
| Cleanup | An idempotent resource release. The caller awaits asynchronous cleanup and reports failures | `@obsidian-components/ai-api#Cleanup` |
| FileBotMessagePart | A binary file transferred through a Bot | `@obsidian-components/ai-api#FileBotMessagePart` |
| FileChangeEvent |  | `@obsidian-components/ai-api#FileChangeEvent` |
| FileCreatedEvent |  | `@obsidian-components/ai-api#FileCreatedEvent` |
| FileInfo | An existing file or directory. Its absolute path can be passed back to any file operation | `@obsidian-components/ai-api#FileInfo` |
| FileModifiedEvent |  | `@obsidian-components/ai-api#FileModifiedEvent` |
| FileMovedEvent |  | `@obsidian-components/ai-api#FileMovedEvent` |
| FilePath | A Vault absolute path, a desktop system absolute path, or a path relative to the bound workspace. Desktop system paths can also point into the Vault. Relative paths throw when no workspace is bound | `@obsidian-components/ai-api#FilePath` |
| FileRemovedEvent |  | `@obsidian-components/ai-api#FileRemovedEvent` |
| FileStat | Metadata only; omitted values are unknown, not zero | `@obsidian-components/ai-api#FileStat` |
| FileType |  | `@obsidian-components/ai-api#FileType` |
| Group | A navigation section. Opening a group selects its first item | `@obsidian-components/ai-api#Group` |
| I18nNamespaces | Dictionary types keyed by namespace. Features add entries through module augmentation | `@obsidian-components/ai-api#I18nNamespaces` |
| ImageBotMessagePart | An image transferred through a Bot | `@obsidian-components/ai-api#ImageBotMessagePart` |
| InterruptionDefinition | A plugin's load-scoped interpretation and optional response to persisted Turn interrupts. Absence leaves facts intact | `@obsidian-components/ai-api#InterruptionDefinition` |
| InterruptionDefinitionAddedEvent | A definition became available for a previously unregistered request type | `@obsidian-components/ai-api#InterruptionDefinitionAddedEvent` |
| InterruptionDefinitionEvent |  | `@obsidian-components/ai-api#InterruptionDefinitionEvent` |
| InterruptionDefinitionRemovedEvent | The last effective definition was withdrawn. Saved requests remain available by Session ID | `@obsidian-components/ai-api#InterruptionDefinitionRemovedEvent` |
| InterruptionDefinitionUpdatedEvent | The effective definition changed, including restoration of an earlier contribution | `@obsidian-components/ai-api#InterruptionDefinitionUpdatedEvent` |
| InterruptionRegistration | The active definition and its lifetime. Bind feature work to this signal | `@obsidian-components/ai-api#InterruptionRegistration` |
| InterruptionViewProps | Borrowed scene inputs supplied to a plugin interruption View | `@obsidian-components/ai-api#InterruptionViewProps` |
| Item | A page that the Settings panel can mount in each consuming position | `@obsidian-components/ai-api#Item` |
| Localizer | A module's registered texts. Borrowers read; the registering owner disposes | `@obsidian-components/ai-api#Localizer` |
| Manifest | Package declaration for an XDB plugin | `@obsidian-components/ai-api#Manifest` |
| MessageNode | A candidate and its accepted message share this node identity and content contract | `@obsidian-components/ai-api#MessageNode` |
| ModelProviderTemplate | Product preset for creating a Provider configuration and suggesting its models | `@obsidian-components/ai-api#ModelProviderTemplate` |
| ModelTemplateAddedEvent | A provider settings template became available | `@obsidian-components/ai-api#ModelTemplateAddedEvent` |
| ModelTemplateEvent | A change to the currently visible provider settings templates | `@obsidian-components/ai-api#ModelTemplateEvent` |
| ModelTemplateEventMap | Template events indexed by subscription name | `@obsidian-components/ai-api#ModelTemplateEventMap` |
| ModelTemplateRemovedEvent | No template remains for this ID | `@obsidian-components/ai-api#ModelTemplateRemovedEvent` |
| ModelTemplateUpdatedEvent | The effective template changed. Use current for the active definition | `@obsidian-components/ai-api#ModelTemplateUpdatedEvent` |
| NodeBranches | Alternate Turn branches available for one node | `@obsidian-components/ai-api#NodeBranches` |
| ObsidianPath | A path for the Obsidian API, such as `TFile.path`. It is relative to the Vault root. The root is `/` | `@obsidian-components/ai-api#ObsidianPath` |
| OperatingSystem | iOS includes iPadOS; device shape does not affect plugin loading | `@obsidian-components/ai-api#OperatingSystem` |
| PanelAction | An operation offered by one mounted panel through its header or menu | `@obsidian-components/ai-api#PanelAction` |
| PanelHeader | Title and operations supplied by the current panel mount | `@obsidian-components/ai-api#PanelHeader` |
| PanelItem | A registration in the Settings panel | `@obsidian-components/ai-api#PanelItem` |
| PanelOpenMode |  | `@obsidian-components/ai-api#PanelOpenMode` |
| PanelView | A View registered for independent navigation in the workspace | `@obsidian-components/ai-api#PanelView` |
| PanelViewAddedEvent | A panel definition became available | `@obsidian-components/ai-api#PanelViewAddedEvent` |
| PanelViewEvent | Panel registrations, independent of individual mounts | `@obsidian-components/ai-api#PanelViewEvent` |
| PanelViewProps | A mounted View borrows its parameters and one association's lifetime | `@obsidian-components/ai-api#PanelViewProps` |
| PanelViewRemovedEvent | A panel definition was withdrawn | `@obsidian-components/ai-api#PanelViewRemovedEvent` |
| PlatformSelector | Manifest selectors, including device families and all future operating systems | `@obsidian-components/ai-api#PlatformSelector` |
| Plugin | Base class shared by the application and every plugin bundle. Export a concrete subclass. Keep this package external in independently built plugins. The application supplies the same Plugin value, so instanceof Plugin works across bundles | `@obsidian-components/ai-api#Plugin` |
| PluginAddedEvent | A package appeared in the installed plugin list. Check current for its load status | `@obsidian-components/ai-api#PluginAddedEvent` |
| PluginContext | Application capabilities and resource ownership for one plugin load | `@obsidian-components/ai-api#PluginContext` |
| PluginDataApi | JSON access for the current plugin load. Persisted data survives unloading and reloading | `@obsidian-components/ai-api#PluginDataApi` |
| PluginEvent |  | `@obsidian-components/ai-api#PluginEvent` |
| PluginInfo | Current installed metadata, saved enable preference, and load state | `@obsidian-components/ai-api#PluginInfo` |
| PluginRemovedEvent | The package left the installed plugin list | `@obsidian-components/ai-api#PluginRemovedEvent` |
| PluginStatus | Availability of the current plugin load. A plugin waiting for dependencies starts automatically when its required Services become available. A failed load requires an explicit enable call to retry | `@obsidian-components/ai-api#PluginStatus` |
| PluginUpdatedEvent | Package state changed. Read current for load status and diagnostics | `@obsidian-components/ai-api#PluginUpdatedEvent` |
| SkillSource | An absolute directory containing immediate Skill subdirectories | `@obsidian-components/ai-api#SkillSource` |
| StepNode | One execution Step within a Turn | `@obsidian-components/ai-api#StepNode` |
| SystemPath | A native filesystem path for Shell commands, subprocesses, and Node modules. Available on desktop only | `@obsidian-components/ai-api#SystemPath` |
| TextBotMessagePart | Plain text received from or sent to a Bot | `@obsidian-components/ai-api#TextBotMessagePart` |
| Texts | A translation contains strings, string-producing functions, and nested groups | `@obsidian-components/ai-api#Texts` |
| Transcript | A Session's event-driven, reconstructable transcript. It never advances Session execution | `@obsidian-components/ai-api#Transcript` |
| TranscriptEvent |  | `@obsidian-components/ai-api#TranscriptEvent` |
| TranscriptFailedEvent |  | `@obsidian-components/ai-api#TranscriptFailedEvent` |
| TranscriptNode | An interpreted entry and its ordered children. Narrow by type before reading the payload | `@obsidian-components/ai-api#TranscriptNode` |
| TranscriptProjector | A synchronous interpretation rule; Transcript owns its cursor and nodes. Registered rules may serve several Transcripts | `@obsidian-components/ai-api#TranscriptProjector` |
| TranscriptProjectorsChangeEvent | Published after registering or releasing a projector; consumers reread the application's projector collection | `@obsidian-components/ai-api#TranscriptProjectorsChangeEvent` |
| TranscriptUpdatedEvent |  | `@obsidian-components/ai-api#TranscriptUpdatedEvent` |
| Translations | English is the system fallback. Other languages must follow the same text contract | `@obsidian-components/ai-api#Translations` |
| View | A View that can be mounted independently at each position that uses it | `@obsidian-components/ai-api#View` |
| ViewParams | Parameters owned by one consuming position. Plugin-specific meaning remains with its View | `@obsidian-components/ai-api#ViewParams` |
| ViewRenderer | Render one View instance. Each mount owns its content and resources | `@obsidian-components/ai-api#ViewRenderer` |
| ViewRendererConstructor | Constructs a renderer for one mount | `@obsidian-components/ai-api#ViewRendererConstructor` |
| WorkspaceAddedEvent | A working directory was registered | `@obsidian-components/ai-api#WorkspaceAddedEvent` |
| WorkspaceData |  | `@obsidian-components/ai-api#WorkspaceData` |
| WorkspaceEvent | Notifications after Workspace changes | `@obsidian-components/ai-api#WorkspaceEvent` |
| WorkspaceFileApi | Access files with absolute paths or paths relative to one registered workspace. Use this for Session input. Relative paths can leave the Vault on desktop and fail on Vault-only devices. Returned paths and change notifications use the same absolute paths as FileApi. getAbsolutePathFromObsidianPath always starts at the Vault root | `@obsidian-components/ai-api#WorkspaceFileApi` |
| WorkspaceRemovedEvent | A registration was removed. The directory remains on disk | `@obsidian-components/ai-api#WorkspaceRemovedEvent` |
| WorkspaceUpdatedEvent | Workspace settings were saved. Read them by ID | `@obsidian-components/ai-api#WorkspaceUpdatedEvent` |
| WorkspacesChangedEvent | Reload the ordered collection after a mutation, including a reorder | `@obsidian-components/ai-api#WorkspacesChangedEvent` |
