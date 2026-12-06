/**
 * @obsidian-components/ai-api 本地类型声明（仅类型，无运行时代码）。
 *
 * 由 scripts/snapshot-api.mjs 从 docs/api/snapshot.json（2026-12-06 抓取）生成，请勿手改；
 * 上游契约变化时重新抓取并生成。各包的声明按原样扁平收纳到一个模块里，便于插件直接
 * import type { X } from '@obsidian-components/ai-api'；运行时该模块由应用插件加载器提供，
 * 构建时必须保持 external。完整说明（含 @example）用 grep 搜索符号名即可。
 */

// ===== 第三方类型桩（上游从 @modelcontextprotocol/sdk 与 @codemirror 引用）=====
// 需要精确类型时自行安装对应包并 import；此处只保证 vendor 声明可独立编译
export interface CallToolResult {
  readonly _meta?: Readonly<Record<string, unknown>>;
}
export type ContentBlock = { readonly type: string; readonly [key: string]: unknown };
// CodeMirror 类型由插件加载器在运行时提供
export type EditorView = any;
// 同上；register(extension: Extension) 接受任意 CM6 扩展
export type Extension = any;
// Obsidian App（来自 'obsidian' 包，插件工程一般不安装）：官方插件还会用到 secretStorage 等非索引成员，统一按 unknown 读取
export interface App {
  readonly [key: string]: unknown;
}

// ==================== @atra/skill ====================
// 生成器修正：源自 @atra/skill#Skill
/** A discovered Skill. Its instruction file path identifies the entry across sources. */
export interface AtraSkill {
    readonly path: string;
    readonly sourcePath: string;
    readonly name: string;
    readonly description: string;
    readonly author?: string;
    readonly version?: string;
}

// 生成器修正：源自 @atra/skill#SkillManager
/**
 * Register discovery directories and query their current Skill files. Registration is synchronous
 * and performs no scan. Queries skip missing directories and malformed definitions.
 * Deletion moves each selected Skill directory, including supporting files, to trash.
 * Release subscriptions and unregister owned sources when the caller is disposed.
 */
export interface AtraSkillManager {
    /** Register an absolute directory. Reject duplicate normalized paths. */
    registerSource(source: SkillSource): void;
    /** Withdraw a source without changing its files. An unknown path has no effect. */
    unregisterSource(sourcePath: string): void;
    getSourceByPath(sourcePath: string): SkillSource | null;
    getSources(): SkillSource[];
    /** Read all registered sources. Equal names from different sources remain distinct. */
    getAllSkills(): Promise<Skill[]>;
    /** An unregistered source has no Skills. */
    getSkillsBySource(sourcePath: string): Promise<Skill[]>;
    /** Return all exact matches in source registration order, then path order. */
    getSkillByName(name: string): Promise<Skill[]>;
    /** Match the exact instruction file path across all sources. */
    getSkillByPath(skillPath: string): Promise<Skill | null>;
    /** Reject paths outside the discovered selection. */
    deleteSkill(skillPath: string): Promise<void>;
    /** Trash only discovered Skill directories. Keep the source and unrelated entries. */
    deleteSkillsBySource(sourcePath: string): Promise<void>;
    /** Validate all paths before deletion. A later I/O failure does not roll back completed moves. */
    deleteSkills(skillPaths: string[]): Promise<void>;
    /** Observe a completed registration. Returns the unsubscribe function. */
    on(eventName: 'skill-source.added', callback: (source: SkillSource) => void): () => void;
    /** Observe a withdrawal. Returns the unsubscribe function. */
    on(eventName: 'skill-source.removed', callback: (sourcePath: string) => void): () => void;
}

// 生成器修正：源自 @atra/skill#SkillSource
/** A registered discovery directory identified by its absolute path. */
export interface AtraSkillSource {
    readonly path: string;
}

// ==================== @atra/mcp ====================
export interface McpCallResult {
    readonly content: readonly McpContent[];
    readonly structuredContent?: Readonly<Record<string, unknown>>;
    readonly isError?: boolean;
    readonly _meta?: CallToolResult['_meta'];
}

export type McpContent = ContentBlock;

/**
 * Manage saved MCP server declarations and borrow their connection objects.
 * Queries do not connect servers. Add, update and remove operations persist declarations and reconcile
 * the affected connection; the application loads declarations before lending this service to features.
 *
 * @example
 * ```ts
 * // Given an injected mcpManager:
 * const release = mcpManager.on('mcp.server.updated', (event) => console.log(event));
 * try {
 *   console.log(await mcpManager.listServers());
 * } finally {
 *   release();
 * }
 * ```
 */
export interface McpManager {
    /** Check whether the Agent definition selects this server ID independently of its configuration and connection. */
    containsMcpServer(agent: AgentData, serverId: string): boolean;
    /** Borrow a configured server without connecting it; null when absent. */
    getServer(id: string): Promise<McpServer | null>;
    /** Borrow configured servers without connecting them; each server owns its connection state. */
    listServers(): Promise<readonly McpServer[]>;
    /** Persist a new declaration; invalid or duplicate identities and names reject. */
    addServer(config: McpServerData): Promise<void>;
    /** Persist a replacement and reconcile the connection; unknown identities reject. */
    updateServer(config: McpServerData): Promise<void>;
    /** Remove a declaration and release its connection; missing identities are a no-op. */
    removeServer(id: string): Promise<void>;
    /** Observe service changes on the shared bus; the subscriber owns the returned release. */
    on<Type extends McpServerEvent['type']>(eventName: Type, listener: EventListener<Extract<McpServerEvent, {
        readonly type: Type;
    }>>): () => void;
}

export interface McpServer {
    readonly data: McpServerData;
    readonly status: McpServerStatus;
    connect(): Promise<void>;
    disconnect(): Promise<void>;
    listTools(cursor?: string, signal?: AbortSignal): Promise<McpToolPage>;
    callTool(name: string, args: Readonly<Record<string, unknown>>, signal?: AbortSignal): Promise<McpCallResult>;
}

/** An MCP server was added. Read its configuration by serverId. */
export interface McpServerAddedEvent {
    readonly type: 'mcp.server.added';
    readonly serverId: string;
}

export interface McpServerData {
    /** Stable local UUID generated when the server is added. */
    readonly id: string;
    readonly name: string;
    readonly description?: string;
    readonly enabled: boolean;
    /** Streamable HTTP endpoint. */
    readonly url: string;
    readonly headers: Readonly<Record<string, string>>;
}

export type McpServerEvent = McpServerAddedEvent | McpServerUpdatedEvent | McpServerRemovedEvent;

/** The server left the configured server list. */
export interface McpServerRemovedEvent {
    readonly type: 'mcp.server.removed';
    readonly serverId: string;
}

export type McpServerStatus = 'connecting' | 'connected' | 'disconnected';

/** The saved declaration or live connection changed; re-read the current server by identity. */
export interface McpServerUpdatedEvent {
    readonly type: 'mcp.server.updated';
    readonly serverId: string;
}

export interface McpToolDescriptor {
    readonly name: string;
    readonly title?: string;
    readonly description?: string;
    readonly inputSchema: Record<string, unknown>;
    readonly outputSchema?: Record<string, unknown>;
    readonly annotations?: Readonly<Record<string, unknown>>;
}

export interface McpToolPage {
    readonly tools: readonly McpToolDescriptor[];
    readonly nextCursor?: string;
}

// ==================== @atra/extension-todo ====================
export interface TaskItem {
    readonly id: string;
    readonly content: string;
    readonly status: TaskStatus;
    readonly outcome?: string;
}

export type TaskStatus = 'pending' | 'in_progress' | 'completed';

/** Full saved task list for this Session branch. Match toolCallId to the todo_write call in the same Turn. */
export interface TaskUpdatedEvent extends EventData {
    readonly type: 'session.todo.updated';
    readonly turnId: string;
    readonly payload: {
        readonly tasks: readonly TaskItem[];
        readonly toolCallId: string;
    };
}

// ==================== @atra/api ====================
/** The Agent collection accepted a new record. */
export interface AgentAddedEvent {
    readonly type: 'agent.added';
    readonly agentId: string;
    readonly current: AgentData;
}

/**
 * A complete Agent definition record, without entity behavior; its owner or Store assigns identity.
 *
 * The owning feature interprets extension fields and the Store decides persistence and write permissions.
 * Atra does not impose shared source, persistence or read-only flags; readers and writers preserve unknown fields.
 */
export interface AgentData {
    /** Business extension fields; writers must satisfy the selected Store's data format. */
    [key: string]: unknown;
    id: string;
    name: string;
    description?: string;
    systemPrompt?: string;
    /**
     * Tool names the Agent may call. The entry `'*'` means every registered
     * tool at run time. Selection grants permission without changing deferLoading.
     * search_tools and call_tools require permission like other tools. Batch calls also require
     * permission for each target; search permission is independent of call permission.
     */
    tools: string[];
    toolExecution?: ToolExecutionOptions;
}

export type AgentEvent = AgentAddedEvent | AgentUpdatedEvent | AgentRemovedEvent;

/**
 * Contribute to Agent execution and context projection.
 *
 * Await next when continuing an operation. A rejection propagates to the caller unless caught.
 * Throwing before next skips the remaining work. Throwing after next cannot undo accepted facts.
 * The owning operation handles failures, cancellation and interruption at its own boundary.
 */
export interface AgentHook {
    /** Wrap one Turn advancement, completing work directly or continuing the remaining work. */
    readonly aroundTurnExecution?: TurnExecutionHook;
    /** Wrap one decision and action-processing cycle; successful completion means its result has been accepted. */
    readonly aroundStep?: StepHook;
    /** Wrap one model call; the request is read-only, while the hook may observe or propose a response. */
    readonly aroundModelRequest?: ModelRequestHook;
    /** Wrap one accepted tool call or supply a result. */
    readonly aroundToolCall?: ToolCallHook;
    /** Run before a Step executes tools; the execution context can request business interruptions. */
    readonly beforeToolCalls?: BeforeToolCallsHook;
    /**
     * For prompts, reminders, or snapshots that belong with a new system or user message, use
     * {@link _MessageTransformerManager | messageTransformerManager}. For example, save Git status
     * with the user message so replay and fork can recover the version captured at send time.
     * Keeping earlier messages stable helps reuse the cached prefix. Each copy included in a
     * request still takes up context space, even on a cache hit.
     *
     * Use this hook to adapt selected facts for a model context read. For example, replace older
     * messages with a saved summary to reduce input tokens, or present an attachment as an image
     * or a file reference according to the model. Changing earlier messages can reduce prefix cache
     * reuse. Replay builds the view from the selected facts, model configuration, and active projectors,
     * so changing the model or projectors can change what the model sees.
     *
     * Projection may read file content addressed by durable references and must obey the context signal.
     * Identical facts, contributions and referenced file contents produce identical context; a file that
     * is unavailable at one read is presented by that read's contribution as text, not treated as an error
     * in saved facts.
     */
    readonly projectContext?: ContextProjector;
}

/**
 * Read and write Agent records through one Store and observe named collection changes.
 *
 * There is no separate registration overlay. The Store and AgentData extension fields define source,
 * persistence and write-permission rules.
 */
export interface AgentManagerApi {
    /**
     * Create a complete Agent record.
     *
     * @param agent - A complete definition with an assigned identity and business extension fields.
     * @returns A copy of the data accepted by the Store.
     * @throws If the record is invalid, the Store rejects creation, or persistence fails.
     */
    create(agent: AgentData): Promise<AgentData>;
    /**
     * Save a complete Agent record under the Store's write rules.
     *
     * @param agent - A definition with a stable identity and business extension fields.
     * @returns A copy of the accepted record; changing it does not save another update.
     * @throws If the record is invalid, the Store rejects the write, or persistence fails.
     */
    save(agent: AgentData): Promise<AgentData>;
    /**
     * Read an Agent record by identity from the Store.
     *
     * @param id - The Agent identity.
     * @returns A data copy, or null when absence is confirmed.
     * @throws If reading fails; a read failure is never reported as absence.
     */
    getById(id: string): Promise<AgentData | null>;
    /**
     * Read the available Agent records from the Store.
     *
     * @returns Copies of the records; changing the array or its entries does not persist changes.
     * @throws If the collection cannot be read.
     */
    list(): Promise<AgentData[]>;
    /**
     * Ask the Store to remove one Agent record.
     *
     * @param id - The Agent identity.
     * @returns True when removed, or false when absence is confirmed.
     * @throws If the Store rejects deletion or persistence fails; rejection does not imply absence.
     */
    delete(id: string): Promise<boolean>;
    /**
     * Observe collection changes successfully admitted by this Manager, without replaying current records.
     *
     * Notifications begin after Store admission and do not await observers' long-running work.
     * Writing to the Store outside this Manager does not automatically publish Manager events.
     *
     * @param eventName - A named Agent event.
     * @param listener - The matching observer; failure does not undo an admitted change.
     * @returns An idempotent subscription release owned by the observer.
     */
    on<Type extends AgentEvent['type']>(eventName: Type, listener: EventListener<Extract<AgentEvent, {
        readonly type: Type;
    }>>): () => void;
}

/** An Agent record was removed from the collection. */
export interface AgentRemovedEvent {
    readonly type: 'agent.removed';
    readonly agentId: string;
}

/** The Agent collection accepted a record change; current is the accepted data. */
export interface AgentUpdatedEvent {
    readonly type: 'agent.updated';
    readonly agentId: string;
    readonly current: AgentData;
}

/** Narrow role values share the same snapshot contract. */
export interface AssistantMessage extends BaseMessage {
    readonly role: 'assistant';
    /** Ordered model content, including provider-executed tool calls and results. */
    readonly content: readonly AssistantMessagePart[];
}

/**
 * Ordered model output, including provider-executed tool calls and results.
 * Files share one variant; media types describe their contents.
 */
export type AssistantMessagePart = TextPart | ReasoningPart | ToolCallPart | ToolCallResultPart | FilePart | FileDataPart;

/** Identity and metadata shared by the existing message roles. */
export interface BaseMessage {
    /** Message identity; accepted snapshots have a definite ID. */
    readonly id?: string;
    /** Message metadata. */
    readonly metadata?: Readonly<Record<string, unknown>>;
    /** Optional message time in Unix milliseconds. */
    readonly timestamp?: number;
}

export interface BasePart<Metadata extends PartMetadata = PartMetadata> {
    readonly metadata?: Metadata;
}

/**
 * Participate in business checks before this tool batch; recovery may invoke the hook again.
 * One invocation can request several independently identified interruptions through the context.
 * Answers received before the current advancement exits do not resume it early. Recovery reuses
 * accepted requests and answers instead of creating duplicate requests.
 */
export type BeforeToolCallsHook = (context: ToolCallsHookContext) => Promise<void>;

/** Selected facts available during model-context projection. */
export interface ContextProjectionContext {
    /** Session facts captured for this read, when the caller is advancing a Session. */
    readonly sessionData?: Readonly<SessionData>;
    /** The Turn reading this context; its system prompt is the first base message. */
    readonly turnId: string;
    /** Selected path facts for this read, in path order. */
    readonly events: readonly EventData[];
    /** Model configuration adopted for this read; projection does not resolve mutable configuration. */
    readonly model: ModelInfo;
    /** Cancellation of the activity owning this read; omitted for reads outside an activity. */
    readonly signal?: AbortSignal;
}

/**
 * Derive a complete message list from the incoming messages, selected facts, and model
 * configuration. Keep the projection free of saved facts and model calls; capture any live
 * material as a fact before projecting it.
 *
 * Identical inputs and contributions produce identical context. Contributions receive the preceding
 * result in ascending order, with registration order breaking ties. Errors propagate to the reader.
 * Later reads omit withdrawn contributions.
 */
export type ContextProjector = (messages: readonly Message[], context: ContextProjectionContext) => readonly Message[] | Promise<readonly Message[]>;

/** Initial selections for a new Session. AI resolves omitted selections; standalone Atra requires a complete configuration. */
export interface CreateSessionRequest {
    /** Extension fields stay at the top level and are preserved by updates and forks. */
    readonly [key: string]: unknown;
    /** Optional caller-assigned ID for retrying the same creation. */
    readonly id?: string;
    /** Nonempty parent ID in the Session group. Omit for a root Session. */
    readonly parentId?: string;
    /** Display title; an empty or omitted title can use a UI fallback. */
    readonly title?: string;
    /** Registered Agent ID or inline Agent definition. */
    readonly agent?: SessionAgent;
    /** Supply known model or reasoning choices; AI fills the omitted choices. */
    readonly model?: Partial<SessionModelConfig>;
}

/**
 * Publish application messages, observe future messages and await one matching notification.
 *
 * Publish {@link _EventData | EventData} for Session history. Temporary messages carry durable: false.
 * Durable publications save their facts before notifying ordinary observers. Observers are not
 * responsible for required persistence, and observer failure does not undo an admitted result.
 * Borrowers share the creating application's lifetime and release only their own subscriptions.
 *
 * @example
 * ```ts
 * // Given an injected eventBus:
 * const release = eventBus.subscribe((message) => console.log(message.type));
 * try {
 *   console.log('Observer is active');
 * } finally {
 *   release();
 * }
 * ```
 */
export interface EventBusApi<Message = EventMessage> {
    /**
     * Admit and publish one message or a batch; durable facts in a batch belong to one Session.
     * Save the whole batch before notifying observers in input order. After saving or notification begins,
     * later cancellation does not alter completion guarantees or cancel observers' work.
     *
     * @param message - Messages interpreted and validated by the owning publisher.
     * @param signal - Cancels admission; an already aborted signal rejects with its reason before saving or notification.
     * @returns Resolves after admission and initiation of notification, without waiting for observers' long-running work.
     * @throws If admission fails, a pre-admission signal is aborted, or durable publication is requested after closure.
     * Temporary notifications after closure are ignored.
     */
    publish<Input extends Message>(message: Input | readonly Input[], signal?: AbortSignal): Promise<void>;
    /**
     * Observe future messages without replaying history.
     *
     * @param listener - The message observer.
     * @returns An idempotent subscription release owned by the subscriber.
     * @throws If the bus is already closed.
     */
    subscribe(listener: EventListener<Message>): () => void;
    /**
     * Await the first future message matching the predicate, without replaying history or advancing its publisher.
     * Unsubscribe on a match, predicate failure, cancellation or bus closure. This wait is process-local;
     * callers needing recovery first query saved facts.
     *
     * @param predicate - Selects a future message; a thrown error rejects this wait.
     * @param signal - Cancels only this wait.
     * @returns The first matching message.
     * @throws If the predicate fails, the signal is cancelled, or the bus closes before a match.
     */
    once(predicate: (message: Message) => boolean, signal?: AbortSignal): Promise<Message>;
}

/** An immutable record of a fact that occurred in a Session; durable facts form an append-only log. */
export interface EventData extends EventMessage {
    /** Session history retains this fact. Temporary notifications do not extend EventData. */
    readonly durable: true;
    /** Unique event identity. */
    readonly id: string;
    /** Identity of the Session that owns this event. */
    readonly sessionId: string;
    /** Event time in Unix milliseconds. */
    readonly timestamp: number;
    /** Identity of the owning Turn, when present. */
    readonly turnId?: string;
    /** Business data and correlation identities. */
    readonly payload: unknown;
}

/** A message observer; asynchronous work does not block later publisher work, and failure does not undo admitted facts. */
export type EventListener<Message> = (message: Message) => void | Promise<void>;

/** An extensible publisher-defined message; its publisher interprets fields and admission rules. */
export interface EventMessage {
    readonly sessionId?: string;
    readonly turnId?: string;
    /** The publisher-defined message type. */
    readonly type: string;
}

/**
 * File content prepared for one Context read. Projection produces it from a FilePart reference;
 * it is never saved as a message fact, so accepted history keeps durable references only.
 */
export interface FileDataPart extends BasePart {
    readonly type: 'file_data';
    /** Base64-encoded file content. */
    readonly data: string;
    readonly fileName?: string;
    /** Complete media type of the content, such as image/png. */
    readonly mediaType: string;
}

export interface FilePart extends BasePart {
    readonly type: 'file';
    /** Durable file reference interpreted by Context projection; Core preserves its value. */
    readonly url: string;
    readonly fileName?: string;
    readonly mediaType: string;
}

/** Provider-reported reason why generation ended. */
export type FinishReason = 'stop' | 'length' | 'tool-calls' | 'content-filter' | 'error';

/**
 * Register ordered Agent hooks and invoke execution or context-projection extension points.
 *
 * Contributions run in ascending order, with registration order breaking ties. Each contribution has
 * its own owner and cancellation signal. Middleware must obey its next-call contract; the owning
 * Turn, Step or tool operation accepts the resulting business facts.
 *
 * @example
 * ```ts
 * // Given an injected hookManager:
 * const controller = new AbortController();
 * const ref = hookManager.register({ beforeToolCalls: async () => {} }, 'example', controller.signal);
 * try {
 *   console.log('Hook is registered');
 * } finally {
 *   hookManager.unregister(ref);
 * }
 * ```
 */
export interface HookManagerApi {
    /**
     * Register an independent contribution; order defaults to zero and the signal owns only this contribution.
     *
     * @param hook - Execution and projection callbacks supplied by the feature.
     * @param ownerId - The contribution owner's identity.
     * @param signal - Ends eligibility for future entries into this contribution.
     * @param order - Ascending invocation order; equal values retain registration order.
     * @returns The independent registration ref.
     */
    register(hook: AgentHook, ownerId: string, signal: AbortSignal, order?: number): symbol;
    /** Withdraw a contribution from future entries; already entered results remain subject to the owning domain's acceptance rules. */
    unregister(ref: symbol): void;
    /** Wrap one Turn advancement. The Turn checks cancellation and pending interruptions before accepting completion. */
    aroundTurnExecution(context: TurnExecutionContext, next: TurnExecutionHookNext): Promise<void>;
    /** Wrap one Step; successful completion means this Step's result has been accepted. */
    aroundStep(context: StepHookContext, next: StepHookNext): Promise<void>;
    /** Wrap one logical model request and return a candidate response. */
    aroundModelRequest(context: ModelRequestHookContext, next: ModelRequestHookNext): Promise<ModelResponse>;
    /** Wrap one tool call and return a candidate result. */
    aroundToolCall(context: ToolCallHookContext, next: ToolCallHookNext): Promise<ToolResult>;
    /** Invoke contributions before executing the unfinished tool-call batch. */
    beforeToolCalls(context: ToolCallsHookContext): Promise<void>;
    /**
     * Build base messages from the selected facts, then await each active projector in order and
     * return the resulting message list for this read. Cancellation of the owning signal propagates
     * to the reader; a contribution withdrawn after entry keeps its returned result.
     *
     * @see {@link AgentHook.projectContext} for guidance on choosing a message extension.
     */
    projectContext(events: readonly EventData[], turnId: string, model: ModelInfo, sessionData?: Readonly<SessionData>, signal?: AbortSignal): Promise<Message[]>;
}

/**
 * Send HTTP(S) requests and read complete responses or response bodies through a stream.
 * HTTP error status codes are returned as responses; transport failures reject. Cancellation depends
 * on transport support. Streaming consumers own reading or cancelling the borrowed body.
 *
 * @example
 * ```ts
 * // Given an HTTP client:
 * const response = await httpClient.request({ url: 'https://example.com', method: 'GET' });
 * console.log(response.status, new TextDecoder().decode(response.body));
 * ```
 */
export interface HttpClient {
    /**
     * Send a request and collect the complete body as bytes before resolving.
     * @param request - URL, optional method, headers, body and transport cancellation signal.
     * @returns The status, lowercase headers and collected body, including HTTP error responses.
     * @throws If transport I/O fails or the requested redirect policy is unsupported.
     */
    request(request: HttpRequest): Promise<HttpResponse<ArrayBuffer>>;
    /**
     * Return a readable response body. Transports may deliver bytes as they arrive or collect the
     * complete response before returning a single chunk. No header timing or chunk boundaries are guaranteed.
     * Consumers read or cancel the body; cancellation follows the transport's support.
     */
    stream(request: HttpRequest): Promise<HttpResponse<ReadableStream<Uint8Array> | null>>;
}

/** HTTP(S) input. Redirects follow the client's default behavior unless explicitly manual. */
export interface HttpRequest {
    readonly url: string;
    readonly method?: string;
    readonly headers?: Readonly<Record<string, string>>;
    readonly body?: string | ArrayBuffer;
    readonly signal?: AbortSignal;
    /** Return one hop with its status and Location. Unsupported clients must reject before sending. */
    readonly redirect?: 'manual';
}

/** HTTP status is returned even for errors; header names are lowercase. */
export interface HttpResponse<TBody> {
    readonly status: number;
    /** Preserve the upstream reason phrase when supplied by the transport. */
    readonly statusText?: string;
    readonly headers: Readonly<Record<string, string>>;
    readonly body: TBody;
}

/** A copy of a queued message, without execution identity or progress. */
export interface InboxItem {
    /** The queued `UserMessage`. Its ID also identifies this Inbox item. */
    readonly message: UserMessage & {
        readonly id: string;
    };
    /** Creation time in Unix milliseconds. Saved list order determines which item is taken first. */
    readonly created: number;
    /** Explicit branch chosen by the sender. An omitted parent follows the latest Turn at delivery. */
    readonly previousTurnId?: string;
    /** Most recent failure to start a Turn for this message. The message stays available for retry. */
    readonly error?: string;
}

/** An interruption snapshot read from saved request and answer facts; it owns no waiting resources or execution commands. */
export interface Interruption<RequestedPayload = unknown, ResolvedPayload = unknown> {
    /** Request identity unique within the Session. */
    readonly requestId: string;
    /** The Session responsible for admission and advancement. */
    readonly sessionId: string;
    /** The event group associated with this request. */
    readonly turnId: string;
    /** The feature-defined interruption purpose. */
    readonly type: string;
    /** The submitted request data. */
    readonly payload: RequestedPayload;
    /** Request time in Unix milliseconds, used to order different requests. */
    readonly created: number;
    /** The first accepted answer, or undefined while unresolved. */
    readonly resolved: {
        readonly payload?: ResolvedPayload;
    } | undefined;
    /** Status derived from whether an answer has been accepted. */
    readonly status: InterruptionStatus;
}

/**
 * Saved requests and accepted answers, paired by requestId within the Session.
 * Plugins can specialize both payloads in their own on method. Match event.payload.type to the
 * request purpose and validate event.payload.payload before delivering the original event.
 */
export type InterruptionEvent<Request = unknown, Resolution = unknown> = InterruptionRequestedEvent<Request> | InterruptionResolvedEvent<Resolution>;

/**
 * One business request requiring resolution.
 *
 * A requestId identifies one request and at most one answer; recovery retains that identity. Features
 * choose whether to group several matters in one request or create independent requests. Multiple
 * requests can belong to one Turn, with independently accepted answers. Model failures and other
 * advancement errors do not create requests merely to retain execution.
 */
export interface InterruptionRequest<Payload = unknown> {
    /** Request identity unique within the Session; never reuse it for a different request. */
    readonly requestId: string;
    /** The owning feature's request purpose. */
    readonly type: string;
    /** Complete business request data. */
    readonly payload: Payload;
}

/** The Turn accepted an interruption request. */
export interface InterruptionRequestedEvent<Payload = unknown> extends EventData {
    readonly type: 'turn.interruption.requested';
    /** ID of the Turn that owns the request. */
    readonly turnId: string;
    /** The request ID, purpose, and data. */
    readonly payload: InterruptionRequest<Payload>;
}

/** A complete business answer correlated with its original request by requestId. */
export interface InterruptionResolution<Payload = unknown> {
    /** Identity of the original request being answered. */
    readonly requestId: string;
    /** The complete feature-validated answer; the feature validates completeness for requests containing several matters. */
    readonly payload?: Payload;
}

/** The Turn accepted the first resolution for an interruption request. */
export interface InterruptionResolvedEvent<Payload = unknown> extends EventData {
    readonly type: 'turn.interruption.resolved';
    /** ID of the Turn that owns the request. */
    readonly turnId: string;
    /** Complete resolution for the original request. Each request ID has at most one resolution event. */
    readonly payload: InterruptionResolution<Payload> & {
        /** Purpose copied from the original request. Older logs may omit it. */
        readonly type: string;
    };
}

/** Whether an interruption already has an accepted resolution fact. */
export type InterruptionStatus = 'interrupted' | 'resolved';

/** Minimal JSON Schema document, as consumed by an LLM tool definition. */
export type JSONSchema = Readonly<Record<string, unknown>>;

/** A value that survives the EventStore JSON persistence boundary unchanged. */
export type JsonValue = null | boolean | number | string | readonly JsonValue[] | {
    readonly [key: string]: JsonValue;
};

/**
 * Candidate content or an accepted snapshot of a complete message. Narrow by {@link Role} to read its parts.
 *
 * MessageDelta observes content during generation; it is not another message state. The owning domain
 * records one created fact after all transforms complete. Unchanged system instructions remain active
 * along their branch without another created fact. History queries and recovery read saved transforms.
 */
export type Message = SystemMessage | UserMessage | AssistantMessage | ToolMessage;

/**
 * A complete message and all of its content transforms have been accepted together.
 * System instructions remain active along the branch until another system created fact replaces them.
 */
export interface MessageCreatedEvent extends EventData {
    readonly type: 'message.created';
    readonly turnId: string;
    readonly payload: {
        /** The complete message before any Transformer ran. */
        readonly message: Message & {
            readonly id: string;
        };
        /** Apply these transforms to the message in array order to obtain its final content. */
        readonly transforms: readonly MessageTransform[];
        /** Owning Step for an assistant message accepted during execution. */
        readonly stepIndex?: number;
        /** Actual model request that produced this message, when applicable. */
        readonly modelRequestId?: string;
        /** ID of the original `UserMessage` for an edit or resend. */
        readonly originMessageId?: string;
    };
}

/** A temporary content increment before the first complete snapshot is accepted. */
export interface MessageDelta {
    readonly durable: false;
    /** Message content delta notification. */
    readonly type: 'message.delta';
    /** Owning Session identity. */
    readonly sessionId: string;
    /** Owning Turn identity. */
    readonly turnId: string;
    /** The actual model request producing this candidate. */
    readonly modelRequestId: string;
    /** Owning logical Step, when this is an assistant message for a Step. */
    readonly stepIndex?: number;
    /** Unix millisecond timestamp of this delta. */
    readonly timestamp: number;
    /** Candidate message identity; it does not imply an accepted complete snapshot. */
    readonly messageId: string;
    /** Ordered content increments observed in this notification. */
    readonly delta: readonly Part[];
    /** This unaccepted candidate is no longer usable; consumers remove its earlier deltas. */
    readonly discarded?: true;
    /** Temporary usage reported by the associated model request. */
    readonly usage?: Usage;
    /** Generation finish reason, without implying message acceptance. */
    readonly finishReason?: FinishReason;
}

/** Transient notifications after Inbox writes. Use the message ID to look up a pending item. */
export type MessageInboxEvent = MessageInboxItemAddedEvent | MessageInboxItemRemovedEvent | MessageInboxItemsChangedEvent;

/** A message entered the queue, including a failed launch returned for retry. */
export interface MessageInboxItemAddedEvent {
    readonly type: 'message-inbox.item.added';
    readonly sessionId: string;
    readonly messageId: string;
}

/** A message was withdrawn or taken for delivery. Delivery may still fail. */
export interface MessageInboxItemRemovedEvent {
    readonly type: 'message-inbox.item.removed';
    readonly sessionId: string;
    readonly messageId: string;
}

/** Reload this Session’s pending messages after a successful queue write. */
export interface MessageInboxItemsChangedEvent {
    readonly type: 'message-inbox.items.changed';
    readonly sessionId: string;
}

/** One change to the current message content; all other fields remain unchanged. */
export interface MessageTransform {
    /** Append or prepend parts to the current content, or replace the entire content. */
    readonly type: 'append' | 'prepend' | 'replace';
    /** Why this content transform was applied. */
    readonly intent?: string;
    /** Complete parts to insert or replace; an empty replacement clears the content. */
    readonly content: readonly Part[];
}

/**
 * Contribute content changes that should be saved with a new message. For example, keep shared
 * instructions in a system message or capture Git status with a user message. The original message
 * and its transforms are saved together, so replay and fork can recover the version added at creation.
 *
 * Runs during normal creation of system, user, assistant and tool messages, before the
 * message.created fact is accepted. Reusing unchanged system instructions, reading saved facts
 * and synthesizing cancellation results do not run transformers.
 *
 * Saved content helps keep earlier messages stable for prefix caching. Each copy included in a
 * request still takes up context space, even on a cache hit.
 *
 * @see {@link _AgentHook.projectContext | AgentHook.projectContext} to adapt existing facts for a context read.
 */
export interface MessageTransformer {
    readonly id: string;
    /**
     * A short title for the contribution, such as "Skill prompt".
     * Used when the returned transform omits its own intent.
     */
    readonly intent?: string;
    /** Receives the raw message and all preceding transforms, without publishing the event. */
    match(event: MessageCreatedEvent): boolean;
    /** Exceptions terminate creation. undefined contributes no transform. */
    transform(event: MessageCreatedEvent, context: TurnExecutionContext): MessageTransform | undefined | Promise<MessageTransform | undefined>;
}

/**
 * Message creation contributions, in registration order. Borrowers unregister their own contributions.
 *
 * @example
 * ```ts
 * const transformer: Parameters<typeof messageTransformerManager.register>[0] = {
 *   id: 'example-context',
 *   intent: 'Add context to system messages',
 *   match: (event) => event.payload.message.role === 'system',
 *   transform: () => ({ type: 'append', content: [{ type: 'text', text: 'Additional context' }] }),
 * };
 * messageTransformerManager.register(transformer);
 * try {
 *   console.log(messageTransformerManager.list());
 * } finally {
 *   messageTransformerManager.unregister(transformer);
 * }
 * ```
 */
export interface MessageTransformerManager {
    /** Register a Transformer with a unique, nonempty identity. */
    register(transformer: MessageTransformer): void;
    /** Withdraw this exact registration from subsequent message creation. */
    unregister(transformer: MessageTransformer): void;
    /** Current Transformers in registration order. */
    list(): readonly MessageTransformer[];
}

/** A client bound to one model for an execution. Later configuration edits do not change this client. */
export interface ModelClient {
    /** Stable provider name and model ID for this client. */
    readonly ref: ModelRef;
    /** Model settings in effect when the client was created. */
    readonly config: ModelConfig;
    /** Capability snapshot for this execution. Unknown facts may be absent. */
    readonly info: ModelInfo;
    /** The owner closes once its work ends. Repeated closes are safe. Borrowed resources stay open. */
    close?(): void | Promise<void>;
    /** Execute one request and resolve its complete assistant message, including any tool calls. Reject on failure or cancellation. */
    generate(request: ModelRequest): Promise<ModelResponse>;
    /** Yield response chunks in order. Iteration fails if generation fails or the request is cancelled. */
    stream(request: ModelRequest): AsyncIterable<ModelStreamChunk>;
    /** Search through this model's configured provider. Rejects on failure or cancellation. */
    webSearch?(input: WebSearchInput): Promise<WebSearchResponse>;
    /**
     * Fetch page text through this model's configured provider.
     * Returns undefined synchronously if the request cannot be accepted, without starting I/O.
     * An accepted request rejects on failure or cancellation.
     */
    webFetch?(input: WebFetchInput): Promise<WebFetchResponse> | undefined;
}

/** User settings, with provider-owned extensions. */
export interface ModelConfig {
    /** Implementation-specific settings preserved across edits. */
    readonly [key: string]: unknown;
    /** Upstream identifier, unique within this provider configuration. */
    readonly modelId: string;
    /** User-defined display label. Omit to display the model ID. */
    readonly name?: string;
    /** User-declared total context capacity in tokens. */
    readonly contextWindow?: number;
    /** User-declared input token limit. Omit to use the provider value. */
    readonly inputTokenLimit?: number;
    /** User-declared output token limit, independent of the default request budget. */
    readonly outputTokenLimit?: number;
    /** Accepted input formats. An explicit empty list disables all listed modalities. */
    readonly supportedInputTypes?: readonly ModelInputType[];
    /** Output formats enabled for this model. */
    readonly supportedOutputTypes?: readonly ModelOutputType[];
    /** Override the provider's tool calling capability. */
    readonly toolCalling?: boolean;
    /** User-declared controls and accepted values. False disables reasoning, omission uses provider capabilities. */
    readonly reasoning?: false | ReasoningCapabilities;
    /** Default output budget for requests, subject to the provider output limit. */
    readonly maxOutputTokens?: number;
}

/** Diagnostic data for one failed model request. */
export interface ModelErrorData {
    /** Error category reported by the provider or request adapter. */
    readonly name: string;
    /** Diagnostic description of the failed request. */
    readonly message: string;
    /** HTTP status. A value of -1 means the request did not reach HTTP. Omit when no status is available. */
    readonly status?: number;
    /** Error code from the Provider. */
    readonly providerCode?: string;
    /** Request ID from the Provider. */
    readonly requestId?: string;
    /** Whether Provider details indicate that retrying can succeed. */
    readonly retryable?: boolean;
    /** Provider retry delay in milliseconds. */
    readonly retryAfterMs?: number;
}

/**
 * Track one local request with modelRequestId. An automatic retry has a schedule before its start.
 * A request with only a start event has an unknown result.
 * The Session stores start and terminal events. These events omit request and response bodies.
 * A later message or processing failure does not change a completed Provider response.
 */
export type ModelEvent = ModelRequestScheduledEvent | ModelRequestStartedEvent | ModelRequestTerminalEvent;

/**
 * Provider-reported model facts, from discovery or bundled catalogs. Never carries
 * user-owned fields: `maxOutputTokens` belongs to ModelConfig.
 */
export interface ModelInfo {
    /** Upstream model identifier, also available when other facts are unknown. */
    readonly modelId: string;
    /** Display name supplied by the provider or bundled catalog. */
    readonly name?: string;
    /** Total context capacity in tokens, when known. */
    readonly contextWindow?: number;
    /** Maximum number of input tokens accepted per request. */
    readonly inputTokenLimit?: number;
    /** Maximum number of output tokens supported per request. */
    readonly outputTokenLimit?: number;
    /** Input formats the provider reports for this model. */
    readonly supportedInputTypes?: readonly ModelInputType[];
    /** Output formats the provider reports for this model. */
    readonly supportedOutputTypes?: readonly ModelOutputType[];
    /** Whether the model supports tool calls. Omit when unknown. */
    readonly toolCalling?: boolean;
    /** Supported reasoning controls. False explicitly disables support. Omit when unknown. */
    readonly reasoning?: false | ReasoningCapabilities;
}

/** Input format a model can consume. */
export type ModelInputType = 'text' | 'image' | 'video' | 'pdf';

/** Output format a model can produce. */
export type ModelOutputType = 'text' | 'image' | 'video';

/** Single configuration commits identify the saved name. Observers can reread it without exposing credentials. */
export interface ModelProviderAddedEvent {
    /** Event name used for subscription and narrowing. */
    readonly type: 'model.provider.added';
    /** Saved provider name affected by this change. */
    readonly name: string;
}

/** A provider bound to one configuration. The plugin owns any shared authorization state. */
export interface ModelProviderClient {
    /** The settings bound at creation, including the configured model IDs. */
    readonly config: ModelProviderConfig;
    /**
     * Query suggestions without changing the configured models. Omit this method if discovery is unsupported.
     * @returns Available model descriptions, or an empty list when discovery is unavailable.
     * @throws If the caller cancels discovery.
     */
    listModelInfos?(signal?: AbortSignal): Promise<readonly ModelInfo[]>;
    /**
     * Read capabilities for an upstream model ID, including IDs not yet saved.
     * @returns Known facts, or just the model ID when no information is available.
     * @throws If the caller cancels the lookup.
     */
    getModelInfo(modelId: string, signal?: AbortSignal): Promise<ModelInfo>;
    /**
     * Resolve a configured ID and its capabilities from this provider. Missing optional facts do not prevent creation.
     * @returns A fresh client owned by the caller.
     * @throws If the model is not configured, initialization fails or the caller cancels.
     */
    createModelClient(modelId: string, signal?: AbortSignal): Promise<ModelClient>;
}

/** Persisted settings for one named provider. Multiple configurations can use the same implementation. */
export interface ModelProviderConfig {
    /** Provider-owned settings. Preserve unknown fields when editing a saved configuration. */
    readonly [key: string]: unknown;
    /** Declared provider type. The protocol and other settings can affect which implementation serves it. */
    readonly type: string;
    /** Unique saved name referenced by ModelRef.provider. */
    readonly name: string;
    /** Configured models in display order. IDs are unique within this configuration. */
    readonly models: readonly ModelConfig[];
}

/** Committed provider configuration changes. Factory registration does not emit these events. */
export type ModelProviderEvent = ModelProviderAddedEvent | ModelProviderUpdatedEvent | ModelProviderRemovedEvent | ModelProvidersChangedEvent;

/** Provider configuration events indexed by their subscription names. */
export type ModelProviderEventMap = {
    [Event in ModelProviderEvent as Event['type']]: Event;
};

/** A plugin registers one factory per implementation, independent of saved configurations. */
export interface ModelProviderFactory {
    /** Unique registration key used to replace or unregister this implementation. */
    readonly type: string;
    /** Display name of this implementation, independent of the saved configuration name. */
    readonly name: string;
    /** Lower values match first. The default is zero. Equal priorities retain registration order. */
    readonly order?: number;
    /** Synchronous local support check. No network, authorization or client construction. */
    match(config: ModelProviderConfig): boolean;
    /**
     * Bind and validate one matching configuration locally, without I/O or acquiring resources.
     * @throws If this implementation cannot use the supplied settings.
     */
    create(config: ModelProviderConfig): ModelProviderClient;
}

/**
 * Manage saved provider settings independently of installed factories.
 * Writes resolve after persistence and publish only committed changes. Removing or renaming entries
 * preserves stored references and leaves existing clients unaffected.
 */
export interface ModelProviderManagerApi {
    /** Registered implementations in matching order, lowest order first and then registration order. */
    readonly providerFactories: readonly ModelProviderFactory[];
    /** Replace the registration for this type. Reject unsafe integer orders. Registration emits no settings events. */
    registerProviderFactory(factory: ModelProviderFactory): void;
    /** Withdraw a factory by type without deleting settings or closing existing clients. */
    unregisterProviderFactory(type: string): void;
    /** Read saved settings by name, or null when absent, even if no implementation is installed. */
    getProviderByName(name: string): Promise<ModelProviderConfig | null>;
    /** Return all saved configurations in selection order, including unavailable providers. */
    getProviders(): Promise<ModelProviderConfig[]>;
    /** Append a provider. Reject duplicate names or invalid settings and return the saved configuration on success. */
    addProvider(config: ModelProviderConfig): Promise<ModelProviderConfig>;
    /** Replace an existing provider by its original name. Renaming emits removed then added. Reject missing or conflicting names. */
    updateProvider(name: string, config: ModelProviderConfig): Promise<ModelProviderConfig>;
    /** Remove a provider by name. Ignore an absent provider. */
    removeProvider(name: string): Promise<void>;
    /** Set the complete order and emit model.providers.changed. Reject missing, duplicate or unknown names. */
    reorderProviders(names: readonly string[]): Promise<void>;
    /** Read saved model settings without matching a factory or querying capabilities. Return null when absent. */
    getModelConfig(ref: ModelRef): Promise<ModelConfig | null>;
    /** List configured models in display order. Return [] for an absent provider. */
    getModelConfigs(providerName: string): Promise<ModelConfig[]>;
    /** Append a model and return its saved settings. Reject missing providers and duplicate IDs. */
    addModelConfig(providerName: string, model: ModelConfig): Promise<ModelConfig>;
    /** Replace a model by its original reference. Reject missing entries and conflicting IDs. */
    updateModelConfig(ref: ModelRef, model: ModelConfig): Promise<ModelConfig>;
    /** Remove a model from the provider. Ignore missing entries. */
    removeModelConfig(providerName: string, modelId: string): Promise<void>;
    /** Set the complete model order. Reject missing providers and missing, duplicate or unknown model IDs. */
    reorderModelConfigs(providerName: string, modelIds: readonly string[]): Promise<void>;
    /** Bind saved settings or a draft locally. Return null if no factory can serve the configuration. */
    createModelProviderClient(config: ModelProviderConfig): ModelProviderClient | null;
    /**
     * Create a fresh client for a saved reference. The caller reuses it for the execution and closes it afterwards.
     * @param signal Cancels initialization including capability lookup.
     * @throws If the provider or model is unavailable, creation fails or the caller cancels.
     */
    createModelClient(ref: ModelRef, signal?: AbortSignal): Promise<ModelClient>;
    /** Observe committed changes of one type. Call the returned function to unsubscribe. */
    on<T extends keyof ModelProviderEventMap>(type: T, listener: EventListener<ModelProviderEventMap[T]>): () => void;
}

/** A saved provider was removed or renamed. Stored model references remain intact. */
export interface ModelProviderRemovedEvent {
    /** Event name used for subscription and narrowing. */
    readonly type: 'model.provider.removed';
    /** Saved provider name affected by this change. */
    readonly name: string;
}

/** A saved provider or one of its configured models changed without renaming the provider. */
export interface ModelProviderUpdatedEvent {
    /** Event name used for subscription and narrowing. */
    readonly type: 'model.provider.updated';
    /** Saved provider name affected by this change. */
    readonly name: string;
}

/** A collection operation, such as reordering configurations, has committed. */
export interface ModelProvidersChangedEvent {
    /** Event name used for subscription and narrowing. */
    readonly type: 'model.providers.changed';
}

/**
 * A model's structured identity: `provider` is the unique provider name and
 * `model` is the server-side model id — never a display name or a local config id.
 * Stored and exchanged as an object; the `provider / model` text is display-only
 * and is never parsed back.
 */
export interface ModelRef {
    /** Name of the saved provider configuration. */
    readonly provider: string;
    /** Exact upstream model ID within that configuration. */
    readonly model: string;
}

/** One model request's read-only messages, tool declarations and request options. */
export interface ModelRequest {
    /** Conversation messages; system messages are projected into instructions. */
    readonly messages: readonly Message[];
    /** Tools available to this request; absence means tool calling is unsupported. */
    readonly tools?: readonly ToolSpec[];
    /** Reasoning selection for this call; replaces Session defaults completely, including an explicit empty object. */
    readonly reasoning?: ReasoningOptions;
    /** Override the configured output budget for this request only. */
    readonly maxOutputTokens?: number;
    /** Cancellation signal for this call. */
    readonly signal?: AbortSignal;
    /** The owning Session identity, also read by the `{{ request.sessionId }}` expression. Independent calls may omit it. */
    readonly sessionId?: string;
}

/** The caller cancelled a started request before a response was accepted. */
export interface ModelRequestCancelledEvent extends EventData {
    /** Request event name used for subscription and narrowing. */
    readonly type: 'model.request.cancelled';
    /** Identity of the cancelled request. */
    readonly payload: {
        /** Request ID from the start event. */
        readonly modelRequestId: string;
    };
}

/**
 * The provider returned a response. This does not imply acceptance of an assistant message or Turn completion.
 * Match modelRequestId to the start event in this Session. Step requests have a turnId and a start stepIndex.
 * Independent requests can omit turnId. Usage is optional even on success.
 */
export interface ModelRequestCompletedEvent extends EventData {
    /** Request event name used for subscription and narrowing. */
    readonly type: 'model.request.completed';
    /** Completion details for the request identified by modelRequestId. */
    readonly payload: {
        /** Request ID from the start event. */
        readonly modelRequestId: string;
        /** Usage reported for the request. */
        readonly usage?: Usage;
        /** Reason generation ended, if the provider reported one. */
        readonly finishReason?: FinishReason;
        /** Unix milliseconds when the adapter received the first content-bearing streamed output. */
        readonly streamOutputStartTime?: number;
    };
}

/**
 * One request attempt failed. Inspect error for provider diagnostics. Automatic retry may follow.
 * A request failure alone does not establish a Turn error.
 */
export interface ModelRequestFailedEvent extends EventData {
    /** Request event name used for subscription and narrowing. */
    readonly type: 'model.request.failed';
    /** Request identity and diagnostics for the failed attempt. */
    readonly payload: {
        /** Request ID from the start event. */
        readonly modelRequestId: string;
        /** Failure details for this attempt, including any retry guidance. */
        readonly error: ModelErrorData;
    };
}

/** Propose a response, or call and await next at most once. */
export type ModelRequestHook = (context: ModelRequestHookContext, next: ModelRequestHookNext) => Promise<ModelResponse>;

/** Read-only input and execution context for a Step's model request. */
export interface ModelRequestHookContext extends TurnExecutionContext {
    /** Identity of this logical request; execution retains it, while a new request uses a new identity. */
    readonly modelRequestId: string;
    /** The read-only request projected from business facts; hooks must not replace it temporarily. */
    readonly request: ModelRequest;
}

/** Continue with the established input and return a response awaiting business acceptance. */
export type ModelRequestHookNext = () => Promise<ModelResponse>;

/** Model details recorded for one request. The record omits credentials. */
export interface ModelRequestModel {
    /** Model selected for the request. */
    readonly ref: ModelRef;
    /** Selected model name. */
    readonly name?: string;
    /** Context window declared at the time of the request. */
    readonly contextWindow?: number;
    /** Input token limit declared at the time of the request. */
    readonly inputTokenLimit?: number;
    /** Output token limit declared at the time of the request. */
    readonly outputTokenLimit?: number;
    /** Output token limit selected for the request. */
    readonly maxOutputTokens?: number;
    /** Reasoning options used by the request. */
    readonly reasoning?: ReasoningOptions;
}

/** The current advancement scheduled an automatic retry, with a fresh request ID. */
export interface ModelRequestScheduledEvent extends EventData {
    /** Request event name used for subscription and narrowing. */
    readonly type: 'model.request.scheduled';
    /** Identity and planned start time of the retry. */
    readonly payload: {
        /** Fresh request ID reserved for this retry. */
        readonly modelRequestId: string;
        /** Step whose request is being retried. */
        readonly stepIndex: number;
        /** Earliest planned automatic start, in Unix milliseconds. */
        readonly startTime: number;
    };
}

/** Atra accepted the request and saves this event before invoking the model. */
export interface ModelRequestStartedEvent extends EventData {
    /** Request event name used for subscription and narrowing. */
    readonly type: 'model.request.started';
    /** Request identity, model snapshot and owning step. */
    readonly payload: {
        /** ID for this request. A new request has a new ID. */
        readonly modelRequestId: string;
        /** Model settings and capabilities captured when this attempt started. */
        readonly model: ModelRequestModel;
        /** Step that owns the request. Standalone requests omit it. */
        readonly stepIndex?: number;
    };
}

/** A saved request result. Each start event has at most one terminal event. */
export type ModelRequestTerminalEvent = ModelRequestCompletedEvent | ModelRequestFailedEvent | ModelRequestCancelledEvent;

/** Complete output of one model request. */
export interface ModelResponse {
    /** The assistant message; may contain `tool-call` parts. */
    message: AssistantMessage;
    /** Token counts for this request, when reported. */
    usage?: Usage;
    /** Completion reason, when reported by the provider. */
    finishReason?: FinishReason;
}

// 生成器修正：源自 @atra/api#ModelStreamChunk
/** One ordered update from a streaming request. */
export interface ModelStreamChunk {
    /** Text/reasoning updates reuse their block id; unkeyed Parts are complete independent content. */
    delta: Part[];
    /** Whole usage snapshot for this call, not a delta; the latest reported snapshot wins. */
    usage?: Usage;
    /** Unix milliseconds when the adapter received the first content-bearing model output from an actual stream. Omit for buffered responses. */
    streamOutputStartTime?: number;
    /** Completion reason reported for this stream. */
    finishReason?: FinishReason;
}

/** Message content uses text, reasoning and file values, together with tool proposals and results. */
export type Part = TextPart | ReasoningPart | FilePart | FileDataPart | ToolCallPart | ToolCallResultPart;

export type PartMetadata = Readonly<Record<string, unknown>>;

/** Reasoning controls supported by the provider for one model. */
export interface ReasoningCapabilities {
    /** Accepted effort identifiers in provider order. */
    readonly efforts?: readonly string[];
    /** Whether callers can explicitly enable and disable reasoning. */
    readonly toggle?: boolean;
    /** Supported reasoning token range. Omitted bounds are unknown. */
    readonly budget?: {
        /** Smallest accepted reasoning budget in tokens. */
        readonly min?: number;
        /** Largest accepted reasoning budget in tokens. */
        readonly max?: number;
    };
}

/** A reasoning selection for one request; never persisted on model configuration. */
export interface ReasoningOptions {
    /** Provider-defined reasoning effort for this selection. */
    readonly effort?: string;
    /** Explicitly enable or disable reasoning when supported. */
    readonly enabled?: boolean;
    /** Requested reasoning budget in tokens. */
    readonly budgetTokens?: number;
}

export interface ReasoningPart extends BasePart<ReasoningPartMetadata> {
    readonly type: 'reasoning';
    readonly id?: string;
    readonly text: string;
}

export interface ReasoningPartMetadata extends PartMetadata {
    readonly startTime?: number;
    readonly endTime?: number;
}

/** The message's role in model input. */
export type Role = 'system' | 'user' | 'assistant' | 'tool';

/** Use an ID to follow a registered Agent or supply an inline definition for this Session. */
export type SessionAgent = string | AgentData;

/** Agent and model selection for a Session. */
export interface SessionConfig<Agent = SessionAgent> {
    /** A saved Agent ID or an inline definition. Resolved selections contain the full Agent. */
    readonly agent: Agent;
    /** Model and reasoning to use on the next advancement. */
    readonly model: SessionModelConfig;
}

/** Saved Session metadata. Use SessionManager for messages, Turns and live commands. */
export interface SessionData extends SessionConfig {
    /** Extension fields stay at the top level and are preserved by updates and forks. */
    readonly [key: string]: unknown;
    /** Stable, nonempty Session identity for commands and queries. */
    readonly id: string;
    /** Nonempty parent ID in the Session group. Omit for a root Session. */
    readonly parentId?: string;
    /** Finite creation time in Unix milliseconds. */
    readonly created: number;
    /** Display title; an empty or omitted title can use a UI fallback. */
    readonly title?: string;
    /** Last observed status for listings. It may be absent or stale. Use `SessionManagerApi.getById` for current execution. */
    readonly status?: SessionStatus;
}

/** A Session record was inserted. */
export interface SessionDataAddedEvent {
    readonly type: 'session.data.added';
    readonly sessionId: string;
}

/** SessionStore notifications. These changes are not saved in Turn history. */
export type SessionDataEvent = SessionDataAddedEvent | SessionDataUpdatedEvent | SessionDataRemovedEvent;

/** A Session record was removed. */
export interface SessionDataRemovedEvent {
    readonly type: 'session.data.removed';
    readonly sessionId: string;
}

/** A Session record was saved. Read the current record by ID. */
export interface SessionDataUpdatedEvent {
    readonly type: 'session.data.updated';
    readonly sessionId: string;
}

/**
 * Observe Session changes through sessionManager.on. Filter by sessionId, then by turnId for one Turn.
 * SessionData changes and streaming deltas are transient. Read saved execution facts with
 * getSessionEvents or getTurn. A Session may also contain requests outside a Turn.
 */
export type SessionEvent = SessionDataEvent | TurnEvent | InterruptionEvent | StepEvent | MessageCreatedEvent | MessageDelta | ModelEvent | ToolCallEvent;

/** Read-only Session details with current execution status, history, and branch ends. */
export interface SessionInfo extends SessionData {
    /** Current status across the Session, derived from accepted events and local execution. */
    readonly status: SessionStatus;
    /** Accepted events across all branches in append order. */
    readonly events: readonly EventData[];
    /** Turns with no successor, in start order, including completed and cancelled Turns. */
    readonly leafTurns: readonly TurnInfo[];
}

/**
 * Manage Session records, conversation branches, and Turn execution. Await each command before
 * calling another operation that depends on its result. Queries return snapshots.
 *
 * A Session ID selects the conversation. A {@link TurnId} identifies an execution for branching
 * and progress queries. A {@link UserMessage} ID identifies the message to resend or the Turn to
 * cancel or resume. Use `sessionMessageInboxManager.submit` to queue a message when the Session
 * is busy or the Inbox already has pending messages.
 *
 * @example
 * Given an existing `sessionId`, send a `UserMessage` and read its Turn status.
 * ```ts
 * const userMessageId = crypto.randomUUID();
 * const turnId = await sessionManager.send(sessionId, {
 *   id: userMessageId,
 *   role: 'user',
 *   content: [{ type: 'text', text: 'Summarize the discussion.' }],
 * });
 * const turn = await sessionManager.getTurn(sessionId, turnId);
 * ```
 */
export interface SessionManagerApi {
    /**
     * Create an idle Session and return its saved record. AI fills missing selections from product
     * defaults. Standalone Atra requires an Agent, model, and reasoning configuration.
     * Supply the same ID to retry creation. An existing ID returns its saved record and ignores the
     * other fields. Concurrent creates with the same ID can conflict. The signal applies before admission.
     */
    create(request?: CreateSessionRequest, signal?: AbortSignal): Promise<SessionData>;
    /**
     * Copy the selected branch through `throughTurnId`, including that Turn and its predecessors.
     * The selected Turn's terminal event sets the inclusive cutoff for Turn and Session-level events.
     * Each Turn on the path must have completed or been cancelled by that point. Reject an unknown
     * Turn or a broken history path.
     * Return the ID of a new idle root Session with the source's current settings and an empty Inbox.
     */
    fork(sessionId: string, throughTurnId: TurnId): Promise<string>;
    /**
     * Patch the latest Session record and return the saved result. Supports title, Agent, model,
     * and plugin fields. If concurrent updates write the same field, the last applied value wins.
     */
    update(sessionId: string, changes: UpdateSessionRequest): Promise<SessionData>;
    /**
     * Stop execution and remove the Session's record, history, and Inbox, including discoverable
     * descendants. Report errors recording cancellation and continue removal. Remove descendants
     * before their parents. An unreadable child record can leave an orphan. If deletion of a known
     * child fails, retain its parent for retry. Use the target ID even if its record or log is
     * unreadable. Already absent data counts as removed.
     */
    delete(sessionId: string): Promise<void>;
    /** Read Session details with current execution status. Return `null` for a missing record. Read errors reject. */
    getById(sessionId: string): Promise<SessionInfo | null>;
    /**
     * Read saved events across all branches in append order. Pass the last seen event ID as
     * `afterEventId` to read events after it. An omitted or unknown cursor returns all available events.
     * A missing log returns an empty array.
     */
    getSessionEvents(sessionId: string, afterEventId?: string): Promise<readonly EventData[]>;
    /** List saved Session records. Report and skip individual unreadable records. */
    list(): Promise<readonly SessionData[]>;
    /** Read the parent chain from the direct parent to the root. Reject a missing Session, a missing parent, or a cycle. */
    getAncestors(sessionId: string): Promise<readonly SessionData[]>;
    /** List readable direct children by their saved `parentId`. */
    getChildren(sessionId: string): Promise<readonly SessionData[]>;
    /** List readable descendants in parent-before-child order, excluding the named Session. Reject a cycle. */
    getDescendants(sessionId: string): Promise<readonly SessionData[]>;
    /**
     * Send a `UserMessage` after the latest Turn at admission, or at the root of an empty Session.
     * The latest Turn is the one with the most recent `turn.started` in the Session log.
     * For `send`, `sendAfterTurn`, and `resend`, validate the `UserMessage` and the chosen predecessor
     * before cancelling an unfinished predecessor. Other Turns continue independently. If the start
     * fails after cancellation, the predecessor stays cancelled.
     *
     * Return the new Turn ID once the Session accepts `turn.started` with the original `UserMessage`.
     * Message transformation and execution continue in the background. Track progress with
     * `getTurn` for status, results and errors. Supply a `UserMessage`
     * ID unique within the Session if you need it before the call returns. Otherwise read the assigned ID
     * from `turn.started.payload.userMessage.id`. The signal applies to admission. Use
     * `cancel(sessionId, userMessageId)` to stop the admitted Turn.
     */
    send(sessionId: string, userMessage: UserMessage, signal?: AbortSignal): Promise<TurnId>;
    /**
     * Send a `UserMessage` after the specified Turn in this Session. Pass `null` to start a new branch
     * at the root with empty history. See `send` for predecessor cancellation, signal, and return semantics.
     */
    sendAfterTurn(sessionId: string, previousTurnId: TurnId | null, userMessage: UserMessage, signal?: AbortSignal): Promise<TurnId>;
    /**
     * Send a copy of an earlier `UserMessage` from its original position in history. The new Turn has
     * the same predecessor as the original. Omit `editedContent` to reuse the original content.
     * The copied `UserMessage` gets a new ID and records `userMessageId` as its `originMessageId`.
     * Both Turns remain in history. Reject an unknown `UserMessage` ID. See `send` for predecessor
     * cancellation, signal, and return semantics.
     */
    resend(sessionId: string, userMessageId: string, editedContent?: UserMessage['content'], signal?: AbortSignal): Promise<TurnId>;
    /**
     * Cancel unfinished Turns in this Session and its discoverable descendants. Return once their
     * cancellation facts are accepted. Pending messages remain in the Inbox.
     */
    cancel(sessionId: string): Promise<void>;
    /** Cancel the Turn for this `UserMessage` ID in the named Session. An absent or terminal Turn has no effect. */
    cancel(sessionId: string, userMessageId: string): Promise<void>;
    /**
     * Continue the existing Turn for this `UserMessage` ID when its status is `idle` or `error`. Return the
     * same Turn ID once `turn.resumed` is accepted. Execution continues in the background. Return
     * `null` if no resumable Turn exists for this message. Use `resolveInterruption` to answer a waiting request.
     * The signal applies to admission.
     */
    resume(sessionId: string, userMessageId: string, signal?: AbortSignal): Promise<TurnId | null>;
    /**
     * Submit the feature-validated answer for the `requestId` from `turn.interruption.requested`.
     * Keep the first answer. Reject an unknown request or an answer for a terminal Turn.
     * Once all requests for the Turn are answered and the previous execution has exited, try to
     * resume the same Turn automatically. The answer can be accepted before the Turn resumes.
     * It stays accepted if resuming fails.
     */
    resolveInterruption(sessionId: string, resolution: InterruptionResolution): Promise<void>;
    /** Read one Turn's status and accepted events together. Return null if its start is absent. */
    getTurn(sessionId: string, turnId: TurnId): Promise<TurnInfo | null>;
    /**
     * Observe future changes across Sessions without replay. Filter by sessionId in the listener.
     * Saved facts are accepted before notification. Observers do not delay the publisher.
     * Call the returned function to unsubscribe. Closing the Manager also ends the subscription.
     *
     * @example
     * ```ts
     * const release = sessionManager.on('turn.completed', async ({ sessionId, turnId }) => {
     *   const turn = await sessionManager.getTurn(sessionId, turnId);
     *   console.log(turn?.response);
     * });
     * ```
     */
    on<Type extends SessionEvent['type']>(eventName: Type, listener: EventListener<Extract<SessionEvent, {
        readonly type: Type;
    }>>): () => void;
}

/** Owns queued user messages and delivers them to Turns. Submission and successful Turn completion trigger automatic delivery attempts. */
export interface SessionMessageInboxManager {
    /** Return queued user messages in delivery order. */
    list(sessionId: string): Promise<readonly InboxItem[]>;
    /** Read one pending item by its `UserMessage` ID. */
    getById(sessionId: string, messageId: string): Promise<InboxItem | null>;
    /**
     * Return the `UserMessage` ID. Start a Turn directly when the Session is idle and the Inbox is
     * empty. Otherwise save the message to the Inbox for delivery when idle. If starting a Turn fails,
     * keep the original message and the error in the Inbox.
     */
    submit(sessionId: string, message: UserMessage, previousTurnId?: string, signal?: AbortSignal): Promise<string>;
    /** Start the specified item immediately, replacing local unfinished work. An explicit parent overrides the item's parent. Take the item before launch. Return its Turn ID, or null if absent. A launch failure appends the original item with the error and rejects. */
    sendNow(sessionId: string, messageId: string, previousTurnId?: string, signal?: AbortSignal): Promise<string | null>;
    /** Withdraw and return the pending item, or null if no longer pending. */
    take(sessionId: string, messageId: string): Promise<InboxItem | null>;
    /** Delete a pending item and report whether it was removed. */
    delete(sessionId: string, messageId: string): Promise<boolean>;
    /** Replace pending content and order. A successful save emits items.changed. */
    save(sessionId: string, items: readonly InboxItem[], signal?: AbortSignal): Promise<void>;
    /** Observe successful Inbox writes. Release the subscription with the returned function. */
    on<Type extends MessageInboxEvent['type']>(eventName: Type, listener: EventListener<Extract<MessageInboxEvent, {
        readonly type: Type;
    }>>): () => void;
}

/** A provider-qualified model and the reasoning settings to use with it. */
export interface SessionModelConfig {
    /** Provider and model identity used for selection. */
    readonly ref: ModelRef;
    /** Reasoning options validated against the selected model. */
    readonly reasoning: ReasoningOptions;
}

/** idle has no unfinished Turn; running has an active advancement; interrupted awaits an answer; unknown has unfinished work without a live advancement. */
export type SessionStatus = 'idle' | 'running' | 'interrupted' | 'unknown';

/**
 * One logical iteration that accepts an assistant message and all required tool results.
 *
 * The Loop chooses iterations; the Step implementation coordinates model requests, hooks, assistant message
 * acceptance and tool execution. A started Step without an ending fact remains continuable without
 * a separate state enum. Errors and interruptions retain its identity and accepted results; only
 * normal completion or owning-Turn cancellation creates its ending fact. Accepted tool error results
 * may participate in completion.
 */
export interface Step {
    /** Zero-based logical Step index within the Turn; recovery of the same Step retains it. */
    readonly index: number;
}

/** Cancelling a Turn cancels its unfinished Step. Completed Steps retain their results. */
export interface StepCancelledEvent extends EventData {
    readonly type: 'step.cancelled';
    /** ID of the Turn that owns this Step. */
    readonly turnId: string;
    readonly payload: {
        /** The index from the Step start event. */
        readonly index: number;
    };
}

/** A Step accepted all required messages and action results. */
export interface StepCompletedEvent extends EventData {
    readonly type: 'step.completed';
    /** ID of the Turn that owns this Step. */
    readonly turnId: string;
    readonly payload: {
        /** The index from the Step start event. */
        readonly index: number;
    };
}

/** Events for starting and ending a Step. */
export type StepEvent = StepStartedEvent | StepTerminalEvent;

/** Enter before the Step reads context; successful completion must call and await next exactly once. */
export type StepHook = (context: StepHookContext, next: StepHookNext) => Promise<void>;

/** Context available when wrapping a decision and action-processing cycle. */
export interface StepHookContext extends TurnExecutionContext {
    /** The identity of this logical Step. */
    readonly step: Step;
    /** Authorized, enabled tools whose definitions are offered directly to the model. */
    readonly tools: readonly Tool[];
}

/** Advance the remaining Step work; resolution means the Step result has been accepted. */
export type StepHookNext = () => Promise<void>;

/** A Step started. */
export interface StepStartedEvent extends EventData {
    readonly type: 'step.started';
    /** ID of the Turn that owns this Step. */
    readonly turnId: string;
    readonly payload: {
        /** Zero-based Step index in this Turn. */
        readonly index: number;
    };
}

/** The two terminal events for a Step. A failure or interruption can leave it open. */
export type StepTerminalEvent = StepCompletedEvent | StepCancelledEvent;

export interface SystemMessage extends BaseMessage {
    readonly role: 'system';
    readonly content: readonly SystemMessagePart[];
}

export type SystemMessagePart = TextPart;

export interface TextPart extends BasePart {
    readonly type: 'text';
    /** Content block identity within one message; streaming updates reuse it. */
    readonly id?: string;
    readonly text: string;
}

export interface Tool<Input = unknown> {
    readonly spec: ToolSpec;
    /** Defaults to true. Only false exposes the definition directly; deferred calls use call_tools. */
    readonly deferLoading?: boolean;
    /** False skips approval; true or omission follows the feature's approval policy. */
    readonly needsApproval?: boolean;
    /** Availability for discovery and execution; omit for always available subject to Agent.tools. */
    readonly enabledWhen?: (context: ToolContext) => boolean;
    /** Return ordered content and isError for failures; Core converts ordinary exceptions and propagates cancellation. */
    execute(input: Input, context: ToolExecutionContext): ToolResult | Promise<ToolResult>;
}

export interface ToolAddedEvent {
    readonly type: 'tool.added';
    readonly toolName: string;
    readonly current: Tool;
}

/** The Tool call was cancelled. */
export interface ToolCallCancelledEvent extends EventData {
    readonly type: 'tool.call.cancelled';
    /** ID of the Turn that owns the call. */
    readonly turnId: string;
    readonly payload: {
        /** Call ID from the start event. */
        readonly toolCallId: string;
        /** Tool name from the start event. */
        readonly toolName: string;
    };
}

/** The Tool call completed successfully. */
export interface ToolCallCompletedEvent extends EventData {
    readonly type: 'tool.call.completed';
    /** ID of the Turn that owns the call. */
    readonly turnId: string;
    /** Identifies the call. Read its result from the Tool message. */
    readonly payload: {
        readonly toolCallId: string;
        readonly toolName: string;
    };
}

/** Events for starting and ending a Tool call. */
export type ToolCallEvent = ToolCallStartedEvent | ToolCallTerminalEvent;

/** The Tool call failed. */
export interface ToolCallFailedEvent extends EventData {
    readonly type: 'tool.call.failed';
    /** ID of the Turn that owns the call. */
    readonly turnId: string;
    /** Identifies the call and either its diagnostic or a prior cause event in the same Session and Turn. Read its result from the Tool message. */
    readonly payload: {
        readonly toolCallId: string;
        readonly toolName: string;
    } & ({
        readonly error: {
            readonly name: string;
            readonly message: string;
        };
        readonly causeEventId?: never;
    } | {
        readonly causeEventId: string;
        readonly error?: never;
    });
}

/** Propose a result, or call and await next at most once. */
export type ToolCallHook = (context: ToolCallHookContext, next: ToolCallHookNext) => Promise<ToolResult>;

/** The accepted tool call and its execution context. */
export interface ToolCallHookContext extends TurnExecutionContext {
    /** The read-only call from the accepted assistant message. Check any argument fields your hook uses. */
    readonly call: ToolCallPart;
    /** The registered tool, if found. */
    readonly tool?: Tool;
}

/** Continue the same tool call and return a result awaiting business acceptance. */
export type ToolCallHookNext = () => Promise<ToolResult>;

/** One proposed tool call in a message. */
export interface ToolCallPart {
    /** Tool-call content discriminator. */
    readonly type: 'tool_call';
    /** Call identity within the owning Session. */
    readonly toolCallId: string;
    /** The target tool's name. */
    readonly toolName: string;
    /** The proposed JSON argument text, retained unchanged. */
    readonly arguments: string;
}

/** The complete accepted result of one tool call. */
export interface ToolCallResultPart extends ToolResult {
    /** Tool-result content discriminator. */
    readonly type: 'tool_call_result';
    /** The same call identity as the proposal. */
    readonly toolCallId: string;
    /** The same tool name as the proposal. */
    readonly toolName: string;
}

/**
 * Reports only the start of tool execution. Core saves this event just before calling
 * `tool.execute()`, which can still reject the arguments.
 *
 * For the request and its arguments, use `payload.toolCallId` to find the tool call in the
 * same Turn's assistant `message.created` event. `ToolCallEvents.getToolCall(turnEvents, toolCallId)`
 * from `@atra/core` resolves message transforms and nested calls and returns the call and its source event.
 */
export interface ToolCallStartedEvent extends EventData {
    readonly type: 'tool.call.started';
    /** ID of the Turn that owns the call. */
    readonly turnId: string;
    /** Identifies the tool execution that is starting. */
    readonly payload: {
        /** Call ID within the Session. */
        readonly toolCallId: string;
        /** Name of the Tool. */
        readonly toolName: string;
    };
}

/** The terminal event for a Tool call. */
export type ToolCallTerminalEvent = ToolCallCompletedEvent | ToolCallFailedEvent | ToolCallCancelledEvent;

/** Calls that still need a result and whose arguments parse as JSON objects. */
export interface ToolCallsHookContext extends TurnExecutionContext {
    /** Read-only calls. Check any argument fields your hook uses. */
    readonly calls: readonly ToolCallPart[];
}

/** Context for checking whether a tool is enabled for this selection; reads a snapshot of the selected configuration. */
export interface ToolContext {
    /** Configuration snapshot for tool selection. Use workspaceId here to resolve the selected Workspace. */
    readonly sessionData: SessionData;
    /** Agent whose allowed tools are being evaluated. */
    readonly agent: AgentData;
    /** Selected model, including its declared capabilities. */
    readonly model: ModelClient;
}

export type ToolEvent = ToolAddedEvent | ToolUpdatedEvent | ToolRemovedEvent;

/**
 * Access the current Turn, its Tool selection, and its cancellation signal.
 * Each Tool owns its external effects and releases the resources it creates.
 * The Turn reuses accepted results. Retrying a call with no result can repeat its external effects.
 */
export interface ToolExecutionContext extends TurnExecutionContext {
    /** Look up registered tools by name or list their definitions for this invocation. */
    readonly tools: ToolQueryApi;
    /** ID of the accepted tool.call.started event for this invocation. */
    readonly eventId: string;
    /** Model-supplied call ID that pairs the proposal with its result. */
    readonly toolCallId: string;
}

export type ToolExecutionMode = 'sequential' | 'parallel';

export interface ToolExecutionOptions {
    readonly mode?: ToolExecutionMode;
}

/** Execute the tool call saved in the accepted assistant message. The Turn reuses accepted results when it resumes. */
export interface ToolExecutor {
    execute(call: ToolCallPart, proposalEventId: string, context: TurnExecutionContext): Promise<ToolResult>;
}

/**
 * Register application-shared tools, query current definitions and observe registration changes.
 *
 * The latest registration with a name is effective; withdrawal does not restore an overwritten tool.
 * Core provides search_tools and call_tools; those reserved entries cannot be replaced or removed.
 * Registration ownership and individual call signals constrain execution. Turns and tool calls borrow
 * this registry without taking over its lifecycle.
 *
 * @example
 * ```ts
 * // Given an injected toolManager:
 * const release = toolManager.on('tool.added', (event) => console.log(event));
 * try {
 *   const tool = toolManager.get('read');
 *   console.log(tool?.spec.description);
 * } finally {
 *   release();
 * }
 * ```
 */
export interface ToolManagerApi extends ToolQueryApi {
    /** Check whether the Agent definition selects this tool name. Registration and enablement are separate. */
    containsTool(agent: AgentData, toolName: string): boolean;
    /**
     * Register a tool, replacing the current entry with the same name without restoring predecessors.
     * The owner signal and each call's signal jointly constrain execution.
     *
     * @param tool - A complete executable Tool definition.
     * @param signal - Optional registration ownership and cancellation signal.
     */
    register<Input>(tool: Tool<Input>, signal?: AbortSignal): void;
    /** Remove the current entry by name; unknown names are harmless. Do not await active calls or invalidate borrowed references. */
    unregister(name: string): void;
    /** Observe future tool-registration changes on the shared bus; the borrower releases its own subscription. */
    on<Type extends ToolEvent['type']>(eventName: Type, listener: EventListener<Extract<ToolEvent, {
        readonly type: Type;
    }>>): () => void;
}

export interface ToolMessage extends BaseMessage {
    readonly role: 'tool';
    readonly content: readonly ToolMessagePart[];
}

export type ToolMessagePart = ToolCallResultPart;

/** Query registered tools; availability alone does not override Agent permissions or a tool's enablement rules. */
export interface ToolQueryApi {
    /** Read the current tool by name; undefined means it is not registered. */
    get(name: string): Tool | undefined;
    /** Read the current registered tools; selection still checks Agent permissions and enablement. */
    list(): readonly Tool[];
}

export interface ToolRemovedEvent {
    readonly type: 'tool.removed';
    readonly toolName: string;
}

/** Tool execution or Hook reply. Call identity belongs to the accepted proposal. */
export interface ToolResult {
    /** Ordered content. Files contain durable references, never inline binary data. */
    readonly content: readonly (TextPart | FilePart)[];
    /** Whether the result represents failure; omission means success. */
    readonly isError?: boolean;
}

/** The description of a tool, as advertised to a model. */
export interface ToolSpec {
    readonly name: string;
    readonly description: string;
    readonly parameters: JSONSchema;
}

export interface ToolUpdatedEvent {
    readonly type: 'tool.updated';
    readonly toolName: string;
    readonly current: Tool;
}

/** The Turn was cancelled by abort or replacement. Model and Tool work can still be ending. */
export interface TurnCancelledEvent extends EventData {
    readonly type: 'turn.cancelled';
    /** ID of the cancelled Turn. */
    readonly turnId: string;
    readonly payload: Record<string, never>;
}

/** The Turn completed successfully. Read getTurn().response for its last reply. Inbox delivery may follow. */
export interface TurnCompletedEvent extends EventData {
    readonly type: 'turn.completed';
    /** ID of the completed Turn. */
    readonly turnId: string;
    /** Read output messages from the Turn events. */
    readonly payload: Record<string, never>;
}

/** An established Turn stopped advancing due to an error. It can still be resumed or cancelled. */
export interface TurnErrorEvent extends EventData {
    readonly type: 'turn.error';
    readonly turnId: string;
    readonly payload: {
        readonly causeEventId: string;
        readonly error?: never;
    } | {
        readonly error: {
            readonly name: string;
            readonly message: string;
        };
        readonly causeEventId?: never;
    };
}

/** Events for starting, resuming, and ending a Turn. */
export type TurnEvent = TurnStartedEvent | TurnResumedEvent | TurnTerminalEvent | TurnErrorEvent;

/** Capabilities borrowed for one advancement of a Turn. Resuming the same Turn creates a fresh context and signal. */
export interface TurnExecutionContext extends ToolContext {
    /** Read saved state and submit Session commands using the application’s admission rules. */
    readonly sessionManager: SessionManagerApi;
    /** Attach facts to this Turn using sessionData.id and turnId. */
    readonly turnId: TurnId;
    /** Cancels this advancement. Pass it to I/O and release work when it aborts. */
    readonly signal: AbortSignal;
    /** Reasoning settings selected for this advancement. */
    readonly reasoning: ReasoningOptions;
    /** Run accepted tool proposals and recover their saved results. */
    readonly toolExecutor: ToolExecutor;
    /** Look up registered Agents for this execution. */
    readonly agentManager: AgentManagerApi;
    /** Resolve provider models and their capabilities. */
    readonly modelProviderManager: ModelProviderManagerApi;
    /** Look up registered tools and select those available to the Agent. */
    readonly toolManager: ToolManagerApi;
    /** Apply registered execution hooks and model-context projections. */
    readonly hookManager: HookManagerApi;
    /** Apply registered transformations when preparing a message for acceptance. */
    readonly messageTransformerManager: MessageTransformerManager;
    /** Publish facts for this Session and Turn, observe future app messages, or await a match. Observations end when this advancement ends. */
    readonly eventBus: EventBusApi;
    /** Read this Turn's accepted events in append order. */
    getTurnEvents(): Promise<readonly EventData[]>;
    /** Read accepted events from the root through this Turn, in path order and then append order within each Turn. */
    getPathEvents(): Promise<readonly EventData[]>;
    /**
     * Project the selected path with this advancement's model and return immutable messages.
     * Start getPathEvents and getContextMessages together to use the same event selection.
     */
    getContextMessages(): Promise<readonly Message[]>;
    /** Return the request snapshot once the current Turn’s event log accepts it. The Session list refreshes separately. Reuse a request ID only for the same type and payload. Submit answers through SessionManager. */
    interrupt<Request, Answer = unknown>(request: InterruptionRequest<Request>): Promise<Interruption<Request, Answer>>;
}

/** Wrap one advancement; complete work directly or call and await next at most once. */
export type TurnExecutionHook = (context: TurnExecutionContext, next: TurnExecutionHookNext) => Promise<void>;

/** Run the remaining work. Turn completion is still pending when next resolves. */
export type TurnExecutionHookNext = () => Promise<void>;

/** Stable execution identity shared by its start, recovery, and terminal events. */
export type TurnId = string;

/** Read-only information about one Turn. Resume by `UserMessage` ID and answer interruptions by request ID. */
export interface TurnInfo {
    /** Turn identity, preserved across recovery. */
    readonly id: TurnId;
    /** Owning Session ID to pass to SessionManager. */
    readonly sessionId: string;
    /** History predecessor. Null starts an independent branch. */
    readonly previousTurnId: string | null;
    /** Use the current {@link TurnStatus} to decide whether to observe, answer, resume or read the result. */
    readonly status: TurnStatus;
    /** Accepted events of this Turn, in append order. */
    readonly events: readonly EventData[];
    /** Known cause of the current error status. */
    readonly error: {
        readonly name: string;
        readonly message: string;
    } | null;
    /** Requests recorded for this Turn, including their accepted answers. */
    readonly interruptions: readonly Interruption[];
    /** Requests still awaiting an answer. Empty once the Turn is terminal. */
    readonly unresolvedInterruptions: readonly Interruption[];
    /** Last assistant message before normal completion, or null when there is no completed reply. */
    readonly response: AssistantMessage | null;
}

/** A fresh advancement of the same unfinished Turn, including recovery or continuation after an interruption. */
export interface TurnResumedEvent extends EventData {
    readonly type: 'turn.resumed';
    /** ID of the existing Turn. */
    readonly turnId: string;
    /** A resumed Turn keeps its events and progress. */
    readonly payload: Record<string, never>;
}

/** A new Turn has its own event group. It can start without a user message. */
export interface TurnStartedEvent extends EventData {
    readonly type: 'turn.started';
    /** ID of the new Turn. */
    readonly turnId: string;
    /** History used by this Turn. */
    readonly payload: {
        /** ID of the Turn whose history this Turn uses. Null starts with empty history. */
        readonly previousTurnId: string | null;
        /** The original `UserMessage`, available before message transformation. */
        readonly userMessage?: UserMessage & {
            readonly id: string;
        };
    };
}

/**
 * Current state of one Turn, derived from its accepted events and local execution.
 *
 * A Turn becomes `running` when its local execution is active and its `turn.started` or
 * `turn.resumed` event has been accepted. Waiting for a model retry is part of `running`.
 *
 * - `running` → `interrupted` when an interruption request is accepted. The Turn stays
 *   interrupted while answers are pending, while the previous execution exits, and during
 *   automatic resume. Once all requests are answered and the previous execution has exited,
 *   successful automatic resume returns the same Turn to `running`.
 * - `running` → `error` when execution stops and a `turn.error` is accepted.
 *   If automatic resume fails and records `turn.error`, the Turn moves from `interrupted`
 *   to `error` and keeps the accepted answers.
 * - `idle` or `error` → `running` when an explicit `resume` starts a new execution and
 *   `turn.resumed` is accepted. The Turn keeps its ID and the previous error stays in its history.
 * - `running` → `completed` when `turn.completed` is accepted. Any unfinished Turn can
 *   become `cancelled` when `turn.cancelled` is accepted. Both states are final, and the first
 *   accepted terminal event determines the state.
 *
 * On reload without a local execution, an unfinished Turn is `interrupted` if any request
 * still needs an answer, `error` if there is an accepted `turn.error` since its latest start
 * or resume, and `idle` otherwise. An idle Turn waits for an explicit `resume`.
 */
export type TurnStatus = 'idle' | 'running' | 'interrupted' | 'error' | 'completed' | 'cancelled';

/** The two terminal events for a Turn. A failure or interruption can leave a Turn open. */
export type TurnTerminalEvent = TurnCompletedEvent | TurnCancelledEvent;

/**
 * Patch mutable fields of a Session record. Omit a field to keep its saved value. Pass `undefined`
 * to clear an optional saved field such as `title`. Identity, creation time and parent are fixed.
 * Extension fields are interpreted by their owning features. The SessionManager owns `status`.
 */
export interface UpdateSessionRequest {
    /** Extension fields stay at the top level and are preserved by updates and forks. */
    readonly [key: string]: unknown;
    /** Display title; an empty or omitted title can use a UI fallback. */
    readonly title?: string;
    /** Registered Agent ID or inline Agent definition. */
    readonly agent?: SessionAgent;
    /** Replace the model and reasoning together. */
    readonly model?: SessionModelConfig;
}

/**
 * Token accounting for one actual model request. Missing counts are unknown, not zero.
 * Input/output totals include their respective details; never add the details again.
 * Adapters normalize provider counts, while consumers own Turn and Session aggregation.
 */
export interface Usage {
    /** Total input, including uncached input, cache reads and cache writes. */
    inputTokens?: number;
    /** Optional, disjoint subdivisions of total input; providers may report only some. */
    inputTokenDetails?: {
        /** Input tokens processed without a cache hit or write. */
        noCacheTokens?: number;
        /** Input tokens supplied from cache. */
        cacheReadTokens?: number;
        /** Input tokens written to cache. */
        cacheWriteTokens?: number;
    };
    /** Total output, including reasoning. */
    outputTokens?: number;
    /** Optional subdivisions of total output. */
    outputTokenDetails?: {
        /** Output tokens attributed to generated text. */
        textTokens?: number;
        /** Output tokens attributed to reasoning. */
        reasoningTokens?: number;
    };
    /** Normalized total for this call, when available. */
    totalTokens?: number;
    /** Original provider usage only; retain unknown fields without interpreting them. */
    raw?: Readonly<Record<string, unknown>>;
}

/** A message with the `user` role in a Session. */
export interface UserMessage extends BaseMessage {
    /** ID of the earlier `UserMessage` that this message copies or edits. */
    readonly originMessageId?: string;
    readonly role: 'user';
    /** Ordered content parts of the user message. */
    readonly content: readonly UserMessagePart[];
}

export type UserMessagePart = TextPart | FilePart | FileDataPart;

/** A text fetch using the current model's native web tool. */
export interface WebFetchInput {
    /** Absolute URL of the page to retrieve. */
    readonly url: string;
    /** Session that owns this web operation. */
    readonly sessionId: string;
    /** Cancels the web operation. */
    readonly signal: AbortSignal;
}

/** Text retrieved from the requested page. */
export interface WebFetchResponse {
    /** Page title when reported by the provider. */
    readonly title?: string;
    /** Page text returned by the provider. */
    readonly content: string;
}

/** A search using the current model's native web tool. */
export interface WebSearchInput {
    /** Search text to submit. */
    readonly query: string;
    /** Session that owns this web operation. */
    readonly sessionId: string;
    /** Cancels the web operation. */
    readonly signal: AbortSignal;
}

/** Successful search output. An empty results array means the search found no matches. */
export interface WebSearchResponse {
    /** Sources in provider order. */
    readonly results: readonly WebSearchResult[];
}

/** One source returned by a web search. */
export interface WebSearchResult {
    /** An absolute HTTP(S) URL for the source. */
    readonly url: string;
    /** Page title when reported by the provider. */
    readonly title?: string;
    /** Short text about this source, when supplied by the provider. */
    readonly content?: string;
}

// ==================== @obsidian-components/summer（Summer 容器） ====================
export interface ApplicationContext extends EventBus {
    readonly status: ContextStatus;
    readonly services: ReadonlyMap<ServiceName, ServiceWrapper>;
    load(): Promise<void>;
    unload(): Promise<void>;
    registerService<Name extends ServiceName, const Inject extends readonly ServiceName[] = [
    ]>(service: ServiceDefinition<Name, Inject>): Promise<void>;
    unregisterService(name: ServiceName): Promise<void>;
    getService<Name extends ServiceName>(name: Name): Services[Name] | undefined;
}

export interface ContextEvent {
    readonly status: Exclude<ContextStatus, 'initialization'>;
}

export type ContextStatus = 'initialization' | 'loading' | 'loaded' | 'unloading' | 'unloaded';

/** The resolved dependencies a service receives, by name. */
export type Dependencies<Inject extends readonly ServiceName[]> = {
    readonly [Dependency in Inject[number]]: Services[Dependency];
};

export interface EventBus {
    on<Name extends EventName>(name: Name, listener: (event: EventsMap[Name]) => void): () => void;
    publish<Name extends EventName>(name: Name, event: EventsMap[Name]): void;
}

export type EventName = keyof EventsMap & string;

// Event owners add entries through module augmentation.
export interface EventsMap {
}

interface EventsMap {
    'service.resolving': ServiceEvent;
    'service.resolved': ServiceEvent;
    'service.resolve-failed': ServiceFailedEvent;
    'service.disposing': ServiceEvent;
    'service.disposed': ServiceDisposedEvent;
}

interface EventsMap {
    'context.loading': ContextEvent & {
        readonly status: 'loading';
    };
    'context.loaded': ContextEvent & {
        readonly status: 'loaded';
    };
    'context.unloading': ContextEvent & {
        readonly status: 'unloading';
    };
    'context.unloaded': ContextEvent & {
        readonly status: 'unloaded';
    };
}

/**
 * What an author registers: a class. The container constructs it with the resolved dependencies, then runs its
 * onResolving and onResolved before exposing it; onDisposing and onDisposed finish before discarding it.
 */
export interface ServiceDefinition<Name extends ServiceName, Inject extends readonly ServiceName[]> {
    /** The name the service is registered under. */
    readonly provide: Name;
    /**
     * Describes the service's role, capabilities, and when to use it. Multiple lines are supported.
     * Prefer English and clear, direct sentences, following ASD-STE100 loosely.
     * Include usage conditions or boundaries when they help consumers select the right capability.
     */
    readonly description?: string;
    /** Public API documentation. The provider prepares it before registration. */
    readonly doc?: string;
    /** ID of the published API document. */
    readonly docId?: string;
    /** The services this one needs, each resolved before this one is constructed. */
    readonly inject?: Inject;
    new (dependencies: Dependencies<Inject>): Services[Name] & ServiceHook;
}

/** `error` is present when `onDisposing` failed. The service is `unresolved` either way. */
export interface ServiceDisposedEvent extends ServiceEvent {
    readonly error?: unknown;
}

export interface ServiceEvent {
    readonly name: ServiceName;
}

export interface ServiceFailedEvent extends ServiceEvent {
    readonly error: unknown;
}

/**
 * All hooks are awaited before committing the transition's final state and publishing its completion event.
 * Use the supplied Context for lifecycle commands so their waits retain this operation's source.
 */
export interface ServiceHook {
    /**
     * Runs after construction with injected dependencies. The instance is not available to consumers yet.
     */
    onResolving?(context: ApplicationContext): void | Promise<void>;
    /**
     * Finishes resolution after onResolving. Only success of both hooks makes the instance available.
     */
    onResolved?(context: ApplicationContext): void | Promise<void>;
    /** Releases resources while dependencies are still available, including after a partial resolution failure. */
    onDisposing?(context: ApplicationContext): void | Promise<void>;
    /** Finishes disposal before the instance is discarded. Runs even when onDisposing fails. */
    onDisposed?(context: ApplicationContext): void | Promise<void>;
}

export type ServiceName = keyof Services & string;

export type ServiceStatus = 'unresolved' | 'resolving' | 'resolved' | 'resolve_failed' | 'disposing';

/**
 * One registered service: its declared dependencies, its lifecycle and the instance it created.
 * The context is its only writer. Everyone else reads its metadata, `status` and `error`.
 */
export declare class ServiceWrapper {
    readonly name: ServiceName;
    /** The capability description captured when this service was registered. */
    readonly description: string | undefined;
    /** The public API documentation captured when this service was registered. */
    readonly doc: string | undefined;
    readonly docId: string | undefined;
    readonly dependencies: readonly ServiceName[];
    get status(): ServiceStatus;
    /** The failure of the last attempt. It is only set in `resolve_failed`. */
    get error(): unknown;
}

// Service packages add entries through module augmentation.
export interface Services {
}

interface Services extends AiServices {
    /**
     * Features declare their known names to retain accurate dependency types. Other names are
     * accepted without imposing a naming format; their type remains unknown until declared.
     */
    [name: string]: unknown;
}

interface Services {
    readonly 'plugin.ask-user-tool': AskUserPlugin;
}

interface Services {
    readonly 'plugin.session-compaction': SessionCompactionPlugin;
}

interface Services {
    readonly contextUsageService: ContextUsageService;
}

interface Services {
    readonly composerViewService: ComposerViewService;
}

interface Services {
    readonly composerEditorViewService: ComposerEditorViewService;
}

interface Services {
    readonly conversationViewService: ConversationViewService;
}

interface Services {
    readonly jobManager: JobManager;
}

interface Services {
    readonly sessionListView: SessionListViewService;
}

interface Services {
    readonly 'plugin.todo-tool': TodoPlugin;
}

interface Services {
    readonly 'plugin.tool-approval-view': ToolApprovalPlugin;
}

interface Services {
    /** Register permission rules, list pending tool approvals and submit decisions. */
    readonly sessionToolApprovalService: SessionToolApprovalService;
}

interface Services {
    readonly webSearchProviderManager: WebSearchProviderManager;
}

// ==================== @obsidian-components/ai-ui（对话视图 UI） ====================
/** A title and optional body inside the transcript's standard disclosure. */
export interface CollapsibleNodeViewDefinition<Context = unknown> {
    /** Match this node type before calling matches. */
    readonly type: string;
    /**
     * Lucide icon name as copied from lucide.dev, e.g. `square-chevrons-down`.
     * Unknown names use the default tool or document icon.
     */
    readonly icon?: string;
    /** Plain text or an inline view. Links and buttons in the title act independently of disclosure. */
    readonly title: string | NodeViewDefinition<Context>['view'];
    /** Replaces the default tool details. The transcript renders child nodes after this body. */
    readonly content?: NodeViewDefinition<Context>['view'];
    /** Narrow the match within this type. Omit to accept every node of this type. */
    matches?(node: TranscriptNode): boolean;
}

export interface CompactionPayload {
    readonly turnId?: string;
    readonly compactionId?: string;
    readonly stepIndex?: number;
    readonly status: 'running' | 'completed' | 'error' | 'interrupted';
    readonly summary?: string;
    readonly tokensBefore?: number;
    readonly tokensAfter?: number;
    readonly error?: string;
    readonly canResume?: boolean;
}

/** Native user content projected for display without runtime or host dependencies. */
export type MessagePart = {
    readonly type: 'text';
    readonly text: string;
    readonly label?: string;
    readonly source?: string;
    readonly context?: MessagePartContext;
} | {
    readonly type: 'file';
    readonly url: string;
    readonly metadata?: Readonly<Record<string, unknown>>;
    readonly mediaType: string;
    readonly fileName?: string;
    readonly label?: string;
    readonly source?: string;
    readonly context?: MessagePartContext;
};

export type MessagePartContext = {
    readonly type: 'attachment' | 'file' | 'folder' | 'selection';
    readonly range?: {
        readonly fromLine: number;
        readonly toLine: number;
    };
};

export type MessagePayload = MessageNode['payload'] & {
    /** UI fragment with its visible parts and the intact source node. */
    readonly reading?: {
        readonly parts: readonly MessagePart[];
        readonly source: TranscriptNode;
    };
    /** Presentation state derived from the model request's termination reason, separate from reply content. */
    readonly outputLimitReached?: boolean;
    readonly intermediate?: true;
    readonly model?: string;
    readonly timestamp?: number;
    readonly branches?: NodeBranches;
};

/** An operation available to matching nodes; its View owns the action layout. */
export interface NodeActionDefinition<Context = unknown> {
    readonly id: string;
    readonly order?: number;
    readonly view: ViewRendererConstructor<NodeActionProps<Context>>;
    matches(node: NodeActionProps<Context>['node'], context: NodeActionProps<Context>['context']): boolean;
}

export interface NodeActionProps<Context = unknown> extends NodeViewProps<Context> {
    /** Whether this scene permits mutation. Read-only actions may still inspect or copy. */
    readonly readOnly: boolean;
    /** Report operation failure to the containing node's feedback region; undefined clears it. */
    readonly onError: (error: unknown) => void;
}

/** Borrowed context supplied while rendering one transcript node. */
export type NodeViewContext<Context = unknown> = Context & {
    /** The node views available to render descendants. */
    readonly nodeViews: readonly NodeViewDefinition<Context>[];
    /** Operations available to concrete node regions; descendants borrow these operations. */
    readonly nodeActions?: readonly NodeActionDefinition<Context>[];
};

/** A matching node renderer; the consuming scene owns each mounted instance. */
export interface NodeViewDefinition<Context = unknown> {
    readonly type: string;
    readonly view: ViewRendererConstructor<NodeViewProps<Context>> | View<NodeViewProps<Context>>;
    matches?(node: TranscriptNode): boolean;
}

/** Controlled inputs for a transcript node view. */
export interface NodeViewProps<Context = unknown> {
    readonly node: TranscriptNode;
    readonly context: NodeViewContext<Context>;
}

export interface ReasoningMessagePayload {
    readonly text: string;
    readonly streaming: boolean;
    readonly durationMs?: number;
}

/** The original system message and its recorded transforms. */
export interface SystemPromptPayload {
    readonly eventId: string;
    readonly message: Message & {
        readonly id: string;
    };
    readonly transforms: readonly MessageTransform[];
}

export interface ToolCallPayload {
    /** The accepted tool-message revision supplying output, when present. */
    readonly resultEventId?: string;
    /** Source scope disambiguates reused call IDs across Turns. */
    readonly turnId?: string;
    readonly toolCallId: string;
    readonly toolName: string;
    readonly arguments?: string;
    /** Identity and time of the saved start, available before the tool result. */
    readonly started?: {
        readonly id: string;
        readonly timestamp: number;
    };
    readonly output?: ToolCallResultPart['content'];
    readonly durationMs?: number;
    readonly status: 'waiting' | 'running' | 'completed' | 'cancelled' | 'error';
}

/** A terminal Turn's recovery notice, owned by that Turn in the transcript tree. */
export interface TurnNoticePayload {
    readonly turnId: string;
    readonly status: 'error' | 'cancelled';
    readonly error?: string;
}

export interface TurnPayload {
    readonly turnId: string;
    readonly status: TurnStatus;
    readonly error?: NonNullable<TurnInfo['error']>;
    readonly startedAt?: number;
    readonly durationMs?: number;
    readonly branches?: NodeBranches;
}

// ==================== @obsidian-components/ai-internal-plugins（内置功能插件） ====================
/** Saved askUser requests and accepted answers. */
export type AskUserEvent = InterruptionEvent<QuestionRequestData, QuestionAnswerData>;

/** Observe ask_user questions and answers across Sessions. */
export interface AskUserPlugin {
    /**
     * Receive future matching events without replay. Read business data from event.payload.payload.
     * Match answers by sessionId and event.payload.requestId. Unsubscribe with the returned function.
     * Plugin unload also ends delivery.
     */
    on<Type extends AskUserEvent['type']>(eventName: Type, listener: EventListener<Extract<AskUserEvent, {
        readonly type: Type;
    }>>): () => void;
}

/**
 * Configure the desktop Bash tool. Save this JSON using pluginManager with the
 * manifest ID `bash-tool`, then reload the enabled plugin to apply it.
 * Read and preserve existing settings before replacing the JSON.
 *
 * @example
 * ```js
 * const plugins = context.getService('pluginManager');
 * const name = 'bash-tool';
 * const current = await plugins.readData(name);
 * await plugins.writeData(name, { ...current, shellPath: '' });
 * await plugins.disable(name);
 * await plugins.enable(name);
 * ```
 * @see {@link @obsidian-components/ai-api!PluginManager}
 */
export interface BashToolSettingsData {
    /** Timeout when the call omits one. Defaults to 120 seconds. Use an integer from 1 to maxTimeoutSeconds. */
    readonly defaultTimeoutSeconds?: number;
    /** Largest timeout a call can request. Defaults to 600 seconds. Use an integer from 1 to 3600. */
    readonly maxTimeoutSeconds?: number;
    /** Shell executable. Omit or leave blank to use the platform default. */
    readonly shellPath?: string;
}

/**
 * The Context up to and including throughMessageId is represented by summary. The input of this
 * event's Turn is the request, not history: it is never summarized and stays after the summary.
 */
export interface CompactionCompletedEvent extends EventData {
    readonly type: 'session.compaction.completed';
    readonly turnId: string;
    readonly payload: {
        readonly compactionId: string;
        readonly throughMessageId: string;
        readonly summary: string;
        readonly inputTokens: number;
    };
}

/** Saved manual and automatic summary attempts in Session history. */
export type CompactionEvent = CompactionStartedEvent | CompactionCompletedEvent | CompactionFailedEvent;

/** This summary attempt failed. The Turn may still continue. */
export interface CompactionFailedEvent extends EventData {
    readonly type: 'session.compaction.failed';
    readonly turnId: string;
    readonly payload: {
        readonly compactionId: string;
        readonly message: string;
    };
}

/** A summary attempt started. Match its result by compactionId in this Turn. */
export interface CompactionStartedEvent extends EventData {
    readonly type: 'session.compaction.started';
    readonly turnId: string;
    readonly payload: {
        readonly compactionId: string;
        readonly inputTokens: number;
        /** Owning Step for automatic compaction; manual Turn commands omit it. */
        readonly stepIndex?: number;
    };
}

export interface ComposerEditorCodemirrorExtensionChangedEvent {
    readonly type: 'composer-editor.codemirror-extension.changed';
}

/** The editing area's content after editing, synchronization or clearing. */
export interface ComposerEditorContentChangedEvent {
    readonly type: 'composer-editor.content.changed';
    readonly content: readonly UserMessagePart[];
}

export interface ComposerEditorFooterItemChangedEvent {
    readonly type: 'composer-editor.footer-item.changed';
}

export interface ComposerEditorHeaderItemChangedEvent {
    readonly type: 'composer-editor.header-item.changed';
}

/**
 * The editable content of one editing area. Extensions and controls borrow the instance
 * while the area exists and release only their own installations.
 */
export interface ComposerEditorInstance {
    readonly app: AiApp;
    /** The connected native view, or undefined while none is connected. */
    readonly editorView: EditorView | undefined;
    /** Read the editing area's current Session. Undefined before binding or after disposal. */
    getSession(): SessionData | undefined;
    /** Read the workspace selected by the draft or Session. An omitted selection uses the default. */
    getWorkspaceId(): string | undefined;
    getContent(): readonly UserMessagePart[];
    /** Replace the content while the editing area exists. */
    setContent(content: readonly UserMessagePart[]): void;
    /**
     * Observe content changes, including the clearing after a successful send.
     * @returns The function that ends this observation.
     */
    on(eventName: ComposerEditorContentChangedEvent['type'], listener: EventListener<ComposerEditorContentChangedEvent>): () => void;
}

/** The input of an editor contribution mounted for the lifetime of its Composer editor instance. */
export interface ComposerEditorItemViewProps extends ConversationSessionDataProps {
    readonly aiApp: AiApp;
    readonly session?: SessionState;
    /** The editor is waiting for its submitted input to be accepted. */
    readonly submitting?: boolean;
    /** Borrowed from the editing area. Its native view may connect and disconnect during this mount. */
    readonly editor: ComposerEditorInstance;
}

export type ComposerEditorViewEvent = ComposerEditorHeaderItemChangedEvent | ComposerEditorFooterItemChangedEvent | ComposerEditorCodemirrorExtensionChangedEvent;

/**
 * The input of a Composer editor that owns its own instance.
 * Keep callbacks stable while the editor is mounted.
 */
export interface ComposerEditorViewProps extends ConversationSessionDataProps {
    readonly aiApp: AiApp;
    readonly session?: SessionState;
    readonly onSubmit?: (content: UserMessagePart[]) => void | Promise<void>;
    readonly disabled?: boolean;
    readonly placeholder?: string;
    /** Initial draft when no content is supplied. Read when the editor is created. */
    readonly defaultContent?: readonly UserMessagePart[];
    /** A new value replaces the current draft. */
    readonly content?: readonly UserMessagePart[];
    /** Called for changes made in the editor, including writes by controls and plugins. */
    readonly onContentChange?: (content: readonly UserMessagePart[]) => void;
    /** Called after the instance first connects to its native editor. */
    readonly onEditorReady?: (editor: ComposerEditorInstance) => void;
    /** Called before a ready instance is permanently disposed. */
    readonly onEditorDestroy?: (editor: ComposerEditorInstance) => void;
}

/**
 * Ordered editor controls and CodeMirror extensions shared by the application's Composer editors.
 * @see {@link ComposerEditorViewProps} for the input of the editing area.
 * IDs are scoped to their collection. Use the matching unregister method in the contributing plugin's onDisposing.
 */
export interface ComposerEditorViewService {
    /** Mount in a connected DOM container, or update its existing editor. Removing the container releases the mount. */
    renderEditor(container: HTMLElement, editorProps: ComposerEditorViewProps): void;
    registerHeaderItem(item: View<ComposerEditorItemViewProps>): void;
    unregisterHeaderItem(id: string): void;
    listHeaderItems(): readonly View<ComposerEditorItemViewProps>[];
    registerFooterItem(item: View<ComposerEditorItemViewProps>): void;
    unregisterFooterItem(id: string): void;
    listFooterItems(): readonly View<ComposerEditorItemViewProps>[];
    /** Install into existing and future Composer editors. */
    registerCodemirrorExtension(id: string, extension: EditorExtension): void;
    unregisterCodemirrorExtension(id: string): void;
    listCodemirrorExtensions(): readonly EditorExtension[];
    /** Reload the changed collection. Release the subscription when done. */
    on<Type extends ComposerEditorViewEvent['type']>(eventName: Type, listener: EventListener<Extract<ComposerEditorViewEvent, {
        readonly type: Type;
    }>>): () => void;
}

export interface ComposerFooterItemChangedEvent {
    readonly type: 'composer.footer-item.changed';
}

export interface ComposerHeaderItemChangedEvent {
    readonly type: 'composer.header-item.changed';
}

export type ComposerViewEvent = ComposerHeaderItemChangedEvent | ComposerFooterItemChangedEvent;

/** The input of a contribution to the Conversation's Composer. */
export interface ComposerViewProps extends ConversationSessionDataProps {
    readonly aiApp: AiApp;
    /** The opened Session, available once the Conversation is bound. */
    readonly session?: SessionState;
    /** The editor of this Composer's sending area, available after its first connection. */
    readonly editor?: ComposerEditorInstance;
    /** Submit content using this Composer's send or edit action. */
    readonly onSubmit: (content: UserMessagePart[]) => Promise<void>;
    readonly defaultContent?: UserMessagePart[];
}

/**
 * Register items in the Composer header or footer. IDs are scoped to their collection.
 *
 * @example
 * ```js
 * const button = { id: 'my-plugin.footer-button', renderer: FooterButton };
 * composerViewService.registerFooterItem(button);
 * // In onDisposing:
 * composerViewService.unregisterFooterItem(button.id);
 * ```
 */
export interface ComposerViewService {
    registerHeaderItem(item: View<ComposerViewProps>): void;
    unregisterHeaderItem(id: string): void;
    /** Read the ordered header items. The snapshot is stable until the collection changes. */
    listHeaderItems(): readonly View<ComposerViewProps>[];
    registerFooterItem(item: View<ComposerViewProps>): void;
    unregisterFooterItem(id: string): void;
    /** Read the ordered footer items. The snapshot is stable until the collection changes. */
    listFooterItems(): readonly View<ComposerViewProps>[];
    /** Reload the changed collection. Release the subscription when done. */
    on<Type extends ComposerViewEvent['type']>(eventName: Type, listener: EventListener<Extract<ComposerViewEvent, {
        readonly type: Type;
    }>>): () => void;
}

/** Estimate model request inputs and read reported usage for a Session. */
export interface ContextUsageService {
    /** Estimate the input of a single request, including system messages and tool definitions. */
    estimateTokens(request: ModelRequest, context: UsageContext): number | undefined;
    /** Read the latest provider usage for this model from a completed main request on the current execution branch. */
    getLatestUsage(sessionId: string, context: UsageContext): Promise<Usage | undefined>;
}

/** Session fields read and updated through a Conversation. */
export interface ConversationSessionData {
    readonly [key: string]: unknown;
    title?: SessionData['title'];
    agent?: SessionData['agent'];
    model?: SessionData['model'];
    /** Select the working directory before first submission. Fixed once a Session is bound. */
    workspaceId?: SessionData['workspaceId'];
}

export interface ConversationSessionDataProps {
    /** The current draft or the bound Session's data. */
    readonly sessionData: Readonly<ConversationSessionData>;
    /** Update the draft or save changes allowed by the bound Session. */
    readonly setSessionData: (update: (previous: Readonly<ConversationSessionData>) => ConversationSessionData) => Promise<void>;
}

/** Input for a registered Conversation block. */
export interface ConversationViewProps extends ConversationSessionDataProps {
    readonly aiApp: AiApp;
    /** The opened Session. A new Conversation has no Session until its first submission creates one. */
    readonly session?: SessionState;
    /** Initial editor content, for example the prompt that repairs unreadable history. */
    readonly defaultContent?: UserMessagePart[];
    /** Report the Session created for this Conversation. */
    readonly onSessionIdChange: (sessionId: string) => void;
}

/** Navigate between Sessions and contribute ordered blocks to the Conversation panel. */
export interface ConversationViewService {
    readonly transcript: TranscriptView;
    /** Order relative to the built-in Transcript (0) and Composer (1000). */
    registerBlock(block: View<ConversationViewProps>): void;
    /** Withdraw the block registered with this ID. Call from the contributing plugin's onDisposing. */
    unregisterBlock(id: string): void;
    /** Mount a new draft in an empty container. Await the returned release before reusing the container. */
    open(options: {
        readonly container: HTMLElement;
        readonly defaultContent?: readonly UserMessagePart[];
    }): () => Promise<void>;
    /** Open a fresh workspace panel without creating a Session. Resolves when navigation completes. */
    open(): Promise<void>;
    /**
     * Open a Session's Conversation in a new tab by default.
     * Pass `reuseExisting: true` to activate a matching tab in the main workspace when available.
     * The Conversation may still be loading when this resolves.
     * @throws If the service is closing or the platform cannot open the Session.
     */
    openSession(sessionId: string, options?: {
        readonly reuseExisting: boolean;
    }): Promise<void>;
}

/**
 * Choose whether new message drafts follow the active Obsidian note or selection.
 * Save this JSON using pluginManager with the manifest ID `editor-context`,
 * then reload the enabled plugin. A draft's explicit /Context choice takes precedence.
 *
 * @example
 * ```js
 * const plugins = context.getService('pluginManager');
 * const name = 'editor-context';
 * const current = await plugins.readData(name);
 * await plugins.writeData(name, { ...current, defaultEnabled: false });
 * await plugins.disable(name);
 * await plugins.enable(name);
 * ```
 * @see {@link @obsidian-components/ai-api!PluginManager}
 */
export interface EditorContextSettings {
    /** Defaults to true. Use false to start new drafts without the active note or selection. */
    readonly defaultEnabled?: boolean;
}

/** Build a CodeMirror extension for the current editing area. */
export type EditorExtension = (editor: ComposerEditorInstance) => Extension;

/** A saved instruction delivered to a Session at each scheduled occurrence. */
export interface Job {
    /** Stable caller-supplied identity. */
    readonly id: string;
    /** Display title and initial Session title. */
    readonly title: string;
    /** Agent to use when creating a Session for this Job. Omit to use the application default at creation time. */
    readonly agentId?: string;
    /** Workspace passed to Session creation. An existing Session supplies its own workspace.
     * New unbound Sessions use the Session default when this field is omitted. */
    readonly workspaceId?: string;
    /**
     * Fixed Session ID for all runs. New bindings can create a Session at this ID.
     * A saved binding with a workspace can recreate the Session if it is missing.
     * Omit to create a separate Session per run.
     */
    readonly sessionId?: string;
    /** User message for each execution. Scheduled executions append their planned time. */
    readonly instruction: string;
    /** iCalendar text with a local DTSTART and IANA TZID. Omit the RRULE line to run once. */
    readonly schedule: string;
}

/** A new Job was saved. */
export interface JobAddedEvent {
    readonly type: 'job.added';
    readonly jobId: string;
}

/** Future Jobs notifications. Read the current records from jobManager. Session history stores the underlying Turn facts. */
export type JobEvent = JobAddedEvent | JobUpdatedEvent | JobRemovedEvent | JobsResetEvent | JobExecutionEvent;

/** One scheduled occurrence or manual execution, identified independently of its Session. */
export interface JobExecution {
    /** Unique execution identity. */
    readonly id: string;
    /** Identity of the originating Job. */
    readonly jobId: string;
    /** Planned time in Unix milliseconds. Omitted for manual executions. */
    readonly scheduledAt?: number;
    /** Admission time in Unix milliseconds. */
    readonly createdAt: number;
    /** Session available to open for this execution, when known. */
    readonly sessionId?: string;
    /** Pending includes queued input. Paused includes interruptions and recoverable errors. */
    readonly status: JobExecutionStatus;
    /** Error that prevented the execution from starting, when available. */
    readonly error?: string;
}

/** The execution’s Turn was cancelled. */
export interface JobExecutionCancelledEvent {
    readonly type: 'job.execution.cancelled';
    readonly jobId: string;
    readonly executionId: string;
}

/** The execution’s Turn completed successfully. */
export interface JobExecutionCompletedEvent {
    readonly type: 'job.execution.completed';
    readonly jobId: string;
    readonly executionId: string;
}

/** An execution record was saved. Delivery can still be pending. */
export interface JobExecutionCreatedEvent {
    readonly type: 'job.execution.created';
    readonly jobId: string;
    readonly executionId: string;
}

/** Use executionId with getJobExecution to read the current execution status. */
export type JobExecutionEvent = JobExecutionCreatedEvent | JobExecutionStartedEvent | JobExecutionPausedEvent | JobExecutionResumedEvent | JobExecutionCompletedEvent | JobExecutionFailedEvent | JobExecutionCancelledEvent | JobExecutionUnavailableEvent;

/** Submission failed. Read the execution for error details. */
export interface JobExecutionFailedEvent {
    readonly type: 'job.execution.failed';
    readonly jobId: string;
    readonly executionId: string;
}

/** An interruption or recoverable Turn error paused execution. */
export interface JobExecutionPausedEvent {
    readonly type: 'job.execution.paused';
    readonly jobId: string;
    readonly executionId: string;
}

/** The same Turn resumed. */
export interface JobExecutionResumedEvent {
    readonly type: 'job.execution.resumed';
    readonly jobId: string;
    readonly executionId: string;
}

/** The Session accepted the user message for this execution. */
export interface JobExecutionStartedEvent {
    readonly type: 'job.execution.started';
    readonly jobId: string;
    readonly executionId: string;
}

export type JobExecutionStatus = 'pending' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled' | 'unavailable';

/** The associated Session was removed. */
export interface JobExecutionUnavailableEvent {
    readonly type: 'job.execution.unavailable';
    readonly jobId: string;
    readonly executionId: string;
}

/**
 * Manage scheduled Jobs and query their executions.
 *
 * @example
 * ```ts
 * await jobManager.saveJob({
 *   id: 'weekly-report',
 *   title: 'Weekly report',
 *   instruction: 'Summarize this week’s work and write a report.',
 *   schedule: 'DTSTART;TZID=Asia/Shanghai:20261113T180000\nRRULE:FREQ=WEEKLY;BYDAY=FR',
 * });
 * ```
 */
export interface JobManager {
    /** Read all saved Jobs. */
    listJobs(): Promise<readonly Job[]>;
    /**
     * Add or replace a Job by ID. A new rule applies from the time it is saved.
     * With a sessionId, ensure that Session exists before saving. To bind a new Session, supply a fresh UUID.
     * A saved binding remembers the returned Session's workspace for recreation.
     * Reuse the same ID when retrying a failed save.
     */
    saveJob(job: Job): Promise<void>;
    /** Remove future occurrences. Already admitted executions and their Sessions are retained. */
    deleteJob(jobId: string): Promise<void>;
    /** Restore empty defaults even if saved data is unreadable. Removes Jobs and execution records. */
    resetJobs(): Promise<void>;
    /**
     * Submit a manual execution to its Session. Return the execution ID after handoff.
     * If the Session is busy, the execution can remain pending while the active Turn continues.
     * Use getJobExecution(id) to check its status.
     * Rejects if handoff fails.
     */
    executeJob(jobId: string): Promise<string>;
    /** Read executions newest first. Omit jobId to include all currently saved Jobs. */
    listJobExecutions(jobId?: string): Promise<readonly JobExecution[]>;
    /** Read a single execution by its ID. */
    getJobExecution(executionId: string): Promise<JobExecution | undefined>;
    /** Observe future Job or execution events. Returns an idempotent release. */
    on<Type extends JobEvent['type']>(eventName: Type, listener: EventListener<Extract<JobEvent, {
        readonly type: Type;
    }>>): () => void;
}

/** A Job was removed. Already admitted executions can continue. */
export interface JobRemovedEvent {
    readonly type: 'job.removed';
    readonly jobId: string;
}

/** An existing Job was saved. */
export interface JobUpdatedEvent {
    readonly type: 'job.updated';
    readonly jobId: string;
}

/** The Jobs store was reset. Reload the collection. */
export interface JobsResetEvent {
    readonly type: 'jobs.reset';
}

/**
 * Select existing model connections that should use Obsidian networking on mobile.
 * Use modelProviderManager to look up connection names and manage URLs or credentials.
 * Save this JSON using pluginManager with the manifest ID `mobile-connection`,
 * then reload the enabled plugin. Saving the selection on desktop does not change desktop networking.
 *
 * @example
 * ```js
 * const plugins = context.getService('pluginManager');
 * const name = 'mobile-connection';
 * const current = await plugins.readData(name);
 * await plugins.writeData(name, { ...current, providers: [] });
 * await plugins.disable(name);
 * await plugins.enable(name);
 * ```
 * @see {@link @obsidian-components/ai-api!PluginManager}
 */
export interface MobileConnectionSettings {
    /** Unique, nonempty connection names. Omit or use an empty array to clear the selection. */
    readonly providers?: readonly string[];
}

export interface NodeActionAddedEvent {
    readonly type: 'transcript-node.action.added';
    readonly actionId: string;
    readonly current: NodeActionDefinition;
}

export type NodeActionEvent = NodeActionAddedEvent | NodeActionUpdatedEvent | NodeActionRemovedEvent;

export interface NodeActionRemovedEvent {
    readonly type: 'transcript-node.action.removed';
    readonly actionId: string;
}

export interface NodeActionUpdatedEvent {
    readonly type: 'transcript-node.action.updated';
    readonly actionId: string;
    readonly current: NodeActionDefinition;
}

/** Distinct answers for one question. Single-choice questions accept exactly one answer. */
export interface QuestionAnswerData {
    readonly answers: readonly string[];
}

/** One ask_user question. An empty options list allows free text only. */
export interface QuestionRequestData {
    readonly toolCallId: string;
    readonly question: string;
    readonly options: readonly string[];
    readonly multiple: boolean;
}

/**
 * Observe saved summary attempts.
 * @see {@link _CompactionPayload | CompactionPayload} for session_compaction nodes.
 * @see {@link _SessionCompactionSettings | SessionCompactionSettings} to configure automatic summaries.
 */
export interface SessionCompactionPlugin {
    /** Observe future events across Sessions. Unsubscribe with the returned function. Unload also ends delivery. */
    on<Type extends CompactionEvent['type']>(eventName: Type, listener: EventListener<Extract<CompactionEvent, {
        readonly type: Type;
    }>>): () => void;
}

/**
 * Configure automatic summaries for long conversations. Save this JSON using pluginManager
 * with the manifest ID `session-compaction`, then reload the enabled plugin to apply it.
 * Read and preserve existing settings before replacing the JSON.
 *
 * @example
 * ```js
 * const plugins = context.getService('pluginManager');
 * const name = 'session-compaction';
 * const current = await plugins.readData(name);
 * await plugins.writeData(name, { ...current, threshold: 0.8 });
 * await plugins.disable(name);
 * await plugins.enable(name);
 * ```
 * @see {@link @obsidian-components/ai-api!PluginManager}
 */
export interface SessionCompactionSettings {
    /** Fraction of the input budget after reserving output tokens, in (0, 1]. Defaults to 1. */
    readonly threshold?: number;
    /** Output reserve as a non-negative integer. By default it follows the model's configured maximum output. */
    readonly reserveTokens?: number;
    /** Summarizer model; omitted follows the session's model. */
    readonly model?: ModelRef;
    /** Summary instruction; blank uses the built-in prompt. */
    readonly prompt?: string;
}

/** Open and extend the Session List. The toolbar and session content use order -1000 and 1000. */
export interface SessionListViewService {
    /** Open the standalone panel. Resolves when workspace navigation completes and rejects on failure. */
    open(): Promise<void>;
    /**
     * Mount the list in a caller-owned, empty container using default navigation and the document's styles.
     * Call and await the returned release function before reusing the container.
     * @throws If the service is closing or the container already has a Session List mounted by this service.
     */
    open(container: HTMLElement): () => Promise<void>;
    registerItem(item: View<Record<string, never>>): void;
    /** Withdraw the item registered with this ID. Call from the contributing plugin's onDisposing. */
    unregisterItem(id: string): void;
}

/** Read-only observation owned by a mounted Conversation. */
export interface SessionState {
    readonly id: string;
    readonly status: SessionStatus;
    readonly data: SessionData;
    readonly events: readonly EventData[];
    readonly inboxItems: readonly InboxItem[];
}

/** Manage permission definitions and tool approvals for Sessions. */
export interface SessionToolApprovalService {
    /** Add a selectable mode. Reject an empty or already registered ID or a nonfinite order. */
    registerPermissionMode(definition: ToolPermissionModeDefinition): void;
    /** Remove a mode by ID. The ID can be registered again after removal. */
    unregisterPermissionMode(id: string): void;
    /** List all available modes in display order. */
    listPermissionModes(): readonly ToolPermissionModeDefinition[];
    /** Return the available mode with this ID, or undefined. */
    getPermissionModeById(id: string): ToolPermissionModeDefinition | undefined;
    /** Observe changes to the available modes. Call the returned function to end this subscription. */
    on(eventName: ToolPermissionModeChangedEvent['type'], listener: EventListener<ToolPermissionModeChangedEvent>): () => void;
    /**
     * Add an approval rule for matching calls in any registered mode. Reject an empty or already registered ID.
     * Use the matching handler's rule when present. Otherwise use the mode's default rule.
     * Each call can match one handler per mode. Multiple matches stop the tool batch before execution.
     */
    registerToolPermissionHandler(definition: ToolPermissionHandlerDefinition): void;
    /** Remove the handler with this ID, including during plugin disposal. Calls without a matching handler use the mode rule. */
    unregisterToolPermissionHandler(id: string): void;
    /** List the registered handlers in registration order. */
    listToolPermissionHandlers(): readonly ToolPermissionHandlerDefinition[];
    /** Return the registered handler with this ID, or undefined. */
    getToolPermissionHandlerById(id: string): ToolPermissionHandlerDefinition | undefined;
    /**
     * Check eligible calls against the current Session and all its ancestors.
     * Request approval if any mode requires it or its definition is unavailable.
     * SessionManager owns the resulting Turn state.
     */
    request(context: ToolCallsHookContext): Promise<void>;
    /**
     * Validate one batch, then save results in submission order. Returns the first result saved for each request
     * in the same order, or undefined for an invalid or expired batch. An interrupted write can leave earlier
     * results saved. SessionManager resumes the original Turn when all its pending requests have been answered.
     */
    resolve(resolutions: readonly ToolApprovalResolutionInput[], signal?: AbortSignal): Promise<readonly ToolApprovalResult[] | undefined>;
    /** Read the saved result for this request, including after its Turn ends. Returns undefined when no result exists. */
    getToolApprovalResult(sessionId: string, requestId: string): Promise<ToolApprovalResult | undefined>;
    /** List unresolved tool approvals in the specified unfinished Turn of this Session. */
    listPending(sessionId: string, turnId: string): Promise<readonly ToolApprovalRequest[]>;
    /** Resolve a registered preference or the saved default for a new Session.
     * Use approval_request when the saved default has no registered definition. */
    resolveMode(preferred?: unknown): ToolPermissionMode;
    /**
     * Pass the permissionMode extension from SessionData. An absent value uses approval_request.
     * An invalid value uses the application default. This lookup does not evaluate ancestor restrictions.
     */
    resolveSessionMode(mode: unknown): ToolPermissionMode;
    /**
     * Save the application default for new Sessions. An unsupported value uses the current effective default.
     * Resolves after the application settings are saved.
     */
    setDefaultMode(mode: string): Promise<void>;
}

/**
 * Configure automatic titles for new conversations. Save this JSON using pluginManager
 * with the manifest ID `auto-session-title`, then reload the enabled plugin to apply it.
 * Read and preserve existing settings before replacing the JSON.
 *
 * @example
 * ```js
 * const plugins = context.getService('pluginManager');
 * const name = 'auto-session-title';
 * const current = await plugins.readData(name);
 * await plugins.writeData(name, { ...current, maxLength: 40 });
 * await plugins.disable(name);
 * await plugins.enable(name);
 * ```
 * @see {@link @obsidian-components/ai-api!PluginManager}
 */
export interface TitleSettings {
    /** Positive integer limit for generated and fallback titles. Defaults to 60 characters. */
    readonly maxLength?: number;
    /** Title model; omitted follows the session's model. */
    readonly model?: ModelRef;
    /** Title instruction; blank uses the built-in prompt. */
    readonly prompt?: string;
}

/** Observe the saved task list after a todo_write tool call. */
export interface TodoPlugin {
    /** Observe future events across Sessions. Unsubscribe with the returned function. Unload also ends delivery. */
    on(eventName: TaskUpdatedEvent['type'], listener: EventListener<TaskUpdatedEvent>): () => void;
}

/** Allow or reject the proposed call. Approval does not guarantee execution. */
export interface ToolApprovalDecision {
    readonly decision: 'allow' | 'reject';
    readonly reason?: string;
}

/** Saved toolApproval requests and accepted decisions. */
export type ToolApprovalEvent = InterruptionEvent<ToolApprovalRequestData, ToolApprovalDecision>;

/** Observe tool approvals across Sessions. Use sessionToolApprovalService to list and resolve requests. */
export interface ToolApprovalPlugin {
    /**
     * Receive future matching events without replay. Read business data from event.payload.payload.
     * Match answers by sessionId and event.payload.requestId. Unsubscribe with the returned function.
     * Plugin unload also ends delivery.
     */
    on<Type extends ToolApprovalEvent['type']>(eventName: Type, listener: EventListener<Extract<ToolApprovalEvent, {
        readonly type: Type;
    }>>): () => void;
}

export interface ToolApprovalRequest {
    readonly requestId: string;
    readonly sessionId: string;
    readonly turnId: string;
    readonly payload: ToolApprovalRequestData;
}

/** The proposed call that requires a decision. */
export interface ToolApprovalRequestData {
    readonly toolCallId: string;
    readonly toolName: string;
    /** Serialized tool arguments. */
    readonly arguments: string;
    /** ID of the adopted assistant message event proposing this batch. */
    readonly batchId: string;
}

/** Answer one pending tool approval. Read the accepted result to learn which decision won. */
export interface ToolApprovalResolutionInput extends ToolApprovalDecision {
    /** Session that recorded this request. */
    readonly sessionId: string;
    /** Request identity from the pending approval. */
    readonly requestId: string;
}

/** The first result saved for an approval request within its Session. */
export interface ToolApprovalResult extends ToolApprovalDecision {
    readonly requestId: string;
}

/** Defines an approval rule for matching tool calls. The context belongs to the executing Session. */
export interface ToolPermissionHandlerDefinition {
    /** The stable ID used to query or remove this handler. */
    readonly id: string;
    /** Check whether this handler applies to the call and the mode under evaluation. */
    match(toolCall: ToolCallPart, mode: ToolPermissionModeDefinition, context: ToolCallsHookContext): boolean;
    /** Decide whether the matched call needs approval in the supplied mode. */
    needsApproval(toolCall: ToolCallPart, mode: ToolPermissionModeDefinition, context: ToolCallsHookContext): boolean | Promise<boolean>;
}

/** A registered permission mode ID stored in Session and application settings. */
export type ToolPermissionMode = string;

/** Reload available permission modes after a registration change. */
export interface ToolPermissionModeChangedEvent {
    readonly type: 'tool-approval.permission-mode.changed';
}

/** Defines a selectable permission mode and its default approval rule. */
export interface ToolPermissionModeDefinition {
    /** The stable mode ID used in Session data and application settings. */
    readonly id: string;
    readonly label: string;
    /** Lower values appear first. Modes without an order appear last. Equal values keep registration order. */
    readonly order?: number;
    /** Decide whether a call needs approval when no tool permission handler matches. */
    needsApproval(toolCall: ToolCallPart, context: ToolCallsHookContext): boolean | Promise<boolean>;
}

export interface TranscriptNodeViewAddedEvent {
    readonly type: 'transcript-node.view.added';
    readonly view: NodeViewDefinition;
}

export type TranscriptNodeViewEvent = TranscriptNodeViewAddedEvent | TranscriptNodeViewRemovedEvent;

export interface TranscriptNodeViewRemovedEvent {
    readonly type: 'transcript-node.view.removed';
    readonly view: NodeViewDefinition;
}

/**
 * Register renderers and actions for the Conversation transcript.
 *
 * Select the contract by node.type before reading node.payload.
 * - `turn` uses {@link _TurnPayload | TurnPayload}.
 * - `step_list` groups child nodes for display and has an empty payload.
 * - `step` uses {@link _StepNode | StepNode}.
 * - `system_prompt` uses {@link _SystemPromptPayload | SystemPromptPayload}.
 * - `message` uses {@link _MessagePayload | MessagePayload} when rendered.
 * - `reasoning` uses {@link _ReasoningMessagePayload | ReasoningMessagePayload} during rendering.
 * - `tool_call` uses {@link _ToolCallPayload | ToolCallPayload}.
 * - `turn_notice` uses {@link _TurnNoticePayload | TurnNoticePayload}.
 * Plugins define the payload for their own node types.
 */
export interface TranscriptView {
    /** Display an ordered progress item while a Turn is running. */
    registerTurnProgress(item: View<NodeViewProps>): void;
    /** Withdraw a Turn progress item by ID. */
    unregisterTurnProgress(id: string): void;
    /** Matching definitions are tried latest first, with built-in fallback. */
    registerNodeView(definition: NodeViewDefinition, options?: {
        readonly signal?: AbortSignal;
    }): symbol;
    /**
     * Register a standard collapsible node. Both registration methods share one newest-first order.
     * Only the first match renders. Abort the signal or pass the returned reference to unregisterNodeView to withdraw it.
     */
    registerCollapsibleNodeView(definition: CollapsibleNodeViewDefinition, options?: {
        readonly signal?: AbortSignal;
    }): symbol;
    /** Withdraw only this renderer registration. */
    unregisterNodeView(ref: symbol): void;
    /** Read plugin registrations in matching order, newest first. */
    listNodeViews(): readonly NodeViewDefinition[];
    /** Register one ordered command for matching transcript nodes. */
    registerNodeAction(definition: NodeActionDefinition): symbol;
    /** Withdraw only this command registration. */
    unregisterNodeAction(ref: symbol): void;
    /** Read effective built-in and registered commands in display order. */
    listNodeActions(): readonly NodeActionDefinition[];
    /** Observe effective node command changes or renderer registrations. */
    on<Type extends TranscriptViewEvent['type']>(eventName: Type, listener: EventListener<Extract<TranscriptViewEvent, {
        readonly type: Type;
    }>>): () => void;
}

/** What node views and node actions borrow from the Transcript that renders them. */
export interface TranscriptViewContext {
    readonly aiApp: AiApp;
    readonly session: SessionState;
    /** The Session is browsed only, for example a child Session; its history cannot be changed here. */
    readonly readOnly: boolean;
    /** The Turn whose branch is shown; the latest branch when omitted. */
    readonly selectedTurnId?: string;
    /** Show the branch through this Turn. */
    selectBranch(turnId: string): void;
}

export type TranscriptViewEvent = TranscriptNodeViewEvent | NodeActionEvent;

/** The model whose input format and reported usage apply. */
export interface UsageContext {
    readonly model: ModelClient;
}

/** One request to read text from a public HTTP(S) URL. */
export interface WebFetchRequest {
    readonly url: string;
    /** Request timeout in seconds. Defaults to 30. */
    readonly timeout?: number;
}

/** Retrieved page text and the provider that performed the fetch. */
export interface WebFetchResult extends WebFetchResponse {
    readonly providerName: string;
}

/** The saved default selection changed. */
export interface WebSearchDefaultProviderUpdatedEvent {
    readonly type: 'web-search.default-provider.updated';
    /** Absent when default routing is restored. */
    readonly providerId?: string;
}

/** A configured provider with search and optional fetch. */
export interface WebSearchProvider {
    readonly data: WebSearchProviderData;
    /** Search for sources. Reject on failure or cancellation. */
    search(request: WebSearchRequest, signal: AbortSignal): Promise<WebSearchResponse>;
    /** Read the page text. When omitted, the manager can supply local fetch. */
    fetch?(request: WebFetchRequest, signal: AbortSignal): Promise<WebFetchResult>;
}

/** A search provider was registered. */
export interface WebSearchProviderAddedEvent {
    readonly type: 'web-search.provider.added';
    readonly providerId: string;
}

/** Identifies a configured provider in settings. */
export interface WebSearchProviderData {
    readonly id: string;
    readonly name: string;
}

/** Changes to the search provider registry or saved default. */
export type WebSearchProviderEvent = WebSearchProviderAddedEvent | WebSearchProviderRemovedEvent | WebSearchDefaultProviderUpdatedEvent;

/**
 * Register Web Search providers and configure the default provider.
 *
 * @example
 * ```ts
 * // Given an injected webSearchProviderManager and the plugin's signal:
 * webSearchProviderManager.registerProvider({
 *   data: { id: 'example-search', name: 'Example Search' },
 *   async search() {
 *     return { results: [{ url: 'https://example.com' }] };
 *   },
 * }, signal);
 * ```
 */
export interface WebSearchProviderManager {
    /**
     * Register a configured provider when ready to accept requests. Reject an empty, reserved or duplicate ID or
     * a cancelled signal. Aborting the signal or releasing the registration withdraws the provider and cancels
     * its active requests.
     */
    registerProvider(provider: WebSearchProvider, signal: AbortSignal): () => void;
    /** List registered providers in registration order. */
    listProviders(): readonly WebSearchProviderData[];
    /** Read the saved ID, including a provider that has been withdrawn. An absent ID follows the default route. */
    getDefaultProvider(): string | undefined;
    /** Save a registered provider for both tools, or clear the ID to use the current model and local fetch. */
    setDefaultProvider(providerId: string | undefined): Promise<void>;
    /** Observe registrations or the default provider after it is saved or cleared. Returns an unsubscribe function. */
    on<Type extends WebSearchProviderEvent['type']>(eventName: Type, listener: EventListener<Extract<WebSearchProviderEvent, {
        readonly type: Type;
    }>>): () => void;
}

/** A provider registration was withdrawn. */
export interface WebSearchProviderRemovedEvent {
    readonly type: 'web-search.provider.removed';
    readonly providerId: string;
}

/** One search for public web pages. */
export interface WebSearchRequest {
    readonly query: string;
    /** Maximum number of results, from 1 to 50. When omitted, providers may choose their own limit up to 50. */
    readonly limit?: number;
}

// ==================== @obsidian-components/xdb-api（.xdb 数据库） ====================
/**
 * A persisted action. The registered action type defines the payload schema.
 *
 * @category Definitions
 */
export interface Action {
    /** The registered action type ID. */
    type: string;
    /** Plugin-defined action payload. Each registered type owns its schema. */
    [key: string]: unknown;
}

/**
 * A built-in summary operation or a summary expression.
 *
 * @category Summaries
 */
export type AggregateConfiguration = {
    /** The summary operation ID. */
    type: AggregateType;
    /** The selected field. Omit it when the enclosing column already supplies the field. */
    field?: string;
} | {
    /** The summary operation ID. */
    type: 'expression';
    /** The expression used to calculate the summary. */
    expression: string;
};

/**
 * A summary configuration or a legacy expression string.
 *
 * @category Summaries
 */
export type AggregateConfigurationValue = AggregateConfiguration | string;

/**
 * A built-in summary operation.
 *
 * @category Summaries
 */
export type AggregateType = 'count' | 'sum' | 'average' | 'minimum' | 'maximum' | 'filled' | 'empty' | 'unique' | 'filledRows' | 'emptyRows' | 'optionCount' | 'uniqueOptions' | 'checked' | 'unchecked' | 'earliestDate' | 'latestDate' | 'earliestDateTime' | 'latestDateTime' | 'uniqueDays' | 'longestStreak';

/**
 * Access one shared database file, its definition, and its current source.
 *
 * DatabaseManager owns activation and release. Consumers pair each open with close and keep their own query context.
 * Definition changes use buffered saving. A rejected write does not always mean that stored data is unchanged.
 * Subscribe with the same context before querying to retain thisFile variables for synchronous formula/filter evaluation.
 * Remove that subscription before closing. Contextual queries without a subscription release their cache after returning.
 *
 * @category Entry
 */
export interface Database extends XdbFieldApi, XdbGlobalFilterApi, XdbViewApi, XdbRowApi {
    /**
     * Get the current database file path as its ID. This can change after a file rename and does not identify an instance generation.
     *
     * @returns The current vault-relative file path.
     */
    getId(): string;
    /**
     * Get the path of the persisted `.xdb` file.
     *
     * @returns The vault path used as the Obsidian source path.
     */
    getDefinitionPath(): string;
    /**
     * Read the current definition without starting a query. Do not modify the returned value.
     *
     * @returns The current definition snapshot.
     */
    getDefinition(): DatabaseDefinitionSnapshot;
    /**
     * Subscribe to definition changes. Registration does not call the listener.
     *
     * @param listener - Read the current definition when this callback runs.
     * @returns An idempotent unsubscribe function.
     */
    subscribeDefinition(listener: DatabaseSubscriber): DatabaseUnsubscribe;
    /**
     * Read the last published data snapshot without starting a query. Do not modify the returned value.
     *
     * @param context - Query scope for thisFile; omitted for a database without an embed context.
     * @returns The paired data and definition, or null when no data is available.
     */
    getDataSnapshot(context?: DatabaseContext): DatabaseDataSnapshot | null;
    /**
     * Subscribe to data changes. Registration does not call the listener.
     *
     * The subscription retains this context's materialized data and formula scope until unsubscribed.
     * Without a subscription, a contextual query releases its cached data after returning.
     *
     * @param listener - Read the current data snapshot when this callback runs.
     * @param context - Query scope for thisFile; omitted for a database without an embed context.
     * @returns An idempotent unsubscribe function.
     */
    subscribeData(listener: DatabaseSubscriber, context?: DatabaseContext): DatabaseUnsubscribe;
    /**
     * Read rows after the database global filter. Apply the optional filter to that result.
     *
     * @param filter - An additional filter.
     * @param context - Query scope for thisFile; omitted for a database without an embed context.
     * @returns The filtered rows and their fields.
     * @throws {Error} If data is unavailable.
     */
    getData(filter?: FilterItem, context?: DatabaseContext): Promise<DatabaseData>;
    /**
     * Read all rows represented by the source and field definitions. Skip the database global filter.
     *
     * @param filter - A filter to apply to the complete row collection.
     * @param context - Query scope for thisFile; omitted for a database without an embed context.
     * @returns The rows and their fields.
     * @throws {Error} If data is unavailable.
     */
    getAllData(filter?: FilterItem, context?: DatabaseContext): Promise<DatabaseData>;
    /**
     * Test one item against a filter.
     *
     * @param item - The field values to test.
     * @param filter - The filter to evaluate.
     * @param context - Query scope for thisFile; omitted for a database without an embed context.
     * @returns Whether the item matches.
     */
    matchesFilter(item: Record<string, unknown>, filter: FilterItem, context?: DatabaseContext): boolean;
    /**
     * Evaluate a formula for one item.
     *
     * @param expression - The formula expression.
     * @param item - The field values available to the expression.
     * @param context - Query scope for thisFile; omitted for a database without an embed context.
     * @returns The calculated value.
     */
    evaluateFormula(expression: string, item: Record<string, unknown>, context?: DatabaseContext): unknown;
    /**
     * Save a source setting and replace its record source while preserving this database instance.
     *
     * @param source - The source ID.
     * @param options - Source-specific option keys to replace. Unspecified keys are preserved.
     * @returns Resolves when the source setting is saved and the replacement is installed.
     */
    updateSource(source: string, options?: Record<string, unknown>): Promise<void>;
    /**
     * Resume source work. The resource owner controls this operation.
     *
     * @returns Resolves after the activation operation completes.
     */
    activate(): Promise<void>;
    /**
     * Stop source work without discarding the definition. The resource owner controls this operation.
     *
     * @returns Resolves after the freeze operation completes.
     */
    freeze(): Promise<void>;
    /**
     * Wait for pending persistence. CSV also saves accepted in-memory row edits.
     * This does not also wait for queued definition commands.
     *
     * @returns Resolves after the writer finishes.
     * @throws {Error} If pending data cannot be saved or conflicts with external changes.
     */
    flush(): Promise<void>;
    /**
     * Release the database through its existing unload sequence. Only the resource owner calls this method.
     *
     * @returns Resolves after the unload sequence completes.
     * @throws {Error} If saving or release fails.
     */
    unload(): Promise<void>;
}

/**
 * A field offered by the current data source.
 *
 * @category Definitions
 */
export interface DatabaseAvailableField {
    /** The source field name used in database field definitions. */
    name: string;
    /** The text shown in the UI. */
    label?: string;
    /** Additional description shown in the UI. */
    description?: string;
    /** The field type suggested by the source, when available. */
    type?: DatabaseFieldType;
}

/**
 * The file containing the current database embed.
 *
 * @category Data
 */
export type DatabaseContext = {
    /** The vault path of the file containing the embed. */
    thisFilePath?: string | null;
};

/**
 * The view and initial values used to create a row.
 *
 * @category Data
 */
export type DatabaseCreateRowInput = Readonly<{
    /** The ID of the view being displayed or edited. */
    viewId: string;
    /** Initial field values supplied to source row creation. */
    values?: Readonly<Record<string, unknown>>;
}>;

/**
 * The item created by a row creation command.
 *
 * @category Data
 */
export type DatabaseCreateRowResult = Readonly<{
    /** The created row in the current database instance, when the source supplies one. */
    rowId?: string;
    /** The item used or returned by this operation. */
    item: DatabaseCreatedItem;
}>;

/**
 * A link to the item created by a database source.
 *
 * @category Data
 */
export type DatabaseCreatedItem = Readonly<{
    /** The associated item or file address. Use Database.getRowLink to check row navigation support. */
    href: string;
}>;

/**
 * A row collection and the fields used to interpret it.
 *
 * @category Data
 */
export interface DatabaseData {
    /** The field definitions used to interpret these rows. */
    fields: DatabaseFieldDefinition[];
    /** The rows represented by this result. */
    rows: DatabaseRow[];
}

/**
 * Data and its definition from one published result. Keep these values together.
 *
 * @category Snapshots
 */
export interface DatabaseDataSnapshot {
    /** The data in this published result. */
    readonly data: DatabaseData;
    /** The definition used for this data. Do not replace it with a definition from another read. */
    readonly definition: DatabaseDefinitionSnapshot;
}

/**
 * The persisted database configuration. The database implementation owns changes to this value.
 *
 * @category Data
 */
export interface DatabaseDefinition {
    /** The data source ID. A missing or blank value selects the file source. */
    source?: string;
    /** Field definitions shared by all views. */
    fields: DatabaseFieldDefinition[];
    /** The global filter applied before view processing. */
    filter?: FilterItem;
    /** The flat list of view definitions. */
    views?: DatabaseViewDefinition[];
    /** The layout of the group containing all root-level views. */
    rootGroup?: RootGroupDefinition;
    /** Source-specific settings. Use source-specific keys to avoid collisions. */
    options?: Record<string, unknown>;
}

/**
 * A shallow readonly view of the current database definition. This type does not freeze nested values.
 *
 * @category Snapshots
 */
export type DatabaseDefinitionSnapshot = Readonly<DatabaseDefinition>;

/**
 * A row that could not be deleted.
 *
 * @category Queries and changes
 */
export type DatabaseDeleteRowsFailedItem = {
    /** The row ID used for the failed attempt. */
    rowId: string;
    /** The failure message, when available. */
    message?: string;
};

/**
 * Cancellation and progress callbacks for a batch deletion.
 *
 * @category Queries and changes
 */
export type DatabaseDeleteRowsOptions = {
    /** Cancellation checked before each deletion attempt. */
    signal?: AbortSignal;
    /**
     * Receive progress after each attempt. A thrown callback error rejects the operation.
     *
     * @param progress - The completed attempt counts and row ID.
     */
    onProgress?: (progress: DatabaseDeleteRowsProgress) => void;
};

/**
 * Progress after one deletion attempt. Failed attempts count as processed rows.
 *
 * @category Queries and changes
 */
export type DatabaseDeleteRowsProgress = {
    /** The number of completed attempts, including failures. */
    processed: number;
    /** The number of requested deletions. */
    total: number;
    /** The ID used for the latest deletion attempt. */
    currentId: string;
};

/**
 * The result of sequential deletion attempts. Completed deletions are not rolled back.
 *
 * @category Queries and changes
 */
export type DatabaseDeleteRowsResult = {
    /**
     * The status of the deletion loop. `success` can still include failed rows; `cancelled` preserves completed effects.
     */
    status: 'success' | 'cancelled';
    /** The number of completed attempts, including failures. */
    processed: number;
    /** The number of requested deletions. */
    total: number;
    /** Row IDs whose deletion calls completed successfully. */
    deletedIds: string[];
    /** Rows whose deletion calls failed. */
    failedItems: DatabaseDeleteRowsFailedItem[];
    /** Row IDs not attempted because the loop was cancelled. */
    remainingIds: string[];
};

/**
 * A field configured in the database definition.
 *
 * @category Definitions
 */
export interface DatabaseFieldDefinition {
    /** The field name used to read or calculate values. */
    name: string;
    /** The configured field type ID. */
    type?: DatabaseFieldType;
    /** An expression used to calculate this field. */
    formula?: string;
    /** Settings for the field type and its extensions. */
    options?: Record<string, unknown>;
}

/**
 * A built-in or plugin-defined field type ID.
 *
 * @category Definitions
 */
export type DatabaseFieldType = 'text' | 'number' | 'boolean' | 'date' | 'datetime' | 'select' | 'multi-select' | 'button' | string;

/**
 * Open XDB files to query and edit their data and settings.
 *
 * ### Capabilities
 *
 * Call `open` to get a Database. Use the Database to:
 *
 * - Read rows, apply filters, and read saved view results.
 * - Add, update, or delete rows when the data source supports the operation.
 * - Configure fields, formulas, global filters, views, and layout.
 * - Change the data source and its settings.
 * - Receive notifications when data or database settings change.
 *
 * You can use a database without opening a page, including files already open in other pages or tools.
 * Read the {@link _XdbExpressionReference | expression reference} to write formulas, summaries, and filters.
 *
 * ### Usage
 *
 * - Use an existing file path relative to the vault root, such as `Projects/Tasks.xdb`.
 * - Call `close` once for each successful `open`. Use `try/finally`.
 * - Await your queries and changes before calling `close`.
 * - Remove subscriptions that you created before calling `close`.
 * - Await `database.flush()` when you need to confirm that changes are saved.
 *
 * @example
 * ```ts
 * // databaseManager is the application's DatabaseManager Service.
 * // The file has a writable text field named "status".
 * const database = await databaseManager.open('Projects/Tasks.xdb');
 * try {
 *   const data = await database.getData();
 *   const task = data.rows.find((row) => row.$item.status === 'Todo');
 *   if (task) {
 *     await database.updateCell(task.id, 'status', 'Done');
 *     await database.flush();
 *   }
 * } finally {
 *   await databaseManager.close(database);
 * }
 * ```
 *
 * @category Entry
 */
export interface DatabaseManager {
    /**
     * Open an existing XDB file for queries and changes.
     * Use the returned Database to read data, edit records, and change database settings.
     *
     * @param path - A path relative to the vault root. Include the `.xdb` extension.
     * @returns A Database ready for queries and changes.
     * @throws {Error} If the XDB file cannot be opened or its data source is unavailable.
     */
    open(path: string): Promise<Database>;
    /**
     * Close a database when your work is complete.
     * Other pages and tools can continue to use the file.
     * This call also saves pending changes when no other caller has the database open.
     *
     * After a save error, reopen the file and call `flush()` to retry saving.
     * Do not repeat the failed `close()` call.
     *
     * @param database - The Database returned by this Service's `open`, including after a file rename.
     * @returns Resolves after your use ends and any required save finishes.
     * @throws {Error} If pending changes cannot be saved.
     */
    close(database: Database): Promise<void>;
}

/**
 * One row identified by the current source. IDs are not stable across all source changes.
 *
 * @category Data
 */
export interface DatabaseRow {
    /** The current source row ID. File renames and task position changes can change this value. */
    id: string;
    /** The field values represented by this row. */
    $item: Record<string, unknown>;
}

/**
 * Receive a synchronous change notification. Read the current snapshot in the callback.
 * Callback exceptions are logged. Returned promises are not awaited.
 *
 * @category Subscriptions
 */
export type DatabaseSubscriber = () => void;

/**
 * Remove a subscription. Repeated calls have no effect.
 *
 * @category Subscriptions
 */
export type DatabaseUnsubscribe = () => void;

/**
 * Data prepared for one view, with visible fields, groups, and display options.
 *
 * @category Definitions
 */
export interface DatabaseViewData {
    /** The name shown to users. */
    name: string;
    /** The type ID used to select the matching implementation. */
    type: DatabaseViewType;
    /** Fields selected for display. These match the represented keys in each row item. */
    visibleFields: DatabaseFieldDefinition[];
    /** All configured database fields, including hidden fields. */
    allFields: DatabaseFieldDefinition[];
    /** The prepared row groups. */
    groups: DatabaseViewGroup[];
    /** The view options included in this query result. */
    options?: Record<string, unknown>;
    /** Formatted column summaries keyed by field name. */
    summary?: Record<string, string>;
}

/**
 * A persisted view definition. All views are stored in one flat list; `parentId` defines the hierarchy.
 *
 * @category Definitions
 */
export interface DatabaseViewDefinition {
    /** The view ID within this database. */
    id: string;
    /** The name shown to users. */
    name: string;
    /** The type ID used to select the matching implementation. */
    type: DatabaseViewType;
    /** The parent view ID. Missing or null places the view at the root. */
    parentId?: string | null;
    /** The Lucide icon name shown in tabs and view settings. */
    icon?: string;
    /** CSS variables and CSS text scoped to this view. */
    style?: DatabaseViewStyle;
    /** This child view's grid position and size, keyed by dashboard breakpoint. */
    layouts?: Record<string, Layout>;
    /** The field names to show in this view. */
    visibleFields?: string[];
    /** The filter applied to this view. */
    filter?: FilterItem;
    /** Sort rules in priority order. An omitted direction means ascending. */
    sort?: SortDefinition[];
    /** Grouping rules. Omit this value to show ungrouped data. */
    group?: DatabaseViewGroupDefinition;
    /** Column summaries keyed by field name. Expressions can use `$values` and `$items`. */
    summary?: Record<string, AggregateConfigurationValue>;
    /** A custom action that replaces default source row creation. Omit it to use source creation when supported. */
    newRowAction?: NewRowAction;
    /** File creation settings for this view. Selecting a custom action does not remove these settings. */
    newRowFile?: DatabaseViewNewRowFileDefinition;
    /** The mode used to open row links and internal links. Defaults to a new tab. */
    linkOpenMode?: ObsidianLinkOpenMode;
    /** The parent reference field for tree data. */
    tree?: DatabaseViewTreeDefinition;
    /** The configured row limit for this view. */
    limit?: number;
    /** Settings owned by the view type and its extensions. */
    options?: Record<string, unknown>;
}

/**
 * A group of rows with optional child groups and summaries.
 *
 * @category Definitions
 */
export interface DatabaseViewGroup {
    /** The grouping field, or null for an ungrouped collection. */
    field: string | null;
    /** The value represented by this group. */
    value: unknown;
    /** The rows in this group. */
    rows: DatabaseRow[];
    /** Child groups, when nested grouping is configured. */
    groups?: DatabaseViewGroup[];
    /** The formatted summary for this group. */
    summary?: string;
    /** Formatted column summaries for rows in this group. */
    rowSummary?: Record<string, string>;
}

/**
 * Nested grouping rules and group display settings.
 *
 * @category Definitions
 */
export interface DatabaseViewGroupDefinition {
    /** Grouping rules in nesting order. */
    by: GroupByDefinition[];
    /** Persisted selectors for collapsed groups. */
    collapsed?: GroupSelector[];
    /** The summary shown in each group header. */
    summary?: AggregateConfigurationValue | null;
}

/**
 * File creation settings for a view. These settings are stored separately from a custom new-row action.
 *
 * @category Definitions
 */
export type DatabaseViewNewRowFileDefinition = Readonly<{
    /** An Obsidian path template. Omit it to let the source derive a path from the view and database location. */
    path?: string;
    /** The complete frontmatter draft. Undefined keeps derived properties; an empty object creates no properties. */
    properties?: Record<string, unknown>;
    /** The Markdown body without frontmatter. Omit it to use source defaults. */
    content?: string;
}>;

/**
 * CSS variables and CSS text for one view boundary.
 *
 * @category Definitions
 */
export interface DatabaseViewStyle {
    /** Base CSS variable values used in all themes. */
    light?: Record<string, string>;
    /** Dark theme overrides. Missing keys use the base values in `light`. */
    dark?: Record<string, string>;
    /** CSS text scoped to this mounted view root. */
    css?: string;
}

/**
 * The field used to build a parent-child row hierarchy.
 *
 * @category Definitions
 */
export interface DatabaseViewTreeDefinition {
    /**
     * The field that resolves to a parent row ID. Tree queries need `resolveRowIdReference`; interactive moves also need a writable field.
     */
    parentField: string;
}

/**
 * A registered view type ID.
 *
 * @category Definitions
 */
export type DatabaseViewType = string;

/**
 * A filter that evaluates an expression.
 *
 * @category Filters
 */
export interface ExpressionFilterItem extends FilterItemBase {
    /** Identifies an expression filter. */
    type: 'expression';
    /** The expression used to test each item. */
    expression: string;
}

/**
 * A group that combines child filters with one logical operation.
 *
 * @category Filters
 */
export interface FilterGroup extends FilterItemBase {
    /** Identifies a group of child filters. */
    type: 'group';
    /** The logical operation applied to child filters. */
    join: FilterJoin;
    /** The child filters in this group. */
    items: FilterItem[];
}

/**
 * A group or leaf filter node.
 *
 * @category Filters
 */
export type FilterItem = FilterGroup | FilterLeafItem;

/**
 * The ID and type of a filter node. Plugins can define additional node types.
 *
 * @category Filters
 */
export interface FilterItemBase {
    /** The filter node ID. */
    id: string;
    /** The filter node type ID. */
    type: string;
}

/**
 * The logical operation used to combine child filters.
 *
 * @category Filters
 */
export type FilterJoin = 'and' | 'or';

/**
 * An expression filter or another supported leaf filter.
 *
 * @category Filters
 */
export type FilterLeafItem = ExpressionFilterItem | FilterItemBase;

/**
 * Grouping and group ordering at one hierarchy level.
 *
 * @category Definitions
 */
export interface GroupByDefinition {
    /** The field used at this grouping level. */
    field: string;
    /** The group order. Defaults to ascending. A manual list does not exclude other values. */
    sort?: GroupSort;
    /** Group values hidden in this view. */
    hidden?: GroupValue[];
    /** Static group values pinned by this view. */
    pinned?: GroupValue[];
}

/**
 * A selector that matches a group by its complete prefix path.
 *
 * @category Definitions
 */
export type GroupSelector = Record<string, GroupSelectorValue>;

/**
 * A value in a group path selector.
 *
 * @category Definitions
 */
export type GroupSelectorValue = GroupValue;

/**
 * Ascending, descending, or manual group order. A manual list does not exclude other values.
 *
 * @category Definitions
 */
export type GroupSort = 'asc' | 'desc' | GroupValue[];

/**
 * A normalized group value. Null represents an empty group value.
 *
 * @category Definitions
 */
export type GroupValue = string | null;

/**
 * Grid position and size for one dashboard breakpoint.
 *
 * @category Definitions
 */
export interface Layout {
    /** The horizontal grid position. */
    x: number;
    /** The vertical grid position. */
    y: number;
    /** The width in grid units. */
    w: number;
    /** The height in grid units. */
    h: number;
}

/**
 * An action that replaces default row creation.
 *
 * @category Definitions
 */
export type NewRowAction = Action;

/**
 * The screen position of a modal used to open an Obsidian link.
 *
 * @category Links
 */
export type ObsidianLinkModalOpenMode = 'modal-center' | 'modal-right' | 'modal-left';

/**
 * The destination used to open a link. The value `none` prevents navigation.
 *
 * @category Links
 */
export type ObsidianLinkOpenMode = 'tab' | 'split' | 'window' | ObsidianLinkModalOpenMode | 'current' | 'none';

/**
 * The layout and style of the group containing all root-level views.
 *
 * @category Definitions
 */
export interface RootGroupDefinition {
    /** The type ID used to select the matching implementation. */
    type?: RootGroupType;
    /** The settings or available values for this control. */
    options?: RootGroupOptions;
    /** CSS variables and CSS text for the root layout boundary. */
    style?: DatabaseViewStyle;
}

/**
 * Settings for the root view layout.
 *
 * @category Definitions
 */
export interface RootGroupOptions {
    /** The configured sidebar width. */
    sidebarWidth?: number;
    /** Whether the layout is locked. */
    locked?: boolean;
}

/**
 * The layout used for root-level views.
 *
 * @category Definitions
 */
export type RootGroupType = 'tabs' | 'vertical-tabs' | 'dashboard';

/**
 * A field and its sort direction.
 *
 * @category Definitions
 */
export interface SortDefinition {
    /** The field name used for sorting. */
    field: string;
    /** The sort direction. Defaults to ascending. */
    direction?: 'asc' | 'desc';
}

// 生成器修正：源自 @obsidian-components/xdb-api#XdbExpressionReference
/** @module expression */
/**
 * Write XDB field formulas, summary expressions, and filter DSL expressions.
 *
 * Use `databaseManager` to open a file and apply expressions through its Database API.
 *
 * | Expression environment | Language | Main inputs | Result |
 * | --- | --- | --- | --- |
 * | Field formula | JavaScript expression | One row as `$item` | One field value |
 * | Summary expression | JavaScript expression | Rows as `$items`, selected values as `$values` | One aggregate value |
 * | Filter | DSL expression | Declared fields and XDB context objects | Boolean or null |
 *
 * Use the target database's field names in expressions.
 *
 * ### Field formulas
 *
 * Enter a JavaScript expression without `return`.
 *
 * Read fields with `$item.status`, `$item['Due Date']`, or a bare field name. Injected names
 * such as `sum` and `moment` take priority over bare fields. When supplied, `$item.file.path`
 * reads row metadata. If `thisFile` or `activeFile` can be absent, use optional access such as `thisFile?.file.path`.
 *
 * Use JavaScript operators, array methods, `moment`, and the shared helpers below.
 * Use Database commands to change records.
 *
 * **Examples:**
 *
 * | Goal | Expression | Sample result |
 * | --- | --- | --- |
 * | Calculate a line total | `$item.price * $item.quantity` | `24` for price 8 and quantity 3 |
 * | Read a literal dotted name | `$item['release.name'] ?? 'Unassigned'` | `'Unassigned'` for a missing value |
 * | Classify a row | `$item.score >= 80 ? 'Pass' : 'Retry'` | `'Pass'` for score 90 |
 * | Format a date | `moment($item['Due Date']).format('YYYY-MM-DD')` | `'2026-07-19'` for that date |
 *
 * **Errors:** An error while calculating a formula field produces `undefined` for that field.
 * A circular formula dependency also produces `undefined` when the dependency is read.
 * A direct call to `database.evaluateFormula()` reports evaluation errors to its caller.
 *
 * ### Summary expressions
 *
 * `$items` contains the rows supplied to the summary or metric. `$values` contains the selected
 * field's values, including missing values, or the same rows when no field is selected.
 * Use `moment` and the shared helpers. This context has no current `$item` or note context.
 *
 * **Examples:**
 *
 * | Goal | Expression | Sample result |
 * | --- | --- | --- |
 * | Sum a selected number field | `sum($values)` | `12` for values 4 and 8 |
 * | Count rows | `$items.length` | `2` for two rows |
 * | Sum a named field | `sum($items.map(item => item.amount))` | `12` for amounts 4 and 8 |
 * | Count completed rows | `$items.filter(item => item.status === 'Done').length` | `1` for one completed row |
 *
 * **Helper rules:** Numeric helpers use finite numbers and ignore other values. `sum`, `avg`,
 * `min`, and `max` return 0 when no numeric values remain. `count` counts all array entries.
 * Empty values are null, undefined, an empty string, or an empty array. `distinct` uses
 * JavaScript Set equality. Date helpers ignore invalid dates; earliest/latest helpers return
 * the original date value or null. Day helpers use calendar days in the local time zone.
 * These helpers are also available in field formulas when you supply an array.
 *
 * **Errors:** A failed summary or an `undefined` result becomes null. The default summary
 * display shows null as `N/A`.
 *
 * ### Filter DSL
 *
 * Use the DSL language and installed operations below with the database's field names.
 *
 * #### XDB names and field values
 *
 * - `score` and `field("score")` read the same adapted value.
 * - `field("name")` requires exactly one string literal naming a declared field. It supports spaces,
 *   literal dots, numeric prefixes, and keyword names: `field("Due Date")`, `field("release.name")`,
 *   `field("2026-status")`, and `field("true")`. `field(name)` and computed names are invalid.
 * - `$item` is the current materialized row object. `$item.status` reads an own row property.
 *   Access through `$item` does not itself apply the filter's field adapters. For date comparisons,
 *   prefer the declared field or `field("name")`; use `date($item.deadline)` to convert a raw value.
 * - `file` is the current row's structured file metadata when supplied by the source. `file.path`
 *   is a path; `file.ctime` and `file.mtime` normalize valid timestamps to DSL dates. `$item.file`
 *   reads row metadata without this object normalization. Use `date($item.file.mtime)` when needed.
 *   The exact field name `file` is reserved for this object, including in `field("file")`.
 * - `thisFile` and `activeFile` are the supplied note contexts, or null when unavailable. They
 *   expose metadata through `.file`, frontmatter values through `.frontmatter`, and frontmatter
 *   properties such as `thisFile.owner` directly. Their valid file timestamps become DSL dates.
 * - If a field is named `thisFile`, `field("thisFile")` reads that field and `thisFile.file.path` reads the note context.
 *
 * #### Dates and filtering
 *
 * Declared date and datetime fields convert date strings, epoch milliseconds, and native Dates
 * to DSL date values. Invalid non-null values produce a field decoding error. Other field types
 * do not cast their values to editor hints: a text field whose value is an array uses array methods.
 * Two text values compare as strings; `date(field("Due Date"))` explicitly interprets a text date.
 *
 * A true result keeps a row; false or null excludes it. Any other result is an error. When the
 * Database applies a filter, invalid syntax, unknown fields or calls, and evaluation errors
 * exclude the affected row.
 *
 * #### XDB filter examples
 *
 * The sample fields are declared with the corresponding types: status and release.name are
 * text, score is number, Due Date is date, and tags and labels are arrays of text.
 *
 * | Goal | Expression | Sample match |
 * | --- | --- | --- |
 * | Match status and minimum score | `status == "Done" && score >= 80` | true for Done and 90 |
 * | Read a name with spaces | `field("Due Date") >= date("2026-07-19")` | true for that date |
 * | Read a literal dotted name | `field("release.name") == "v1"` | true for v1 |
 * | Match part of a string | `status.contains("don")` | true for Done |
 * | Match an array element | `tags.contains("urgent")` | true for an array containing urgent |
 * | Test an array predicate | `labels.anyMatch(label => label.length > 3)` | true for labels one and three |
 * | Accept a missing value | `isEmpty(status)` | true for a missing status |
 * | Compare a date with a time span | `date("2026-07-20") >= date("2026-07-19") + duration(1, "day")` | true |
 *
 * @category Entry
 */
// Documentation anchor for Service metadata; no instance API.
export interface XdbExpressionReference {
}

/* 附带说明（原文为 Markdown）：
### DSL language

This section defines the expression language used by XDB filters. Generate expressions from the grammar, scope rules, and installed operation contracts below. Function and method names are case sensitive. A type name in a signature describes a value; it is not a variable supplied by the application.

#### Grammar

The start rule is `expression`. `{ X }` means zero or more repetitions; `[ X ]` means an optional part. Quoted tokens are literal syntax. Applications supply identifiers and the installed operations.

```ebnf
expression = or ;
or         = and { "||" and } ;
and        = equality { "&&" equality } ;
equality   = relation [ ("==" | "!=") relation ] ;
relation   = addition [ ("<" | "<=" | ">" | ">=") addition ] ;
addition   = product { ("+" | "-") product } ;
product    = unary { ("*" | "/" | "%") unary } ;
unary      = ("!" | "-") unary | postfix ;
postfix    = primary { "." member [ "(" [ arguments ] ")" ] } ;
primary    = NUMBER | STRING | "true" | "false" | "null"
           | IDENTIFIER [ "(" [ arguments ] ")" ]
           | "(" expression ")" | "[" [ expression { "," expression } ] "]" ;
arguments  = argument { "," argument } ;
argument   = expression | lambdaArgument ;
lambdaArgument = lambda | "(" lambdaArgument ")" ;
lambda     = IDENTIFIER "=>" expression
           | "(" IDENTIFIER { "," IDENTIFIER } ")" "=>" expression ;
member     = IDENTIFIER | "true" | "false" | "null" ;
```

Additional constraints:

- Lambda values occur only as call arguments. A lambda body is one expression. The called operation determines the callback parameter count and result requirements.
- A comparison or equality expression cannot be the left operand of another comparison or equality operator, including when parenthesized. Write `a < b && b < c` to combine comparisons.
- Calls must name an installed global function or method. Methods use registered DSL operations; they do not call functions stored on objects.
- Binary operators at the same precedence level associate from left to right. Parentheses change grouping. Member access binds most tightly, followed by unary, multiplication, addition, comparison, equality, AND, then OR.
- Arguments and array elements do not accept a trailing comma. Arrays can contain mixed value types.

#### Tokens

- Numbers use decimal notation: `12`, `12.5`, `.5`, or `12.`. Negative numbers use unary `-`. Scientific notation, hexadecimal notation, and numeric separators are outside the number syntax.
- Strings use double quotes. Supported escapes are `\"`, `\\`, `\n`, `\t`, and `\r`. A literal newline or another escape inside a string is an error. Single quotes and template strings are outside the string syntax.
- Bare identifiers can contain Unicode characters. They cannot start with a digit or contain whitespace, quotes, or any of these separators: `= < > + - * / % ! & | ( ) [ ] , .`. The exact words `true`, `false`, and `null` are literals. Use the application's exact-name field access for other field names.
- Whitespace separates tokens. `//` starts a comment that continues to the end of the line.
- The grammar defines the available expression forms. Statements, assignment, object literals, bracket property access, JavaScript `===`, `?:`, `??`, and `?.` are not expression forms in this DSL.

#### Names, members, and lambdas

- The application declares available names before evaluation. An undeclared name is a compile error. A declared name whose value is missing evaluates to null.
- Read a member with `object.property`. Only own properties are visible. Missing members become null; further member access through null stays null. Arrays and strings expose their own `length` property.
- A method call on null returns null without evaluating its arguments. This does not provide default values for other operations: `!null`, `null > 0`, and `null || true` fail.
- A lambda captures surrounding values and can read its parameters and outer bindings. Its parameters shadow outer names, including application object names. A callback must declare exactly the number of arguments supplied by its operation.
- An application can declare a value name and an object name with the same spelling. Direct `name` reads the value first; member access `name.property` selects the object first. Selection depends on the declared name, not whether its value is null. A method receiver `name.method(...)` reads `name` directly. Global calls resolve by operation name, independently of value names.

#### Values and operation selection

Values include null, booleans, finite numeric inputs, strings, arrays, objects supplied by the application, dates, and durations. Date and duration values are created by their registered constructors or supplied by the application. There is no implicit conversion of numbers to dates or of values to booleans.

For a call or operator, match the argument count and actual values against the installed signatures:

1. Prefer a concrete signature that accepts the actual values without conversion.
2. Otherwise, try direct registered conversions. Select the matching signature that needs the fewest converted arguments. Conversions do not chain.
3. If no concrete signature applies, try signatures containing the general `value` type. An unresolved tie or a failed operation reports an error.

String-to-number conversion uses JavaScript `Number`; it must produce a finite number. Implicit date strings use `YYYY-MM-DD`, optionally followed by a time introduced by `T` or a space. Duration strings use an amount and a supported unit, such as `"7 days"`. Explicit `date(value)` also accepts parseable strings and epoch milliseconds.

Consequences: `"1" + "2"` is string concatenation; `1 + "2"` is numeric addition; `1 == "1"` is true; `date(0) == 0` is false; `date(0) > 0` fails. Comparison uses actual values rather than editor type hints.

#### Logic and equality

- `&&` and `||` require boolean operands. `false && expression` and `true || expression` skip the right operand. `!` requires a boolean. Null, zero, and empty strings are not boolean values.
- String equality and ordering are case sensitive. Numeric and primitive equality use `Object.is`. Arrays compare equal lengths and recursively compare elements with DSL equality. Dates compare their epoch milliseconds; durations compare their length in milliseconds. Other values use `Object.is` when no concrete comparison applies. `!=` negates DSL `==`.
- `+` supports numeric addition, string concatenation, date plus duration in either order, and duration addition. `-` supports numeric subtraction, date minus duration, date minus date, and duration subtraction. `*`, `/`, and `%` accept numeric operands. Unary `-` accepts a numeric operand.
- An expression can produce any supported value. Its application decides which results are acceptable. XDB filter acceptance is defined in the XDB filter section.

#### Dates and durations

`now()` uses the time supplied for evaluation; `today()` is the start of that day in the local time zone. Date arithmetic, startOf, and endOf return new date values. Format patterns use Moment tokens, such as `YYYY-MM-DD` and `YYYY-MM-DD HH:mm`.

Duration and calendar-unit arguments accept `second`, `minute`, `hour`, `day`, `week`, `month`, `quarter`, and `year`, or their plural forms, without case sensitivity. Calendar addition preserves the duration's unit, so adding one day follows the calendar across a daylight-saving change. Subtracting two dates and adding or subtracting durations measure elapsed milliseconds.

#### Regular expression rules

`text.matches(pattern)` is case sensitive and accepts a string pattern, not a regex literal or flags. It tests only the first 10000 input characters. A valid pattern:

- Starts with `^` and has at most 256 characters.
- Has no groups, alternation, or backreferences outside character classes. Escaped literal parentheses and pipes can be matched.
- Has at most one variable repeat: `*`, `+`, `?`, `{n,}`, or `{n,m}`. That repeat must end the pattern or be followed only by `$`.
- Keeps each explicit repetition bound and the sum of exact `{n}` repetitions at most 10000.

Use `name.matches("^draft.*$")` for a prefix. Use `status == "Todo" || status == "Done"` for alternatives. The pattern `"^(Todo|Done)$"` fails. Regex backslashes must first be escaped in the DSL string: `name.matches("^draft\\.md$")` matches a literal dot.

### DSL examples

The input column declares the available value bindings and their values. Evaluation time is fixed at local `2026-07-19T12:00:00`. The last column is the expression result, before any application's filter-result handling.

| Input bindings (JSON) | Expression | Result (JSON) |
| --- | --- | --- |
| {} | `"1" + "2"` | "12" |
| {} | `1 + "2"` | 3 |
| {} | `1 == "1"` | true |
| {"score":90} | `score >= 80 && score < 100` | true |
| {"text":"Done"} | `text.contains("don")` | true |
| {"tags":["urgent","work"]} | `tags.containsAll(["urgent", "work"])` | true |
| {"tags":["very-urgent","work"]} | `tags.anyMatch(tag => tag.contains("urgent"))` | true |
| {"tags":[]} | `tags.allMatch(tag => tag != null)` | true |
| {"record":{}} | `record.owner.name` | null |
| {"missing":null} | `isEmpty(missing)` | true |
| {"tags":null} | `tags.contains("urgent")` | null |
| {} | `"a\"b".length` | 3 |
| {} | `"a\\b".contains("\\")` | true |
| {} | `"line\nbreak".length` | 10 |
| {} | `false && (1 / 0 > 2)` | false |
| {} | `date("2026-07-20") >= today() + duration(1, "day")` | true |
| {} | `now().startOf("day").format("YYYY-MM-DD")` | "2026-07-19" |
| {"name":"draft.md"} | `name.matches("^draft\\.md$")` | true |

### DSL invalid examples

These expressions fail; they do not denote false values. An application can choose to treat a failure as a non-match.

| Input bindings (JSON) | Expression | Reason |
| --- | --- | --- |
| {"status":"Done"} | `status === "Done"` | Use the DSL equality operator `==`. |
| {"status":"Done"} | `status == 'Done'` | Strings require double quotes. |
| {} | `1e3` | Number literals require decimal notation. |
| {} | `1 < 2 < 3` | Combine comparisons with `&&`. |
| {} | `(1 < 2) == true` | A comparison cannot be the left operand of another comparison or equality. |
| {} | `[1,]` | Array elements do not accept a trailing comma. |
| {} | `item => item == 1` | A lambda must be a call argument. |
| {} | `unknown == null` | Names must be declared. |
| {"tags":["urgent"]} | `tags.includes("urgent")` | Use an installed DSL method such as `contains`. |
| {"tags":["urgent"]} | `tags.anyMatch((tag, index) => true)` | This operation supplies one callback argument. |
| {"tags":["urgent"]} | `tags.anyMatch(tag => tag)` | The callback must return boolean. |
| {} | `null || true` | Logical operands must be boolean. |
| {"name":"Done"} | `name.matches("^(Todo|Done)$")` | Regex alternation and groups are outside the permitted patterns. |


### Installed JavaScript contexts

- formula: $item, moment, thisFile, activeFile.
- summaryColumn: $items, $values, moment.
- summaryGroup: $items, $values, moment.

- $item: Current data item object.
- $items: Current data item collection.
- $values: Current value collection.
- moment: Moment.js library injected into eval scopes.
- thisFile: Owning note as FileIndex when available.
- activeFile: Current active note as FileIndex when available.

### Shared JavaScript helpers

- sum(arr) -> number — sum numeric values
- avg(arr) -> number — average numeric values
- min(arr) -> number — minimum numeric value
- max(arr) -> number — maximum numeric value
- count(arr) -> number — count of values
- distinct(arr) -> unknown[] — unique values
- countEmpty(arr) -> number — count null/undefined/empty string/empty array values
- countNotEmpty(arr) -> number — count non-empty values
- earliestDate(arr) -> unknown — earliest valid date value
- latestDate(arr) -> unknown — latest valid date value
- countUniqueDays(arr) -> number — count of unique calendar days
- longestConsecutiveDays(arr) -> number — longest consecutive calendar-day run

### Installed filter DSL operations

The prefix of a method signature is its receiver type.

- array.allMatch(predicate: (item: value) => boolean) -> boolean
  Return true if every element satisfies the predicate. Empty arrays return true. Stop at the first non-match.
  predicate: A DSL lambda with exactly one parameter. Its result must be boolean.
  Example: tags.allMatch(tag => tag != null)
- array.anyMatch(predicate: (item: value) => boolean) -> boolean
  Return true if any element satisfies the predicate. Empty arrays return false. Stop at the first match.
  predicate: A DSL lambda with exactly one parameter. Its result must be boolean.
  Example: tags.anyMatch(tag => tag == "urgent")
- array.contains(target: value) -> boolean
  Return true if an element equals the target. Use DSL equality; string elements compare with case sensitivity.
  Example: tags.contains("urgent")
- array.containsAll(targets: array) -> boolean
  Return true if every target occurs in the array. Empty targets return true. Compare elements with DSL equality.
  Example: tags.containsAll(["urgent", "bug"])
- array.containsAny(targets: array) -> boolean
  Return true if any target occurs in the array. Empty targets return false. Compare elements with DSL equality.
  Example: tags.containsAny(["urgent", "bug"])
- array == array -> boolean
  Compare equal-length arrays element by element with DSL equality.
  Example: [1, 2] == [1, 2]
- array.notContains(target: value) -> boolean
  Return true if no element equals the target. Use DSL equality; string elements compare with case sensitivity.
  Example: tags.notContains("urgent")
- boolean == boolean -> boolean
  Compare boolean values.
  Example: done == true
- ! boolean -> boolean
  Invert a boolean value.
  Example: !done
- date + duration -> date
- date.add(duration: duration) -> date
  Add a duration to a date. Calendar durations preserve their calendar unit.
  Example: now() + "7 days"
- duration + date -> date
  Add a duration to a date with the duration on the left.
  Example: duration(1, "day") + now()
- date.endOf(unit: string) -> date
  Return the end of the specified calendar unit without changing the input date.
  Example: now().endOf("day")
- date == date -> boolean
  Compare dates by their epoch milliseconds.
  Example: deadline == today()
- date.format(pattern: string) -> string
  Format a date with Moment format tokens, such as YYYY-MM-DD.
  Example: now().format("YYYY-MM-DD")
- date(value: number) -> date
  Create a date from a date value, a parseable string, or epoch milliseconds. Invalid inputs fail.
  Example: date(0)
- date(value: string) -> date
  Create a date from a date value, a parseable string, or epoch milliseconds. Invalid inputs fail.
  Example: date("2026-07-19")
- date > date -> boolean
- date.isAfter(right: date) -> boolean
  Compare dates by their epoch milliseconds.
  Example: deadline > today()
- date >= date -> boolean
- date.isAfterOrEqual(right: date) -> boolean
  Compare dates by their epoch milliseconds.
  Example: deadline >= today()
- date(value: date) -> date
  Create a date from a date value, a parseable string, or epoch milliseconds. Invalid inputs fail.
  Example: date(today())
- date < date -> boolean
- date.isBefore(right: date) -> boolean
  Compare dates by their epoch milliseconds.
  Example: deadline < today()
- date <= date -> boolean
- date.isBeforeOrEqual(right: date) -> boolean
  Compare dates by their epoch milliseconds.
  Example: deadline <= today()
- now() -> date
  Return the evaluation time supplied by the caller.
  Example: now()
- date.startOf(unit: string) -> date
  Return the start of the specified calendar unit without changing the input date.
  Example: now().startOf("day")
- date - date -> duration
  Return the elapsed duration between two dates, measured in milliseconds.
  Example: now() - date(0)
- date - duration -> date
- date.subtract(duration: duration) -> date
  Subtract a duration from a date without changing the input date.
  Example: now() - "7 days"
- today() -> date
  Return the start of the evaluation day in the local time zone.
  Example: today()
- duration + duration -> duration
  Apply + to durations using their length in milliseconds.
  Example: duration(2, "days") + duration(1, "day")
- duration(amount: number, unit: string) -> duration
  Create a duration. Units accept singular or plural names from second through year, including quarter.
  Example: duration(7, "days")
- duration == duration -> boolean
  Compare durations by their length in milliseconds.
  Example: duration(1, "day") == "24 hours"
- duration > duration -> boolean
  Compare durations by their length in milliseconds.
  Example: duration(2, "days") > duration(1, "day")
- duration >= duration -> boolean
  Compare durations by their length in milliseconds.
  Example: duration(2, "days") >= duration(1, "day")
- duration < duration -> boolean
  Compare durations by their length in milliseconds.
  Example: duration(2, "days") < duration(1, "day")
- duration <= duration -> boolean
  Compare durations by their length in milliseconds.
  Example: duration(2, "days") <= duration(1, "day")
- duration - duration -> duration
  Apply - to durations using their length in milliseconds.
  Example: duration(2, "days") - duration(1, "day")
- null == null -> boolean
  Two null values are equal.
  Example: null == null
- number + number -> number
  Apply + to finite numbers.
  Example: 4 + 2
- number / number -> number
  Apply / to finite numbers.
  Example: 4 / 2
- number == number -> boolean
  Compare finite numbers with Object.is equality.
  Example: score == 1
- number > number -> boolean
  Compare finite numbers.
  Example: score > 80
- number >= number -> boolean
  Compare finite numbers.
  Example: score >= 80
- number < number -> boolean
  Compare finite numbers.
  Example: score < 80
- number <= number -> boolean
  Compare finite numbers.
  Example: score <= 80
- number % number -> number
  Apply % to finite numbers.
  Example: 4 % 2
- number * number -> number
  Apply * to finite numbers.
  Example: 4 * 2
- - number -> number
  Negate a finite number.
  Example: -priority
- number - number -> number
  Apply - to finite numbers.
  Example: 4 - 2
- string + string -> string
  Join two strings.
  Example: "draft-" + status
- string.contains(target: string) -> boolean
  Return true if the text contains the target, ignoring case.
  Example: name.contains("draft")
- string.containsAll(targets: array) -> boolean
  Return true if every target is a substring, ignoring case. Empty targets return true.
  Example: name.containsAll(["draft", "proposal"])
- string.containsAny(targets: array) -> boolean
  Return true if any target is a substring, ignoring case. Empty targets return false.
  Example: name.containsAny(["draft", "proposal"])
- string.endsWith(target: string) -> boolean
  Test the suffix with case sensitivity.
  Example: name.endsWith("draft")
- string == string -> boolean
  Compare strings with case sensitivity.
  Example: status == "done"
- string > string -> boolean
  Compare strings in lexicographic order with case sensitivity.
  Example: status > "Done"
- string >= string -> boolean
  Compare strings in lexicographic order with case sensitivity.
  Example: status >= "Done"
- string < string -> boolean
  Compare strings in lexicographic order with case sensitivity.
  Example: status < "Done"
- string <= string -> boolean
  Compare strings in lexicographic order with case sensitivity.
  Example: status <= "Done"
- string.matches(target: string) -> boolean
  Test a case-sensitive restricted regular expression. See the regular expression rules. Only the first 10000 input characters are tested.
  Example: name.matches("^draft.*$")
- string.notContains(target: string) -> boolean
  Return true if the text does not contain the target, ignoring case.
  Example: name.notContains("draft")
- string.startsWith(target: string) -> boolean
  Test the prefix with case sensitivity.
  Example: name.startsWith("draft")
- value == value -> boolean
  Use Object.is equality when no concrete comparison applies.
  Example: status == null
- isEmpty(value: value) -> boolean
  Return true for null, an empty string, or an empty array.
  Example: isEmpty(tags)
- value != value -> boolean
  Negate the result of DSL equality, including its conversions.
  Example: status != null

### Filter DSL conversions

- string to date.
- string to duration.
- string to number.
*/

/**
 * Read and edit field definitions, and query source field capabilities. Definition changes use buffered saving.
 *
 * @category Queries and changes
 */
export interface XdbFieldApi {
    /**
     * Add a field definition and schedule saving.
     *
     * @param field - The field to add.
     * @returns Resolves after the definition and its data projection are updated.
     */
    createField(field: DatabaseFieldDefinition): Promise<void>;
    /**
     * Rename a configured field and update its definition references. This does not rename stored source properties.
     *
     * @param oldName - The current field name.
     * @param newName - The requested field name.
     * @returns Resolves after the definition change is processed.
     */
    renameField(oldName: string, newName: string): Promise<void>;
    /**
     * Replace one configured field definition.
     *
     * @param name - The name used to locate the current field.
     * @param field - The complete replacement definition.
     * @returns Resolves after the definition and its data projection are updated.
     */
    updateField(name: string, field: DatabaseFieldDefinition): Promise<void>;
    /**
     * Remove configured fields and their definition references. Source values are not deleted by this operation.
     *
     * @param names - The field names to remove.
     * @returns Resolves after the definition change is processed.
     */
    deleteFields(names: string[]): Promise<void>;
    /**
     * Remove one configured field and its definition references.
     *
     * @param name - The field name to remove.
     * @returns Resolves after the definition change is processed.
     */
    deleteField(name: string): Promise<void>;
    /**
     * Read the fields offered by the current source.
     *
     * @returns The available field metadata.
     */
    getAvailableFields(): DatabaseAvailableField[];
    /**
     * Read configured and source-derived value suggestions.
     *
     * @param fieldName - The field to inspect.
     * @returns The suggested string values.
     */
    getFieldValueSuggestions(fieldName: string): Promise<string[]>;
    /**
     * Check whether the source supports a field type. The plugin registry owns the type catalog.
     *
     * @param type - The field type ID.
     * @param fieldName - The target field, when known.
     * @returns Whether the source supports this type for the field.
     */
    supportsFieldType(type: DatabaseFieldType, fieldName?: string): boolean;
    /**
     * Resolve a field type and its source classification.
     *
     * @param fieldName - The field to inspect.
     * @returns The type and whether the field is built into the source.
     */
    getFieldType(fieldName: string): {
        /** The resolved field type ID. */
        type: DatabaseFieldType;
        /** Whether the source defines the field as a built-in field. */
        isBuiltIn: boolean;
    };
    /**
     * Check whether the source permits writes to a field.
     *
     * @param fieldName - The field to inspect.
     * @returns Whether the field can be updated.
     */
    canUpdateCell(fieldName: string): boolean;
    /**
     * Check whether the source permits removal of a field value.
     *
     * @param fieldName - The field to inspect.
     * @returns Whether the cell value can be deleted.
     */
    canDeleteCell(fieldName: string): boolean;
}

/**
 * Edit the filter applied to database data before view processing.
 *
 * @category Queries and changes
 */
export interface XdbGlobalFilterApi {
    /**
     * Replace or remove the database global filter and schedule saving.
     *
     * @param filter - The replacement filter, or undefined to remove it.
     * @returns Resolves after the definition and its data projection are updated.
     */
    updateFilter(filter: FilterItem | undefined): Promise<void>;
}

/**
 * Read row capabilities and change source data. A row ID can change after a write.
 *
 * @category Queries and changes
 */
export interface XdbRowApi {
    /**
     * Create a row using the current view settings. Present only when the source supports creation.
     *
     * @param input - The view and initial values.
     * @returns A link to the created item.
     */
    createRow?(input: DatabaseCreateRowInput): Promise<DatabaseCreateRowResult>;
    /**
     * Validate and write row values through the current source, then update the data projection.
     * A rejection can occur after a stored change. Do not assume rollback.
     *
     * @param id - The current row ID.
     * @param values - The field values to change.
     * @returns The resulting row ID. It can differ from the input ID.
     */
    updateRow(id: string, values: Record<string, unknown>): Promise<string>;
    /**
     * Write one cell through the same update flow as `updateRow`.
     *
     * @param rowId - The current row ID.
     * @param fieldName - The field to change.
     * @param value - The new value.
     * @returns The resulting row ID.
     */
    updateCell(rowId: string, fieldName: string, value: unknown): Promise<string>;
    /**
     * Move a row through the current source. Present only when the source supports moving.
     *
     * @param rowId - The current row ID.
     * @param targetFolder - The destination vault folder.
     * @returns The resulting row ID.
     */
    moveRow?(rowId: string, targetFolder: string): Promise<string>;
    /**
     * Delete one row through the current source.
     *
     * @param id - The current row ID.
     * @returns Resolves after the deletion operation completes.
     */
    deleteRow(id: string): Promise<void>;
    /**
     * Attempt row deletions in input order. Cancellation keeps completed effects.
     * The status `success` means all attempts finished; inspect `failedItems` for individual failures.
     *
     * @param ids - The row IDs to delete.
     * @param options - Cancellation and progress input.
     * @returns Completed, failed, and unprocessed row IDs.
     */
    deleteRows(ids: string[], options?: DatabaseDeleteRowsOptions): Promise<DatabaseDeleteRowsResult>;
    /**
     * Get the navigation link for one row.
     *
     * @param rowId - The current row ID.
     * @returns The link and label, or null when no link is available.
     */
    getRowLink(rowId: string): {
        /** The navigation link for this item. */
        href: string;
        /** The text shown in the UI. */
        label: string;
    } | null;
    /**
     * Resolve a field value to a source row ID for tree queries and parent validation.
     *
     * @param row - The row containing the reference.
     * @param fieldName - The reference field.
     * @returns The referenced row ID, or null for an empty or unresolved reference.
     */
    resolveRowIdReference?(row: DatabaseRow, fieldName: string): string | null;
}

/**
 * Read view data and edit view definitions and the root layout. Definition changes use buffered saving.
 *
 * @category Queries and changes
 */
export interface XdbViewApi {
    /**
     * Add one view through the batch creation operation.
     *
     * @param view - The view definition.
     * @returns Resolves after the definition change is accepted.
     */
    createView(view: DatabaseViewDefinition): Promise<void>;
    /**
     * Validate and add a batch of views in one definition publication. Subscribers observe all additions or none.
     *
     * @param views - The view definitions to add.
     * @returns Resolves after the definition change is accepted.
     */
    createViews(views: DatabaseViewDefinition[]): Promise<void>;
    /**
     * Read the direct children of one parent from the current definition.
     *
     * @param parentId - The parent view ID, or null for root views.
     * @returns The direct child definitions.
     */
    getViewsByParentId(parentId: string | null): DatabaseViewDefinition[];
    /**
     * Replace one complete view definition and schedule saving.
     *
     * @param view - The complete replacement definition.
     * @returns Resolves after the definition change is accepted.
     */
    updateView(view: DatabaseViewDefinition): Promise<void>;
    /**
     * Replace a batch of view definitions in one definition publication.
     *
     * @param views - The complete replacement definitions.
     * @returns Resolves after the definition change is accepted.
     */
    updateViews(views: DatabaseViewDefinition[]): Promise<void>;
    /**
     * Move a view under another view or to the root. Validate the hierarchy and reset affected layout data together.
     *
     * @param viewId - The view to move.
     * @param targetParentId - The destination parent ID, or null for the root.
     * @returns Resolves after the definition change is accepted.
     */
    moveView(viewId: string, targetParentId: string | null): Promise<void>;
    /**
     * Remove the identified view through the current hierarchy rules.
     *
     * @param id - The view ID.
     * @returns Resolves after the definition change is processed.
     */
    deleteView(id: string): Promise<void>;
    /**
     * Reorder views using indexes in the stored view list.
     *
     * @param fromIndex - The current index.
     * @param toIndex - The destination index.
     * @returns Resolves after the definition change is processed.
     */
    reorderViews(fromIndex: number, toIndex: number): Promise<void>;
    /**
     * Replace the root layout definition and schedule saving.
     *
     * @param rootGroup - The complete root layout definition.
     * @returns Resolves after the definition change is accepted.
     */
    updateRootGroup(rootGroup: RootGroupDefinition): Promise<void>;
    /**
     * Build data for one view.
     *
     * @param id - The view ID.
     * @param query - Optional text search input.
     * @param context - Query scope for thisFile; omitted for a database without an embed context.
     * @returns The view data, or null when the view does not exist.
     * @throws {Error} If data needed for the query is unavailable.
     */
    getViewData(id: string, query?: {
        /** The text value. */
        text: string;
    }, context?: DatabaseContext): Promise<DatabaseViewData | null>;
    /**
     * Build data for the views in the published data snapshot definition.
     *
     * @param context - Query scope for thisFile; omitted for a database without an embed context.
     * @returns The prepared view results.
     * @throws {Error} If data is unavailable.
     */
    getAllViewData(context?: DatabaseContext): Promise<DatabaseViewData[]>;
}

// ==================== @obsidian-components/ai-api（插件直接引用的契约） ====================
/** `vault:/…` inside the Vault, or a system absolute path outside it. Each location has one spelling. */
export type AbsolutePath = string;

/**
 * Read and persist Agent definitions, and register read-only definitions for a plugin load.
 * All queries use the same application Store. Store rules determine source and write permissions;
 * callers release their own registrations and subscriptions, while the application owns the Manager.
 *
 * @example
 * ```ts
 * // Given an injected agentManager:
 * const release = await agentManager.register({ id: 'reviewer', name: 'Reviewer', tools: [] });
 * try {
 *   console.log(await agentManager.getById('reviewer'));
 * } finally {
 *   await release();
 * }
 * ```
 */
export interface AgentManager extends AgentManagerApi {
    /**
     * Register a read-only definition for this plugin load without writing an Agent file.
     * Rejects an empty ID or an ID already present in the Store, including another registration.
     * The Store captures a copy and sets writable to false. Existing records are never replaced.
     * Cancellation before admission rejects; cancellation after admission withdraws the definition.
     * Successful admission and withdrawal publish the existing agent.added and agent.removed events.
     * @param agent - A complete definition with a stable, unique, nonempty ID.
     * @param signal - Cancels admission or withdraws this registration after admission.
     * @returns An idempotent release that withdraws only this registration. It does not delete saved data or Sessions.
     * @throws If the definition cannot be admitted or the registration is already cancelled.
     */
    register(agent: AgentData, signal?: AbortSignal): Promise<Cleanup>;
}

/**
 * Access application capabilities from a plugin through this.api.app. Select the named Service
 * for the operation you need and read its API doc for parameters and examples.
 * Borrowed services share the application's lifetime. Release only subscriptions and
 * mounted views and Manager contributions you create, from the owning lifecycle callback.
 */
export interface AiApp {
    /** The shared Summer application context supplied during assembly. */
    readonly applicationContext: ApplicationContext;
    /** Register translations and look up text in the application's language. */
    readonly i18n: I18n;
    /** Find and manage saved Agent definitions. */
    readonly agentManager: AgentManager;
    /** Manage Session records and trees, start, stop or resume Turns, and read execution history. */
    readonly sessionManager: SessionManager;
    /** Manage queued user messages and deliver them to Session Turns. */
    readonly sessionMessageInboxManager: SessionMessageInboxManager;
    /** Register Hooks around Agent execution. */
    readonly hookManager: HookManagerApi;
    /** Register transforms that change new messages before saving. */
    readonly messageTransformerManager: MessageTransformerManager;
    /** Manage plugin definitions for interpreting Turn interruptions and offering views and continuation actions. */
    readonly interruptionManager: InterruptionManager;
    /** Manage the projection rules that interpret Session events as Transcript nodes. */
    readonly transcriptProjectorManager: TranscriptProjectorManager;
    /** Create live Transcripts that project Session history and ongoing execution into displayable nodes. */
    readonly transcriptFactory: TranscriptFactory;
    /** Manage provider settings, model configurations and factories. */
    readonly modelProviderManager: ModelProviderManagerApi;
    /** Manage provider presets for settings pages. */
    readonly modelProviderTemplateManager: ModelProviderTemplateManagerApi;
    /** Register or find tools that Agents can call. */
    readonly toolManager: ToolManagerApi;
    /** Publish or subscribe to live application and Agent execution events. */
    readonly eventBus: EventBusApi;
    /** Register, find, and open application pages. */
    readonly panelViewManager: PanelViewManager;
    /** File access by absolute path. Use `vault:/…` inside the Vault and system absolute paths on desktop.
     * For paths relative to a Session's Workspace, use workspaceManager.getWorkspaceFileApi(workspaceId). */
    readonly files: FileApi;
    /** Read and save application-wide defaults. */
    readonly appDataManager: AppDataManager;
    /** Find, enable, reload, and configure installed plugins. */
    readonly pluginManager: PluginManager;
    /** Discover, read, and manage Skills. */
    readonly skillManager: SkillManager;
    /** Register messaging Bot Providers and find their Bots. */
    readonly botProviderManager: BotProviderManager;
    /** Configure MCP servers and access their remote tools. */
    readonly mcpManager: McpManager;
    /** Send HTTP requests and read complete or streamed responses. */
    readonly httpClient: HttpClient;
}

/**
 * The services of the AI application container. `aiApp` is the domain-service facade;
 * platform services such as `obsidianApp` are separate. Plugins declare service dependencies through inject.
 * Features add their own names, typed in their own packages.
 */
export interface AiServices {
    /** Borrowed Obsidian App. Registered only when supplied at application creation; never disposed by AI. */
    readonly obsidianApp: App;
    /** Native CodeMirror editor extensions, supplied by the Obsidian platform. */
    readonly obsidianEditorExtensions: ObsidianEditorExtensions;
    readonly aiApp: AiApp;
    readonly i18n: AiApp['i18n'];
    readonly appDataManager: AiApp['appDataManager'];
    /** Access files and convert absolute paths. Use workspaceManager for relative paths from a Session. */
    readonly files: AiApp['files'];
    readonly attachmentStore: AttachmentStore;
    readonly workspaceManager: WorkspaceManager;
    readonly markdownRenderer: MarkdownApi;
    readonly yaml: YamlApi;
    readonly httpClient: AiApp['httpClient'];
    readonly httpClients: HttpClients;
    /** Observe future application events. Query sessionManager for saved Session history. */
    readonly eventBus: AiApp['eventBus'];
    readonly agentManager: AiApp['agentManager'];
    readonly sessionManager: AiApp['sessionManager'];
    readonly sessionMessageInboxManager: AiApp['sessionMessageInboxManager'];
    readonly modelProviderManager: AiApp['modelProviderManager'];
    /** Provider presets available to settings pages. */
    readonly modelProviderTemplateManager: AiApp['modelProviderTemplateManager'];
    readonly pluginManager: AiApp['pluginManager'];
    readonly toolManager: AiApp['toolManager'];
    readonly hookManager: AiApp['hookManager'];
    readonly messageTransformerManager: AiApp['messageTransformerManager'];
    readonly interruptionManager: AiApp['interruptionManager'];
    readonly transcriptProjectorManager: AiApp['transcriptProjectorManager'];
    readonly transcriptFactory: AiApp['transcriptFactory'];
    readonly panelViewManager: AiApp['panelViewManager'];
    readonly settingsPanelService: SettingsPanelService;
    readonly mcpManager: AiApp['mcpManager'];
    readonly skillManager: AiApp['skillManager'];
    readonly botProviderManager: AiApp['botProviderManager'];
}

/**
 * Readable application settings. Missing or unreadable values use application defaults;
 * the persistence boundary retains their original data until explicitly changed.
 * Unknown fields and unavailable plugin references survive unrelated edits.
 */
export interface AppData {
    /** User-managed Skill directories. Omit for the initial AI skills folder. An empty list disables it. */
    readonly skillSources?: readonly SkillSource[];
    /** Preferred Agent when creating a Session without an explicit Agent; empty falls back to the available list. */
    readonly defaultAgentId: string;
    /** Preferred configured model and its reasoning settings. */
    readonly defaultModel?: {
        readonly ref: ModelRef;
        readonly reasoning?: ReasoningOptions;
    };
}

/** Synchronous immutable replacement; undefined declines the write. */
export type AppDataChange = (current: AppData) => AppData | undefined;

/**
 * Read and persist application settings, resolve data-folder paths, and observe successful saves.
 * Updates preserve unknown stored fields and publish only after persistence succeeds. Borrowers treat
 * returned settings as immutable and release their own subscriptions; the application owns this service.
 *
 * @example
 * ```ts
 * // Given an injected appDataManager:
 * const release = appDataManager.on('app.data.updated', (event) => console.log(event.current));
 * try {
 *   await appDataManager.update((current) => ({ ...current, defaultAgentId: 'reviewer' }));
 * } finally {
 *   release();
 * }
 * ```
 */
export interface AppDataManager {
    /** Read the current usable values. Reading does not persist defaults or discard opaque data. Treat it as immutable. */
    get(): AppData;
    /**
     * Resolve relative path parts under this application's initial data folder, without I/O.
     * Returns a `vault:/…` absolute path under the root selected at application creation.
     * @throws When a path is absolute or leaves the data folder.
     */
    path(...parts: readonly string[]): AbsolutePath;
    /** Observe successful writes. The returned function releases only this subscription. */
    on(eventName: AppDataUpdatedEvent['type'], listener: EventListener<AppDataUpdatedEvent>): () => void;
    /**
     * Transform the latest usable application settings synchronously.
     * Persist each supplied replacement, including equal values, while retaining opaque source data and unedited missing fields.
     * @param change - A synchronous immutable replacement; undefined skips the write. Must not perform I/O.
     * @returns Resolves after persistence and publication; rejects without publishing on failure.
     * @throws When the application has stopped accepting data writes.
     */
    update(change: AppDataChange): Promise<void>;
}

/** Published after application data is successfully saved and applied. */
export interface AppDataUpdatedEvent {
    readonly type: 'app.data.updated';
    /** Complete saved value, including unknown fields. Treat it as immutable; do not log credentials. */
    readonly current: AppData;
}

/** Shared application storage for imported attachments. */
export interface AttachmentStore {
    /** Save a copy of the bytes and return its `vault:/…` absolute path after writing succeeds. */
    save(bytes: Uint8Array, mediaType?: string, fileName?: string): Promise<AbsolutePath>;
}

/** A named entry in the Settings panel. Groups and items share the same ID namespace. */
export interface BaseItem {
    readonly id: string;
    readonly name: string;
    /** Optional Lucide icon name. */
    readonly icon?: string;
    readonly type?: string;
    /** Ascending order within the entry's section. Defaults to zero. */
    readonly order?: number;
}

/** A plugin-owned messaging endpoint. Configuration and platform state remain with its plugin. */
export interface Bot {
    readonly id: string;
    readonly botProviderId: string;
    /** Start receiving messages. Retain signal for connection-owned work; settle setup on cancellation. */
    connect(signal: AbortSignal): Promise<void>;
    /** Revoke delivery and release the connection; repeated calls are safe. Session work continues. */
    disconnect(): Promise<void>;
    /** Post application output to this endpoint. Complete after its dependent transport writes finish. */
    post(message: BotMessage): Promise<void>;
    /** Platform input notification. Does not await listeners; the Bot owns protocol acknowledgement. */
    on(eventName: BotMessageReceivedEvent['type'], listener: EventListener<BotMessageReceivedEvent>): () => void;
    /** Current Session binding; undefined when unbound. Read failures reject. No Session is created by this query. */
    getSessionId(): Promise<string | undefined>;
}

export interface BotAddedEvent {
    readonly type: 'bot.added';
    readonly botId: string;
}

/** A transport message whose identity supports idempotent delivery. */
export interface BotMessage {
    /** Bot-minted: stable across redeliveries and unique across conversations that may use one Session. */
    readonly id: string;
    /** Optional transport timestamp in milliseconds since the Unix epoch. */
    readonly timestamp?: number;
    /** Transport content in display order. */
    readonly parts: readonly BotMessagePart[];
}

/** Supported transport content; conversion to Core message parts happens at the Bot boundary. */
export type BotMessagePart = TextBotMessagePart | FileBotMessagePart | ImageBotMessagePart;

/** One inbound transport message. The Bot owns protocol acknowledgement. */
export interface BotMessageReceivedEvent {
    readonly type: 'bot.message.received';
    readonly message: BotMessage;
}

/** The plugin owns its Bot collection, construction, configuration and persistence. Queries do not connect. */
export interface BotProvider {
    readonly data: BotProviderData;
    list(): Promise<Bot[]>;
    getById(id: string): Promise<Bot | null>;
    /** Applied changes notify consumers to reread. updated revokes the old borrowed instance before rereading. */
    on<Type extends BotProviderEvent['type']>(eventName: Type, listener: EventListener<Extract<BotProviderEvent, {
        readonly type: Type;
    }>>): () => void;
}

export interface BotProviderData {
    readonly id: string;
    readonly name: string;
    readonly description?: string;
    readonly icon?: string;
}

export type BotProviderEvent = BotAddedEvent | BotUpdatedEvent | BotRemovedEvent;

/**
 * Register messaging Providers and borrow the Providers currently available to the application.
 * Provider plugins own Bot construction, configuration and persistence. Registration reads initial Bots
 * and manages connection use; removing a registration initiates cleanup without waiting for Session work.
 *
 * @example
 * ```ts
 * // Given an injected botProviderManager:
 * for (const provider of await botProviderManager.list()) {
 *   console.log(provider.data.id, await provider.list());
 * }
 * ```
 */
export interface BotProviderManager {
    /** Register a unique nonempty Provider ID and read its initial Bots. Cancellation withdraws this registration. */
    add(provider: BotProvider, signal?: AbortSignal): Promise<void>;
    /** Withdraw synchronously and initiate cleanup. Old cancellation cannot remove a replacement registration. */
    remove(id: string): void;
    /** Borrow currently registered Providers; an empty collection means none are registered. */
    list(): Promise<readonly BotProvider[]>;
    /** Borrow one Provider by its stable ID; return null when it is not registered. */
    getById(id: string): Promise<BotProvider | null>;
}

export interface BotRemovedEvent {
    readonly type: 'bot.removed';
    readonly botId: string;
}

export interface BotUpdatedEvent {
    readonly type: 'bot.updated';
    readonly botId: string;
}

/** An idempotent resource release. The caller awaits asynchronous cleanup and reports failures. */
export type Cleanup = () => void | Promise<void>;

/**
 * Read and write files and convert paths. Use a WorkspaceFileApi for relative input from a Session.
 * File results and change notifications use absolute paths.
 */
export interface FileApi {
    /** Observe changes from storage that publishes them. Both event paths use absolute paths. */
    on?<Type extends FileChangeEvent['type']>(eventName: Type, listener: EventListener<Extract<FileChangeEvent, {
        readonly type: Type;
    }>>): () => void;
    /** Look up a file or directory and return its absolute path with its spelling and symbolic link name preserved.
     * Missing targets return undefined. */
    getFile(path: FilePath): Promise<FileInfo | undefined>;
    /** Metadata only, without enumerating children. Missing paths return undefined. */
    stat(path: FilePath): Promise<FileStat | undefined>;
    /** Read UTF-8 text; reject when the resource cannot be read. */
    readText(path: FilePath): Promise<string>;
    /** Read binary contents; reject when the resource cannot be read. */
    read(path: FilePath): Promise<Uint8Array>;
    /** Create or replace UTF-8 text or bytes, creating missing parent directories. */
    write(path: FilePath, content: string | Uint8Array): Promise<void>;
    /**
     * Atomically transform the latest UTF-8 text. Undefined input means the file is
     * missing; undefined output leaves it unchanged. A thrown error writes nothing.
     * Creates missing parent directories only when the callback produces text.
     * Atomicity includes creation at this path; unrelated paths progress independently.
     */
    process(path: FilePath, change: (current: string | undefined) => string | undefined): Promise<void>;
    /** List all direct files and directories, including hidden entries and links with valid targets.
     * A missing or non-directory path fails. */
    list(path: FilePath): Promise<readonly FileInfo[]>;
    /** Move a file/directory, creating parents. An existing destination fails. */
    move(source: FilePath, destination: FilePath): Promise<void>;
    /** Permanently remove a file or directory, including all children. Missing paths are a no-op. */
    remove(path: FilePath): Promise<void>;
    /** Move a file/directory to trash. Never falls back to permanent deletion; missing paths are a no-op. */
    trash(path: FilePath): Promise<void>;
    /**
     * Append UTF-8 text or bytes to an existing file, without adding a newline.
     * Missing files and directories fail. Content writes at the same normalized
     * path are serialized; unrelated paths progress independently.
     */
    append(path: FilePath, content: string | Uint8Array): Promise<void>;
    /** Create a directory and missing parents. Existing directories, including the root, are a no-op. */
    mkdir(path: FilePath): Promise<void>;
    /**
     * Recursively copy a file or directory tree: files, binaries and empty folders,
     * leaving the source unchanged. Never overwrites: a missing source or an existing
     * destination fails. On failure, clean up only what this call created; if that
     * cleanup fails too, reject with an AggregateError carrying both errors.
     */
    copy(source: FilePath, destination: FilePath): Promise<void>;
    /**
     * Return the absolute path to pass to file operations or include in AI data and output.
     * Uses path strings only. Does not check whether the file exists.
     * @throws When the path has an unsupported form or leaves an explicit Vault root.
     */
    getAbsolutePath(path: FilePath): AbsolutePath;
    /**
     * Return the native address for the result of getAbsolutePath. Map Vault paths into the native Vault directory.
     * System paths also normalize parent segments. Do not store the result or show it to a model or user.
     * @throws When the path is unsupported or native filesystem access is unavailable.
     */
    getSystemPath(path: FilePath): SystemPath;
    /**
     * Return the Obsidian API address for a path inside the Vault. `vault:/a/b.md` returns `a/b.md`.
     * `vault:/` returns `/`.
     * Use the result only as an Obsidian API argument. Do not store it or show it to a model or user.
     * When you need to distinguish Vault paths, call getAbsolutePath and check for the `vault:/` prefix.
     * @throws When the path is unsupported or outside the Vault.
     */
    getObsidianPath(path: FilePath): ObsidianPath;
    /**
     * Convert an Obsidian Vault path such as `TFile.path` before including it in a message, completion, context, or tool result.
     * `a/b.md` returns `vault:/a/b.md`. `/` and the empty string denote the Vault root and return `vault:/`.
     * Always interprets the input from the Vault root, including on a WorkspaceFileApi.
     * @throws For any other input that starts with `/`, or for a drive prefix, UNC root, parent segment (`..`),
     * backslash, protocol prefix, or NUL character.
     */
    getAbsolutePathFromObsidianPath(obsidianPath: ObsidianPath): AbsolutePath;
}

/** A binary file transferred through a Bot. */
export interface FileBotMessagePart {
    /** File discriminator. */
    readonly type: 'file';
    /** Optional display filename. */
    readonly name?: string;
    /** Optional MIME type. */
    readonly mediaType?: string;
    /** A data URL or decoded in-memory binary content. */
    readonly data: string | ArrayBuffer;
}

export type FileChangeEvent = FileCreatedEvent | FileModifiedEvent | FileRemovedEvent | FileMovedEvent;

export interface FileCreatedEvent {
    readonly type: 'create';
    readonly path: AbsolutePath;
}

/** An existing file or directory. Its absolute path can be passed back to any file operation. */
export interface FileInfo {
    readonly path: AbsolutePath;
    readonly type: FileType;
    /** True for a symbolic link. Its type describes the target. */
    readonly isSymbolicLink?: boolean;
}

export interface FileModifiedEvent {
    readonly type: 'modify';
    readonly path: AbsolutePath;
}

export interface FileMovedEvent {
    readonly type: 'move';
    readonly path: AbsolutePath;
    readonly oldPath: AbsolutePath;
}

/**
 * A Vault absolute path, a desktop system absolute path, or a path relative to the bound workspace.
 * Desktop system paths can also point into the Vault. Relative paths throw when no workspace is bound.
 */
export type FilePath = string;

export interface FileRemovedEvent {
    readonly type: 'remove';
    readonly path: AbsolutePath;
}

/** Metadata only; omitted values are unknown, not zero. */
export interface FileStat {
    readonly type: FileType;
    /** File size in bytes, when available. */
    readonly size?: number;
    /** Modification time in Unix milliseconds, when available. */
    readonly mtime?: number;
}

export type FileType = 'file' | 'directory';

/** A navigation section. Opening a group selects its first item. */
export interface Group extends BaseItem {
    readonly type: 'group';
}

/**
 * Select borrowed HTTP clients for application requests. The last matching registration wins.
 * The application owns selection; each registering plugin owns its client and network activity.
 * Send requests through the shared httpClient service.
 *
 * @example
 * ```ts
 * const controller = new AbortController();
 * const client = {
 *   async request() {
 *     return { status: 200, headers: {}, body: new ArrayBuffer(0) };
 *   },
 *   async stream() {
 *     return { status: 200, headers: {}, body: null };
 *   },
 * };
 * const release = httpClients.installClient(client, () => false, controller.signal);
 * await release();
 * ```
 */
export interface HttpClients {
    /**
     * Select a client for both request and stream when matches returns true.
     * Match at call time; callbacks must be synchronous and must not send requests.
     * Aborting signal or calling the returned cleanup immediately withdraws this registration.
     * Withdrawal does not cancel borrowed clients or requests already assigned to them.
     * Rejects registration after application shutdown or cancellation.
     */
    installClient(client: HttpClient, matches: (request: HttpRequest) => boolean, signal: AbortSignal): Cleanup;
    /**
     * Override only stream access, leaving complete requests with the existing selection.
     * Used by the desktop streaming plugin. Cleanup restores the preceding selection.
     * The creator cancels its own requests after withdrawing the registration.
     */
    installStreamClient(client: HttpClient): Cleanup;
}

/**
 * Read the application's language and register typed translation dictionaries for independent modules.
 * English is the required fallback. Each registration returns a Localizer owned by its registering
 * feature; release that Localizer after its consumers, while the application owns the I18n service.
 *
 * @example
 * ```ts
 * // Given an injected i18n service:
 * const localizer = i18n.register('example', { en: { greeting: 'Hello' } });
 * try {
 *   console.log(localizer.get().greeting);
 * } finally {
 *   localizer.dispose();
 * }
 * ```
 */
export interface I18n {
    /** The implementation's canonical language, fixed for this instance. */
    readonly language: string;
    /**
     * Read a registered namespace's immutable translation snapshot for this application.
     * Returns undefined if the namespace is unavailable or the application has closed.
     */
    get<Name extends keyof I18nNamespaces>(namespace: Name): Readonly<I18nNamespaces[Name]> | undefined;
    /**
     * Register a module's translations and return its typed text lookup.
     * English is required. Matching uses the requested language, Chinese aliases, the base language, then English.
     * Registration exposes an immutable snapshot; text functions are retained without being executed.
     * Rejects duplicate namespaces, invalid dictionaries, or registration after application shutdown.
     * The registering owner releases the Localizer after its consumers; borrowers never dispose the service.
     */
    register<T extends Texts<T>>(namespace: string, translations: Translations<T>): Localizer<T>;
}

/** Dictionary types keyed by namespace. Features add entries through module augmentation. */
// Features declare their dictionaries through module augmentation.
export interface I18nNamespaces {
}

/** An image transferred through a Bot. */
export interface ImageBotMessagePart {
    /** Image discriminator. */
    readonly type: 'image';
    /** Optional display filename. */
    readonly name?: string;
    /** Optional MIME type. */
    readonly mediaType?: string;
    /** A data URL or decoded in-memory binary content. */
    readonly data: string | ArrayBuffer;
}

/** A plugin's load-scoped interpretation and optional response to persisted Turn interrupts. Absence leaves facts intact. */
export interface InterruptionDefinition<App = unknown> {
    /** Interrupt type interpreted by this contribution. */
    readonly type: string;
    /** Stable standard View; absent for waits that do not require user interaction. */
    readonly view?: ViewRendererConstructor<InterruptionViewProps<App>>;
    /** Optional Continue action, owned by this feature. It must commit its prerequisite facts and observe the registration signal. */
    continue?(sessionId: string, interruptions: readonly Interruption[], signal: AbortSignal): Promise<void>;
    /** Select the requests to present from one Session's unfinished Turn; a failure is isolated to that Session. */
    project?(requests: readonly Interruption[]): readonly Interruption[];
}

/** A definition became available for a previously unregistered request type. */
export interface InterruptionDefinitionAddedEvent {
    readonly type: 'interruption.definition.added';
    /** Request type used by this registration. */
    readonly interruptType: string;
    /** Definition now used to interpret requests of this type. */
    readonly current: InterruptionDefinition<AiApp>;
}

export type InterruptionDefinitionEvent = InterruptionDefinitionAddedEvent | InterruptionDefinitionUpdatedEvent | InterruptionDefinitionRemovedEvent;

/** The last effective definition was withdrawn. Saved requests remain available by Session ID. */
export interface InterruptionDefinitionRemovedEvent {
    readonly type: 'interruption.definition.removed';
    /** Request type used by this registration. */
    readonly interruptType: string;
}

/** The effective definition changed, including restoration of an earlier contribution. */
export interface InterruptionDefinitionUpdatedEvent {
    readonly type: 'interruption.definition.updated';
    /** Request type used by this registration. */
    readonly interruptType: string;
    /** Definition now used to interpret requests of this type. */
    readonly current: InterruptionDefinition<AiApp>;
}

/**
 * Register plugin definitions for displaying, projecting and continuing Turn interruptions.
 * Lookup uses the latest definition for a type; withdrawing it restores the preceding contribution.
 * Turns own requests and accepted answers. This service selects available interpretations and never
 * accepts answers or advances a Turn by itself.
 *
 * @example
 * ```ts
 * // Given an injected interruptionManager:
 * const ref = interruptionManager.register({ type: 'example.wait' });
 * try {
 *   console.log(interruptionManager.get('example.wait'));
 * } finally {
 *   interruptionManager.unregister(ref);
 * }
 * ```
 */
export interface InterruptionManager {
    /**
     * Register one contribution; the latest registration with this type becomes effective.
     * @param definition - A definition with a nonempty interruption type.
     * @param signal - Withdraws only this contribution on cancellation; an already aborted signal rejects admission.
     * @returns An independent ref used to withdraw this contribution.
     * @throws If the type is empty, admission is cancelled, or this service is disposed.
     */
    register(definition: InterruptionDefinition<AiApp>, signal?: AbortSignal): symbol;
    /** Withdraw only this ref, restoring a preceding definition if present. Unknown refs are harmless. */
    unregister(ref: symbol): void;
    /** Read the effective definition and its activation signal; undefined means no registration exists. */
    getRegistration(type: string): InterruptionRegistration | undefined;
    /** Read the effective definition for this type, or undefined when none is registered. */
    get(type: string): InterruptionDefinition<AiApp> | undefined;
    /** Read one effective definition per registered type. */
    list(): readonly InterruptionDefinition<AiApp>[];
    /** Return unresolved requests only when every pending type has a continuation handler; otherwise return an empty array. */
    listContinuable(interruptions: readonly Interruption[]): readonly Interruption[];
    /** Observe future effective-definition changes. The subscriber releases the returned subscription. */
    on<Type extends InterruptionDefinitionEvent['type']>(eventName: Type, listener: EventListener<Extract<InterruptionDefinitionEvent, {
        readonly type: Type;
    }>>): () => void;
}

/** The active definition and its lifetime. Bind feature work to this signal. */
export interface InterruptionRegistration {
    /** The definition effective for the current activation of this interruption type. */
    readonly definition: InterruptionDefinition<AiApp>;
    /** Aborted when this activation is replaced or withdrawn; restoring a contribution creates a fresh signal. */
    readonly signal: AbortSignal;
}

/** Borrowed scene inputs supplied to a plugin interruption View. */
export interface InterruptionViewProps<App = unknown> {
    /** Borrowed application environment bound by the scene. */
    readonly app: App;
    /** Root observed Session. */
    readonly sessionId: string;
    /** Whether response commands are unavailable. */
    readonly readOnly: boolean;
    /** Optional navigation command for a related Session. */
    readonly onViewSession?: (sessionId: string) => void;
    /** Request a fresh scene observation after an action. */
    readonly refresh: () => Promise<void>;
    /** Requests interpreted by this View. */
    readonly requests: readonly Interruption[];
}

/** A page that the Settings panel can mount in each consuming position. */
export interface Item extends BaseItem {
    readonly type: 'item';
    /** Omit to show the page in the top section. A missing group hides the page until the group is registered. */
    readonly groupId?: string;
    readonly renderer: ViewRendererConstructor<PanelViewProps>;
}

/** A module's registered texts. Borrowers read; the registering owner disposes. */
export interface Localizer<T extends object> {
    /** Read the selected immutable dictionary. Throws after this registration or application closes. */
    get(): Readonly<T>;
    /** Revoke only this registration. Idempotent; an old release cannot revoke a newer registration. */
    dispose(): void;
}

/** Package declaration for an XDB plugin. */
export interface Manifest {
    /** Stable plugin identity across updates. */
    readonly id: string;
    /** Default display name. */
    readonly name: string;
    readonly description?: string;
    readonly version: string;
    readonly authors?: readonly [
        {
            readonly name: string;
            readonly url?: string;
        }
    ];
    /** Supported OS selectors. Omit to allow all platforms. */
    readonly platforms?: readonly PlatformSelector[];
    /**
     * Display text keyed by a BCP 47 language tag accepted by `Intl.getCanonicalLocales`,
     * such as `en`, `zh-CN`, or `zh-TW`. Use hyphens between subtags. Lookup skips
     * invalid tags and blank values.
     * For each field, the app tries the exact locale, a Chinese locale alias (such as
     * `zh-HK` to `zh-TW`), the base language, then `en`. It uses the top-level manifest
     * text when no entry supplies that field.
     *
     * @example A fragment of `plugin.json`.
     * ```json
     * {
     *   "translations": {
     *     "fr": { "name": "Recherche web", "description": "Rechercher sur le Web." },
     *     "es-MX": { "name": "Búsqueda web" }
     *   }
     * }
     * ```
     */
    readonly translations?: Readonly<Record<string, {
        readonly name?: string;
        readonly description?: string;
    }>>;
}

/** Render Markdown into a DOM container supplied by the caller. */
export interface MarkdownApi {
    /**
     * Replace the container contents after Markdown renders successfully. Keep the signal active while using the result.
     * Aborting releases the render's resources and prevents a pending render from changing the container.
     * The caller owns the container. Abort a pending render before starting its replacement.
     * A completed render can stay active until the replacement succeeds.
     * @throws If rendering fails or the signal is aborted before rendering completes.
     */
    render(content: string, container: HTMLElement, signal: AbortSignal): Promise<void>;
}

/** A candidate and its accepted message share this node identity and content contract. */
export interface MessageNode extends TranscriptNode {
    readonly type: 'message';
    readonly payload: {
        readonly turnId: string;
        readonly modelRequestId?: string;
        readonly message: Message & {
            readonly id: string;
        };
        /** Identity of the accepted revision represented here; absent for an unaccepted candidate. */
        readonly eventId?: string;
        readonly streaming: boolean;
    };
}

/** Product preset for creating a Provider configuration and suggesting its models. */
export interface ModelProviderTemplate {
    /** Provider-owned initial settings. */
    readonly [key: string]: unknown;
    /** Stable installed template identity. */
    readonly id: string;
    /** User-visible provider name. */
    readonly name: string;
    /** User-visible description. */
    readonly description: string;
    /** Optional provider documentation link. */
    readonly doc?: string;
    /** Core provider implementation type. */
    readonly type: string;
    /** Suggested model definitions. */
    readonly models?: readonly ModelInfo[];
}

/** Manage settings presets independently of saved configurations and provider factories. */
export interface ModelProviderTemplateManagerApi {
    /** Register a preset and return its removal token. The latest registration for an ID wins. */
    register(template: ModelProviderTemplate): symbol;
    /** Remove one registration and restore the previous preset for its ID, if any. */
    unregister(token: symbol): void;
    /** List active presets in registration order. */
    list(): readonly ModelProviderTemplate[];
    /** Observe effective template changes by name. Call the returned function to unsubscribe. */
    on<T extends keyof ModelTemplateEventMap>(type: T, listener: EventListener<ModelTemplateEventMap[T]>): () => void;
}

/** A provider settings template became available. */
export interface ModelTemplateAddedEvent {
    /** Template event name used for subscription and narrowing. */
    readonly type: 'model.template.added';
    /** Stable ID of the affected template. */
    readonly templateId: string;
    /** Active template after this change. */
    readonly current: ModelProviderTemplate;
}

/** A change to the currently visible provider settings templates. */
export type ModelTemplateEvent = ModelTemplateAddedEvent | ModelTemplateUpdatedEvent | ModelTemplateRemovedEvent;

/** Template events indexed by subscription name. */
export type ModelTemplateEventMap = {
    [Event in ModelTemplateEvent as Event['type']]: Event;
};

/** No template remains for this ID. */
export interface ModelTemplateRemovedEvent {
    /** Template event name used for subscription and narrowing. */
    readonly type: 'model.template.removed';
    /** Stable ID of the affected template. */
    readonly templateId: string;
}

/** The effective template changed. Use current for the active definition. */
export interface ModelTemplateUpdatedEvent {
    /** Template event name used for subscription and narrowing. */
    readonly type: 'model.template.updated';
    /** Stable ID of the affected template. */
    readonly templateId: string;
    /** Active template after this change. */
    readonly current: ModelProviderTemplate;
}

/** Alternate Turn branches available for one node. */
export interface NodeBranches {
    /** Zero-based index of the selected branch in turnIds. */
    readonly index: number;
    /** Turn identities used by the owning Session's branch selection command. */
    readonly turnIds: readonly string[];
}

/**
 * Install native CodeMirror 6 extensions in current and future Obsidian note editors.
 * The platform owns the editors. Contributors own their requests, subscriptions and UI behavior.
 * Use the shared CodeMirror modules supplied by the plugin loader.
 *
 * @example
 * ```ts
 * const controller = new AbortController();
 * obsidianEditorExtensions.register([], controller.signal);
 * controller.abort();
 * ```
 */
export interface ObsidianEditorExtensions {
    /**
     * Register one independent contribution until its signal is cancelled.
     * Cancellation withdraws only this registration, including when the same Extension was registered twice.
     * Registration accepts the contribution synchronously; native reconfiguration is scheduled separately.
     * It does not wait for editor installation or the contributor's private work to finish.
     *
     * @param extension - Native CM6 configuration, including arrays of extensions.
     * @param signal - The contributing plugin's cancellation signal.
     * @throws If the signal is already cancelled or this service has been disposed.
     */
    register(extension: Extension, signal: AbortSignal): void;
}

/** A path for the Obsidian API, such as `TFile.path`. It is relative to the Vault root. The root is `/`. */
export type ObsidianPath = string;

/** iOS includes iPadOS; device shape does not affect plugin loading. */
export type OperatingSystem = 'windows' | 'linux' | 'macos' | 'android' | 'ios';

/** An operation offered by one mounted panel through its header or menu. */
export interface PanelAction {
    readonly id: string;
    readonly title: string;
    readonly icon?: string;
    readonly run: () => void | Promise<void>;
}

/** Title and operations supplied by the current panel mount. */
export interface PanelHeader {
    readonly title?: string;
    readonly actions?: readonly PanelAction[];
    /** Each array is one group of menu actions. */
    readonly menu?: readonly (readonly PanelAction[])[];
}

/** A registration in the Settings panel. */
export type PanelItem = Item | Group;

export type PanelOpenMode = 'current' | 'tab' | 'split' | 'panel';

/** A View registered for independent navigation in the workspace. */
export interface PanelView extends View<PanelViewProps> {
    readonly title?: string;
    readonly icon?: string;
}

/** A panel definition became available. */
export interface PanelViewAddedEvent {
    readonly type: 'panel.view.added';
    readonly view: PanelView;
}

/** Panel registrations, independent of individual mounts. */
export type PanelViewEvent = PanelViewAddedEvent | PanelViewRemovedEvent;

/** Registers Views that can open independently in the application's workspace. */
export interface PanelViewManager {
    /** Register a unique ID. Each successful registration has a new identity. */
    registerView(view: PanelView): void;
    /** Withdraw the registration. The registering service owns its resources. */
    unregisterView(viewId: string): void;
    /**
     * Read all current panel registrations.
     * Each registered ID appears once, regardless of how many times the panel is mounted.
     */
    getViews(): PanelView[];
    /** Read the stable panel registration for this ID. */
    getView(viewId: string): PanelView | undefined;
    /**
     * Open a registered panel in the selected workspace location and await navigation.
     * Defaults to a new tab. `panel` opens on the left.
     * @throws If the panel is unregistered, the workspace is unavailable, or navigation fails.
     */
    openView(viewId: string, params?: ViewParams, mode?: PanelOpenMode): Promise<void>;
    /** Observe registration changes. Call the returned function when the observation ends. */
    on<Type extends PanelViewEvent['type']>(eventName: Type, listener: EventListener<Extract<PanelViewEvent, {
        readonly type: Type;
    }>>): () => void;
}

/** A mounted View borrows its parameters and one association's lifetime. */
export interface PanelViewProps {
    readonly params: ViewParams;
    /** Replace parameters while this association is current; this does not promise a completed layout save. */
    readonly setParams: (params: ViewParams) => void;
    /** Ends on target, registration or application change; parameter updates keep the same signal. */
    readonly signal: AbortSignal;
    /** Replace this mount's header. Pass undefined to restore the registered title and default menu. */
    readonly setHeader?: (header?: PanelHeader) => void;
    /** Request closure of this mount. The position owns its release. */
    readonly close?: () => void | Promise<void>;
}

/** A panel definition was withdrawn. */
export interface PanelViewRemovedEvent {
    readonly type: 'panel.view.removed';
    readonly view: PanelView;
}

/** Manifest selectors, including device families and all future operating systems. */
export type PlatformSelector = 'all' | 'desktop' | 'mobile' | OperatingSystem;

// 生成器修正：源自 @obsidian-components/ai-api#Plugin
/**
 * Base class shared by the application and every plugin bundle.
 * Export a concrete subclass. Keep this package external in independently built plugins.
 * The application supplies the same Plugin value, so instanceof Plugin works across bundles.
 */
export abstract declare class Plugin<Inject extends readonly ServiceName[] = readonly [
]> implements ServiceHook {
    /** Required services, read before construction. Optional enhancements use api.getService. */
    static readonly inject: readonly ServiceName[];
    /**
     * Creates one plugin load. Synchronous initialization may run in a subclass constructor.
     * Start asynchronous initialization in onResolving and await work needed before this plugin is usable.
     * If construction throws, the author releases private resources acquired by that constructor.
     * The framework releases resources acquired through this load's API.
     */
    constructor(dependencies: Dependencies<Inject>, api: PluginContext);
    protected readonly dependencies: Dependencies<Inject>;
    protected readonly api: PluginContext;
    /** Standard Summer hook. The framework registers package Skills and CSS before calling it. */
    onResolving(_context: ApplicationContext): void | Promise<void>;
    /** Standard Summer hook. Both resolution hooks must finish before the instance is available. */
    onResolved(_context: ApplicationContext): void | Promise<void>;
    /** Releases this plugin's direct contributions and private work. Framework API cleanup is automatic. */
    onDisposing(_context: ApplicationContext): void | Promise<void>;
    /** Finishes private cleanup. Summer calls it even when onDisposing fails. */
    onDisposed(_context: ApplicationContext): void | Promise<void>;
    /**
     * Runs once after application startup and this load resolve. Late and restored loads also run.
     * Does not delay application startup, enable or disable. Failure reports a diagnostic without unloading.
     * Observe api.signal; the plugin owns work started here.
     */
    onApplicationReady(): void | Promise<void>;
}

/** A package appeared in the installed plugin list. Check current for its load status. */
export interface PluginAddedEvent {
    readonly type: 'plugin.added';
    readonly pluginName: string;
    readonly current: PluginInfo;
}

/** Application capabilities and resource ownership for one plugin load. */
export interface PluginContext extends PluginDataApi {
    /** Borrowed application capabilities. Do not dispose shared Managers. */
    readonly app: AiApp;
    /** The package declaration. Use its id for registration keys. */
    readonly manifest: Manifest;
    /** Cancels when this load or the application stops. Private work must observe it. */
    readonly signal: AbortSignal;
    /**
     * Replace this load's optional settings View, or withdraw it with undefined. The View becomes available only
     * after load succeeds. It borrows the standard Settings root. The mounted view releases its resources in unmount.
     * Internal React views share product Providers; independently bundled views own their React context.
     * Cancellation withdraws this capability automatically and rejects further changes, including from cleanup.
     * The Settings panel uses the manifest ID. If another entry owns that ID, open this form from plugin management.
     *
     * @deprecated Use `settingsPanelService` to register new Settings pages.
     */
    setSettingsView(renderer: ViewRendererConstructor<Record<string, never>> | undefined): void;
    /**
     * Register a service in the application container, owned by this plugin load, for use by other plugins.
     * Entities and contributions (tools, hooks, Agents) remain with their owning Manager. Naming is a convention,
     * not a required prefix or format. A service may inject
     * any registered name, including another plugin's; the container disposes it when that provider goes away and
     * resolves it again when the provider returns. Unload unregisters it, after the plugin's later registrations.
     * Rejects when the name is taken or the service fails to resolve; a failed service is still owned and removed.
     * Both onResolving and onResolved are awaited before the service is usable.
     * Loading cannot wait for a service that injects this plugin's unfinished service: the circular wait rejects.
     * Both onDisposing and onDisposed finish before release, while injected dependencies are still available.
     * Explicit plugin unload waits for accepted registrations and releases services acquired during cancellation.
     * Application shutdown cancels this load without draining its registrations or data requests.
     * The definition is owned by this load. Use unregisterService for explicit early withdrawal.
     */
    registerService<Name extends ServiceName, const Inject extends readonly ServiceName[] = [
    ]>(service: ServiceDefinition<Name, Inject>): Promise<void>;
    /** Withdraw only this load's captured definition. Idempotent, and allowed during shutdown. */
    unregisterService(name: ServiceName): Promise<void>;
    /** Read a resolved service by name; undefined while it is not resolved. */
    getService<Name extends ServiceName>(name: Name): Services[Name] | undefined;
}

/** JSON access for the current plugin load. Persisted data survives unloading and reloading. */
export interface PluginDataApi {
    /** Read a fresh value, or undefined when absent. New requests reject after this load is cancelled. */
    readData(): Promise<JsonValue | undefined>;
    /** Replace the entire value. Await dependent operations; explicit plugin unload waits for accepted I/O. */
    writeData(value: JsonValue): Promise<void>;
}

export type PluginEvent = PluginAddedEvent | PluginUpdatedEvent | PluginRemovedEvent;

/** Current installed metadata, saved enable preference, and load state. */
export interface PluginInfo {
    /** Stable plugin ID, also available as manifest.id. */
    readonly name: string;
    readonly manifest: Manifest;
    /** Location of the external package. Omitted for built-in plugins. */
    readonly path?: AbsolutePath;
    /** Saved enable preference. */
    readonly enabled: boolean;
    readonly status: PluginStatus;
    /** Last failure reported for the plugin, when available. */
    readonly error?: Error;
}

/**
 * Discover installed AI plugins, manage enable preferences, and read or replace saved plugin JSON.
 * Inspect the plugin Service for its documented settings. Use the manifest ID, without the
 * `plugin.` prefix, for Manager operations. Read existing data before saving and preserve unrelated fields.
 * To apply settings read on load, save the data, disable the plugin, then enable it.
 * Await controls for the same plugin in order.
 * Application shutdown refuses new controls and data requests. Accepted I/O still belongs to its caller.
 *
 * @see {@link @obsidian-components/ai-api!Plugin} for the plugin entry class.
 * @see {@link @obsidian-components/ai-api!PluginContext} for the API available to each load.
 *
 * ### Package files and entry
 *
 * Create each package in a direct child directory of `.agents/plugins/`:
 *
 * ```text
 * .agents/plugins/<folder>/
 *   plugin.json
 *   xdb-ai/main.js
 *   xdb-ai/styles.css   (optional)
 *   skills/            (optional)
 *   data.json          (saved plugin data)
 * ```
 *
 * Paths are relative to the application's configured file root, which is the vault root in Obsidian.
 * Use the `files` Service to write package files. This Manager's readData and writeData operate on saved plugin
 * JSON. Change enable preferences through enable and disable.
 *
 * The directory name only locates the package. Choose a unique lowercase kebab-case id and retain it across updates.
 * Use name and description for display text.
 * A minimal plugin.json is:
 *
 * ```json
 * {
 *   "id": "example",
 *   "name": "Example",
 *   "version": "1.0.0",
 *   "description": "Show a message in this plugin's Settings view."
 * }
 * ```
 *
 * The loader evaluates xdb-ai/main.js as JavaScript on each load. Default-export a concrete subclass of the shared
 * Plugin class: direct CommonJS code uses require('@obsidian-components/ai-api') and exports.default.
 * Do not export a load function or an entry factory. Packages containing only styles or Skills still provide an
 * empty Plugin subclass. A failed entry prevents the package from loading.
 * The JavaScript example below provides a Settings view without a build step.
 *
 * When bundling, keep @obsidian-components/ai-api external so the loader supplies the same Plugin class.
 * Only Plugin is a JavaScript value from that entry; other contracts are type imports. Bundle other dependencies,
 * such as React and UI components, unless the loader explicitly supplies them. CodeMirror extensions must also keep
 * @codemirror/state, @codemirror/view, @codemirror/autocomplete, @codemirror/commands and @codemirror/language external.
 * The loader supplies those shared modules. Other require calls need a desktop OS and native require support;
 * package dependencies resolve relative to the native entry path supplied by the file service.
 *
 * ### Styles and platforms
 *
 * Put custom CSS in xdb-ai/styles.css. The application applies it while the plugin is loaded and removes it on unload.
 * Disable and enable the plugin to apply changes to the file. Styles share the document with the application and other plugins, so scope classes
 * to your plugin, for example `.xdb--ExampleMessage` for the example package. Use the mounted container's ownerDocument
 * to create DOM elements for the correct window.
 *
 * Set platforms in plugin.json to restrict loading, for example `"platforms": ["desktop"]`.
 * Omit platforms to allow all platforms. A nonempty array accepts all, desktop, mobile, windows, linux, macos,
 * android and ios. Values are combined: desktop covers Windows, Linux and macOS; mobile covers Android and iOS,
 * including iPadOS. Platform compatibility does not guarantee that a particular native module is available.
 *
 * ### Dependencies and the plugin API
 *
 * Declare required Service names in static inject and read them through this.dependencies[name]. Missing required
 * Services keep the plugin unresolved; when a dependency disappears, its consumers are disposed and can be created
 * again when it returns. For optional capabilities, use this.api.getService(name); undefined means the Service is
 * not resolved, so skip only the behavior that needs it. Discover capabilities by name and description, then read
 * each Service's doc for its actual methods, inputs and release rules.
 *
 * A plugin is itself a Service named `plugin.<manifest.id>`. It may expose its own on(eventName, listener)
 * method directly. For a JavaScript plugin, describe the supported events, listener arguments and release rules
 * in static doc. Return an unsubscribe function and stop delivering events when this.api.signal aborts.
 * Subscribe to an existing domain Service instead when it already exposes the event.
 *
 * The base class supplies this.api for the current load: app borrows shared Managers, manifest contains the package
 * metadata, and signal cancels when the load ends. readData and writeData access this plugin's saved JSON, which
 * survives unloading and reloading. setSettingsView(renderer) supplies an optional Settings view; undefined withdraws it.
 * registerService registers additional capabilities owned by this load, and unregisterService withdraws them early.
 * The framework automatically releases Services registered through this API, editor extensions registered through
 * Settings, Skills sources and package CSS. Authors own their other direct registrations and work.
 *
 * ### Lifecycle and cleanup
 *
 * Override only the hooks needed by the plugin:
 *
 * | Hook | Purpose |
 * | --- | --- |
 * | constructor(dependencies, api) | Call super(dependencies, api), set fields and perform synchronous setup. |
 * | onResolving | Await initialization required before the plugin is usable. |
 * | onResolved | Finish setup after onResolving; both hooks finish before the instance is available. |
 * | onApplicationReady | Try optional setup once after application startup and this load resolve. |
 * | onDisposing | Withdraw direct registrations, stop timers, remove subscriptions and cancel private requests. |
 * | onDisposed | Finish cleanup; this hook also runs when onDisposing fails. |
 *
 * A constructor failure leaves no completed instance to dispose; release private resources before rethrowing.
 * Late enable, reload and dependency recovery create new instances with a new API and ready notification.
 * onApplicationReady does not delay startup, enable, reload or unload. Its failure reports a diagnostic without
 * unloading the plugin. Optional setup skipped because a Service is missing is retried only on the next load.
 *
 * Pass this.api.signal to operations that accept cancellation. After an await, call this.api.signal.throwIfAborted()
 * before starting further registrations or data changes that require the original load to remain active.
 * Keep the references or release callbacks returned by Services and follow their documented withdrawal rules.
 * Attempt every release, release only resources acquired by your plugin, and keep saved data during cleanup.
 * Do not dispose borrowed Managers or repeat framework-owned cleanup; the framework does not require super calls
 * in lifecycle hooks. For a release callback saved as this.release, onDisposing can await this.release?.().
 * Each Settings view owns the DOM and listeners it creates. Release them in unmount.
 *
 * ### Load and verify
 *
 * After writing a package, await enable(id) to load it. For an enabled plugin whose files changed,
 * await disable(id) before enabling it again. Await get(id) to inspect the resulting status.
 *
 * @example
 * ```ts
 * // Given an injected pluginManager and an example package written under .agents/plugins/example:
 * const release = pluginManager.on('plugin.updated', (event) => console.log(event));
 * try {
 *   await pluginManager.enable('example');
 *   console.log(await pluginManager.get('example'));
 *   await pluginManager.disable('example');
 * } finally {
 *   release();
 * }
 * ```
 * @example
 * ```js
 * // Save as .agents/plugins/example/xdb-ai/main.js with the plugin.json shown above.
 * const { Plugin } = require('@obsidian-components/ai-api');
 *
 * exports.default = class ExamplePlugin extends Plugin {
 *   onResolving() {
 *     this.api.setSettingsView(class {
 *       mount(container) {
 *         const message = container.ownerDocument.createElement('p');
 *         message.className = 'xdb--ExampleMessage';
 *         message.textContent = 'Example plugin is loaded.';
 *         container.append(message);
 *       }
 *     });
 *   }
 * };
 * ```
 */
export interface PluginManager {
    /** Read valid, uniquely named installed packages and their current load states. Discovery has no load side effects. */
    list(): Promise<readonly PluginInfo[]>;
    /** Read current information by manifest ID. Returns undefined when the plugin is absent. */
    get(id: string): Promise<PluginInfo | undefined>;
    /**
     * Persist the enable preference and start the latest package when needed.
     * Resolves after immediately available initialization, including when required Services are still missing.
     * An explicit call retries a failed load. Rejects when saving or this load attempt fails.
     */
    enable(id: string): Promise<void>;
    /**
     * Persist the disabled preference and release the current load and its registrations.
     * A previously admitted load can be disabled after its package disappears.
     * Resolves after cleanup. Rejects when saving or cleanup fails.
     */
    disable(id: string): Promise<void>;
    /** Disable an external plugin, then trash its package. If trash fails, the plugin stays disabled. */
    delete(id: string): Promise<void>;
    /** Read saved JSON for an installed plugin. Returns undefined when its data file is absent. */
    readData(id: string): Promise<JsonValue | undefined>;
    /** Replace the entire saved JSON value. Await saving before applying data in a dependent operation. */
    writeData(id: string, value: JsonValue): Promise<void>;
    /**
     * Observe changes made by the Manager and transitions of registered plugins.
     * Read list or get for external changes to package files. Release the subscription when finished.
     */
    on<Type extends PluginEvent['type']>(eventName: Type, listener: EventListener<Extract<PluginEvent, {
        readonly type: Type;
    }>>): () => void;
}

/** The package left the installed plugin list. */
export interface PluginRemovedEvent {
    readonly type: 'plugin.removed';
    readonly pluginName: string;
}

/**
 * Availability of the current plugin load.
 * A plugin waiting for dependencies starts automatically when its required Services become available.
 * A failed load requires an explicit enable call to retry.
 */
export type PluginStatus = 'loading' | 'loaded' | 'unloading' | 'unloaded' | 'waiting_for_dependencies' | 'load_failed';

/** Package state changed. Read current for load status and diagnostics. */
export interface PluginUpdatedEvent {
    readonly type: 'plugin.updated';
    readonly pluginName: string;
    readonly current: PluginInfo;
}

/**
 * Manage Sessions, branch history, and control Turn execution with product defaults and
 * Workspace selection. Deleting a Session also removes its owned files.
 * See {@link SessionManagerApi} for shared commands and queries.
 */
export interface SessionManager extends SessionManagerApi {
    /**
     * Preview the Agent, model, and reasoning settings for a new Session. Omit `agent` to follow the
     * app's default Agent, with the first available Agent as a fallback. Omit `model` to use the first
     * available choice from the Agent's model, the app's default model, and the model catalog.
     * Explicit selections must be available. Return the full Agent definition and the model settings.
     */
    resolveDefaults(agent?: string, model?: ModelRef): Promise<SessionConfig<AgentData>>;
}

/** Register and open Settings pages through the `settingsPanelService` service. */
export interface SettingsPanelService {
    /**
     * Register an item or group. IDs are unique across the full panel, regardless of group or source.
     * @throws If the ID is already registered, including by a legacy plugin settings page.
     */
    registerItem(item: PanelItem): void;
    /** Withdraw a registration made with registerItem. Withdrawing a group retains its item registrations. */
    unregisterItem(id: string): void;
    /** Return an ordered copy of the registrations, including items whose groups are unavailable. */
    getItems(): PanelItem[];
    /** Read the current registration by ID. Legacy plugin settings use their manifest ID. */
    getItemById(id: string): PanelItem | undefined;
    /**
     * Select an item, or the first item in a group, in a Settings tab in the main workspace.
     * Reuse an existing Settings tab there when available and await workspace navigation.
     * Rejects if the target is unavailable, the group is empty, or the workspace cannot open the view.
     */
    openItem(id: string): Promise<void>;
    /**
     * Observe added or removed registrations after the current snapshot has changed. Release the subscription when done.
     * A legacy plugin that replaces its renderer withdraws the old registration and adds the new one in one snapshot.
     */
    on<Type extends 'settings-panel.item.added' | 'settings-panel.item.removed'>(eventName: Type, listener: EventListener<{
        readonly type: Type;
        readonly item: PanelItem;
    }>): () => void;
}

/** An absolute directory containing immediate Skill subdirectories. */
export interface SkillSource extends AtraSkillSource {
    readonly path: AbsolutePath;
}

/** One execution Step within a Turn. */
export interface StepNode extends TranscriptNode {
    readonly type: 'step';
    readonly payload: {
        /** Step index within the parent Turn. */
        readonly index: number;
    };
}

/** A native filesystem path for Shell commands, subprocesses, and Node modules. Available on desktop only. */
export type SystemPath = string;

/** Plain text received from or sent to a Bot. */
export interface TextBotMessagePart {
    /** Text discriminator. */
    readonly type: 'text';
    /** The text content. */
    readonly content: string;
}

/** A translation contains strings, string-producing functions, and nested groups. */
export type Texts<T> = {
    readonly [Key in keyof T]: T[Key] extends string ? string : T[Key] extends (...args: never[]) => string ? T[Key] : T[Key] extends object ? Texts<T[Key]> : never;
};

/** A Session's event-driven, reconstructable transcript. It never advances Session execution. */
export interface Transcript {
    /** Projectors currently interpreting this transcript. */
    readonly projectors: readonly TranscriptProjector[];
    /** Latest projected nodes in display order, including in-progress content. */
    readonly nodes: readonly TranscriptNode[];
    /** Exclusive completed-content boundary, advanced after interpreting a Step or Turn ending. */
    readonly cursor: number;
    /** Observe projected nodes or a projection failure. Closing this Transcript ends delivery. */
    on<Type extends TranscriptEvent['type']>(eventName: Type, listener: EventListener<Extract<TranscriptEvent, {
        readonly type: Type;
    }>>): () => void;
    /** Release this observer's subscriptions. The Session continues independently. */
    close(): void;
}

export type TranscriptEvent = TranscriptUpdatedEvent | TranscriptFailedEvent;

/**
 * Create the Transcript of a Session. The Transcript follows the Session itself: it interprets the
 * Session's events when created and after every update, using the rules registered with the
 * transcriptProjectorManager, the model names of the modelProviderManager and the Session's live status.
 * It never advances the Session or saves anything.
 *
 * @example
 * ```ts
 * // Observe a Session by its ID:
 * const transcript = await transcriptFactory.create(sessionId);
 * const release = transcript.on('transcript.updated', ({ nodes }) => console.log(nodes.length));
 * try {
 *   console.log(transcript.nodes);
 * } finally {
 *   release();
 *   transcript.close();
 * }
 * ```
 */
export interface TranscriptFactory {
    /**
     * Create a Transcript that subscribes to this Session and projects it.
     *
     * @param sessionId - The observed Session identity; closing the Transcript never cancels or releases it.
     * @returns A Transcript owned by the caller, who releases its subscriptions with `close()`.
     * @throws If the Session's current events cannot be interpreted.
     */
    create(sessionId: string): Promise<Transcript>;
}

export interface TranscriptFailedEvent {
    readonly type: 'transcript.failed';
    /** The preceding nodes remain available. */
    readonly error: unknown;
}

/**
 * An interpreted entry and its ordered children. Narrow by type before reading the payload.
 * @see {@link _MessageNode | MessageNode} for message content and {@link StepNode} for a Step.
 */
export interface TranscriptNode {
    /** Stable source identity, unique among siblings of the same type; business relationships do not depend on encoded keys. */
    readonly key: string;
    /** Node type used to select a registered Node View. */
    readonly type: string;
    /** Producers must provide the payload contract for the node type, including built-in types. */
    readonly payload: unknown;
    /** Ordered nested nodes; does not imply ownership of their facts. */
    readonly children: readonly TranscriptNode[];
}

/** A synchronous interpretation rule; Transcript owns its cursor and nodes. Registered rules may serve several Transcripts. */
export interface TranscriptProjector {
    /** Lower values run first; equal values retain the supplied collection order. */
    readonly order: number;
    matches(cursor: number, events: readonly (EventData | MessageDelta)[], nodes: readonly TranscriptNode[]): boolean;
    /**
     * Return the complete tree, reusing unchanged subtrees without mutating borrowed inputs.
     * Persistent facts arrive in log order as a growing prefix; a refresh may repeat that prefix.
     * Ordinary interpretation starts at cursor; earlier facts remain available for queries.
     * The unfinished range may be interpreted again; accepted revisions retain their event identity.
     * A temporary delta is appended only for this call and interpreted without replaying facts.
     * Ordinary rules reuse completed Step content. Special rules may explicitly reinterpret their own historical outputs.
     * Turn metadata and contributed nodes may still change.
     * nodes is the preceding rule's output. Inputs are borrowed, not historical snapshots.
     */
    project(cursor: number, events: readonly (EventData | MessageDelta)[], nodes: readonly TranscriptNode[]): readonly TranscriptNode[];
}

/**
 * Register rules that interpret Session events as transcript nodes.
 * Consumers supply these rules to a Transcript; order determines execution priority.
 * Withdrawing a projector changes later interpretation without removing the recorded facts.
 *
 * @example
 * ```ts
 * // Given an injected transcriptProjectorManager service:
 * const release = transcriptProjectorManager.on('transcript.projectors.change', (event) => console.log(event.projectors));
 * try {
 *   console.log(transcriptProjectorManager.list());
 * } finally {
 *   release();
 * }
 * ```
 */
export interface TranscriptProjectorManager {
    /** Register one rule; each call returns an independent ref. */
    register(projector: TranscriptProjector): symbol;
    /** Withdraw this ref; earlier interpretations remain available. */
    unregister(ref: symbol): void;
    /** Read enabled rules in registration order. */
    list(): readonly TranscriptProjector[];
    /** Observe collection changes. The observing scenario owns the returned release. */
    on(eventName: TranscriptProjectorsChangeEvent['type'], listener: EventListener<TranscriptProjectorsChangeEvent>): () => void;
}

/** Published after registering or releasing a projector; consumers reread the application's projector collection. */
export interface TranscriptProjectorsChangeEvent {
    readonly type: 'transcript.projectors.change';
    readonly projectors: readonly TranscriptProjector[];
}

export interface TranscriptUpdatedEvent {
    readonly type: 'transcript.updated';
    readonly nodes: readonly TranscriptNode[];
}

/** English is the system fallback. Other languages must follow the same text contract. */
export type Translations<T extends Texts<T>> = {
    readonly en: T;
} & Readonly<Record<string, NoInfer<T>>>;

/** A View that can be mounted independently at each position that uses it. */
export interface View<Props extends object = never> {
    readonly id: string;
    readonly order?: number;
    readonly renderer: ViewRendererConstructor<Props>;
}

/** Parameters owned by one consuming position. Plugin-specific meaning remains with its View. */
export type ViewParams = Readonly<Record<string, JsonValue>>;

/** Render one View instance. Each mount owns its content and resources. */
export interface ViewRenderer<Props = unknown> {
    /** Render into the container synchronously. */
    mount(container: HTMLElement, props: Props): void | undefined;
    /** Apply new props. If omitted, the mounted content stays as it is. */
    update?(props: Props): void | undefined;
    /** Release the resources that this mount created. This can run after mount throws. */
    unmount?(): void | Promise<void>;
}

/** Constructs a renderer for one mount. */
export type ViewRendererConstructor<Props = unknown> = new () => ViewRenderer<Props>;

/** A working directory was registered. */
export interface WorkspaceAddedEvent {
    readonly type: 'workspace.added';
    readonly workspaceId: string;
}

export interface WorkspaceData {
    readonly id: string;
    readonly name: string;
    /** Working directory fixed at creation. */
    readonly path: AbsolutePath;
    /** Default Agent for new Conversation drafts in this workspace. */
    readonly defaultAgentId?: string;
}

/** Notifications after Workspace changes. */
export type WorkspaceEvent = WorkspaceAddedEvent | WorkspaceRemovedEvent | WorkspaceUpdatedEvent | WorkspacesChangedEvent;

/**
 * Access files with absolute paths or paths relative to one registered workspace.
 * Use this for Session input. Relative paths can leave the Vault on desktop and fail on Vault-only devices.
 * Returned paths and change notifications use the same absolute paths as FileApi.
 * getAbsolutePathFromObsidianPath always starts at the Vault root.
 */
export type WorkspaceFileApi = FileApi;

/** Register working directories and provide access to application file paths. */
export interface WorkspaceManager {
    /**
     * Access files relative to the registered workspace. Pass undefined for the Vault workspace.
     * Paths can be interpreted while the directory is offline. File operations report access failures.
     * @throws When the workspace ID is unknown.
     */
    getWorkspaceFileApi(workspaceId: string | undefined): WorkspaceFileApi;
    /** All registrations, including offline directories. The first entry is the Vault. */
    getWorkspaces(): readonly WorkspaceData[];
    /** Look up a registration, including offline directories. An omitted ID selects the open Vault. */
    getById(id?: string): Promise<WorkspaceData | null>;
    /** Check whether the registered directory is accessible on this device. */
    isAvailable(id?: string): Promise<boolean>;
    /** Register an existing directory. Reuses its registration if the optional name agrees. */
    create(data: {
        readonly id?: string;
        readonly path: string;
        readonly name?: string;
        readonly defaultAgentId?: string;
    }): Promise<WorkspaceData>;
    /** Update the name and default Agent. The directory and ID stay fixed. */
    update(workspace: WorkspaceData): Promise<void>;
    /** Remove a registration. Missing registrations succeed. The default Vault cannot be removed. */
    delete(id: string): Promise<void>;
    /** Order all registered workspaces other than the fixed first Vault entry by ID. */
    reorder(ids: readonly string[]): Promise<void>;
    /** Observe a committed change. workspaces.changed fires once after each successful mutation. */
    on<Type extends WorkspaceEvent['type']>(eventName: Type, listener: EventListener<Extract<WorkspaceEvent, {
        readonly type: Type;
    }>>): () => void;
}

/** A registration was removed. The directory remains on disk. */
export interface WorkspaceRemovedEvent {
    readonly type: 'workspace.removed';
    readonly workspaceId: string;
}

/** Workspace settings were saved. Read them by ID. */
export interface WorkspaceUpdatedEvent {
    readonly type: 'workspace.updated';
    readonly workspaceId: string;
}

/** Reload the ordered collection after a mutation, including a reorder. */
export interface WorkspacesChangedEvent {
    readonly type: 'workspaces.changed';
}

/** Convert between YAML text and data. */
export interface YamlApi {
    /** Parse YAML text. The caller validates the result against its data format. */
    parse(content: string): unknown;
    /** Serialize a JSON-compatible value as YAML. */
    stringify(value: JsonValue): string;
}
