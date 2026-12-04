# 类型契约索引

> 由 `scripts/snapshot-api.mjs` 生成（2026-12-04 抓取），请勿手改。按文档 ID 在 `vendor/ai-api/index.d.ts` 里 grep 符号名即可看到完整声明与注释。

## @atra/skill（6）

| 符号 | 说明 | 文档 ID |
| --- | --- | --- |
| Skill | A discovered Skill and the file containing its instructions | `@atra/skill#Skill` |
| SkillAddedEvent | A Skill appeared in the loaded catalog | `@atra/skill#SkillAddedEvent` |
| SkillEvent |  | `@atra/skill#SkillEvent` |
| SkillManager | Discover reusable Skill instructions, inspect the loaded catalog, and edit definitions through the configured source. Reload keeps the last successful catalog on failure. Creation and removal require source support; source notifications refresh the catalog, so reads may briefly retain the previous definitions. The application owns initial loading and disposal; callers release their own subscriptions | `@atra/skill#SkillManager` |
| SkillRemovedEvent | The path left the loaded catalog | `@atra/skill#SkillRemovedEvent` |
| SkillUpdatedEvent | A Skill changed at this path. Read current for the loaded definition | `@atra/skill#SkillUpdatedEvent` |

## @atra/mcp（12）

| 符号 | 说明 | 文档 ID |
| --- | --- | --- |
| McpCallResult |  | `@atra/mcp#McpCallResult` |
| McpContent |  | `@atra/mcp#McpContent` |
| McpManager | Add, update, remove, and look up configured Model Context Protocol (MCP) servers | `@atra/mcp#McpManager` |
| McpServer |  | `@atra/mcp#McpServer` |
| McpServerAddedEvent | An MCP server was added. Read its configuration by serverId | `@atra/mcp#McpServerAddedEvent` |
| McpServerData |  | `@atra/mcp#McpServerData` |
| McpServerEvent |  | `@atra/mcp#McpServerEvent` |
| McpServerRemovedEvent | The server left the configured server list | `@atra/mcp#McpServerRemovedEvent` |
| McpServerStatus |  | `@atra/mcp#McpServerStatus` |
| McpServerUpdatedEvent | The saved declaration or live connection changed; re-read the current server by identity | `@atra/mcp#McpServerUpdatedEvent` |
| McpToolDescriptor |  | `@atra/mcp#McpToolDescriptor` |
| McpToolPage |  | `@atra/mcp#McpToolPage` |

## @atra/extension-todo（3）

| 符号 | 说明 | 文档 ID |
| --- | --- | --- |
| TaskItem |  | `@atra/extension-todo#TaskItem` |
| TaskStatus |  | `@atra/extension-todo#TaskStatus` |
| TaskUpdatedEvent | Full saved task list for this Session branch. Match toolCallId to the todo_write call in the same Turn | `@atra/extension-todo#TaskUpdatedEvent` |

## @atra/api（159）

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
| EventBusApi | Publish and subscribe to live application and Agent execution events, or wait for the next matching event | `@atra/api#EventBusApi` |
| EventData | An immutable record of a fact that occurred in a Session; durable facts form an append-only log | `@atra/api#EventData` |
| EventListener | A message observer; asynchronous work does not block later publisher work, and failure does not undo admitted facts | `@atra/api#EventListener` |
| EventMessage | An extensible publisher-defined message; its publisher interprets fields and admission rules | `@atra/api#EventMessage` |
| FileDataPart | File content prepared for one Context read. Projection produces it from a FilePart reference; it is never saved as a message fact, so accepted history keeps durable references only | `@atra/api#FileDataPart` |
| FilePart |  | `@atra/api#FilePart` |
| FinishReason | Provider-reported reason why generation ended | `@atra/api#FinishReason` |
| HookManagerApi | Register ordered Agent execution Hooks around Turns, Steps, model requests, and tool calls | `@atra/api#HookManagerApi` |
| HttpClient | Send HTTP or HTTPS requests through the application's selected transport | `@atra/api#HttpClient` |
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
| MessageTransformerManager | Register ordered transforms that append, prepend, or replace content on matching newly created messages | `@atra/api#MessageTransformerManager` |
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
| ModelProviderManagerApi | Manage saved provider and model settings, register factories, and create provider and model clients | `@atra/api#ModelProviderManagerApi` |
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
| SessionMessageInboxManager | Manage queued user messages, observe Inbox changes, and deliver messages to Turns | `@atra/api#SessionMessageInboxManager` |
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
| ToolManagerApi | Register, remove, and look up Agent Tools, and observe registration changes | `@atra/api#ToolManagerApi` |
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

## @obsidian-components/summer（Summer 容器）（16）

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

## @obsidian-components/ai-ui（对话视图 UI）（14）

| 符号 | 说明 | 文档 ID |
| --- | --- | --- |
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

## @obsidian-components/ai-internal-plugins（内置功能插件）（96）

| 符号 | 说明 | 文档 ID |
| --- | --- | --- |
| AskUserEvent | Saved askUser requests and accepted answers | `@obsidian-components/ai-internal-plugins#AskUserEvent` |
| AskUserPlugin | Provides the ask_user Agent Tool to ask the user questions and wait for answers | `@obsidian-components/ai-internal-plugins#AskUserPlugin` |
| BashToolSettingsData | Provides the bash Agent Tool to run shell commands on desktop. Configure the shell and command timeouts | `@obsidian-components/ai-internal-plugins#BashToolSettingsData` |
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
| ComposerEditorViewService | Register Conversation editor controls and CodeMirror extensions | `@obsidian-components/ai-internal-plugins#ComposerEditorViewService` |
| ComposerFooterItemChangedEvent |  | `@obsidian-components/ai-internal-plugins#ComposerFooterItemChangedEvent` |
| ComposerHeaderItemChangedEvent |  | `@obsidian-components/ai-internal-plugins#ComposerHeaderItemChangedEvent` |
| ComposerViewEvent |  | `@obsidian-components/ai-internal-plugins#ComposerViewEvent` |
| ComposerViewProps | The input of a contribution to the Conversation's Composer | `@obsidian-components/ai-internal-plugins#ComposerViewProps` |
| ComposerViewService | Register ordered controls in the Composer header or Composer footer | `@obsidian-components/ai-internal-plugins#ComposerViewService` |
| ContextUsageService | Estimate model request input tokens and read provider usage for a Session | `@obsidian-components/ai-internal-plugins#ContextUsageService` |
| ConversationSessionData | Session fields read and updated through a Conversation | `@obsidian-components/ai-internal-plugins#ConversationSessionData` |
| ConversationSessionDataProps |  | `@obsidian-components/ai-internal-plugins#ConversationSessionDataProps` |
| ConversationViewProps | Input for a registered Conversation block | `@obsidian-components/ai-internal-plugins#ConversationViewProps` |
| ConversationViewService | Open Sessions and register ordered blocks in the Conversation panel | `@obsidian-components/ai-internal-plugins#ConversationViewService` |
| EditorContextSettings | Adds the active Obsidian note or selected text to message drafts. Configure the default or toggle a draft with /Context | `@obsidian-components/ai-internal-plugins#EditorContextSettings` |
| EditorExtension | Build a CodeMirror extension for the current editing area | `@obsidian-components/ai-internal-plugins#EditorExtension` |
| FileAddedEvent | A file tool created a file or moved one to this absolute path | `@obsidian-components/ai-internal-plugins#FileAddedEvent` |
| FileEvent | Saved file tool mutations. A move records both paths. File system watchers are separate | `@obsidian-components/ai-internal-plugins#FileEvent` |
| FileRemovedEvent | A file tool removed a file or moved it away from this path | `@obsidian-components/ai-internal-plugins#FileRemovedEvent` |
| FileUpdatedEvent | A file tool changed this file | `@obsidian-components/ai-internal-plugins#FileUpdatedEvent` |
| FileWriteToolsPlugin | Provides Agent Tools to write, edit, move, and delete workspace files. Use files for programmatic changes | `@obsidian-components/ai-internal-plugins#FileWriteToolsPlugin` |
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
| JobManager | Schedule one-time or recurring instructions for Agent Sessions | `@obsidian-components/ai-internal-plugins#JobManager` |
| JobRemovedEvent | A Job was removed. Already admitted executions can continue | `@obsidian-components/ai-internal-plugins#JobRemovedEvent` |
| JobUpdatedEvent | An existing Job was saved | `@obsidian-components/ai-internal-plugins#JobUpdatedEvent` |
| JobsResetEvent | The Jobs store was reset. Reload the collection | `@obsidian-components/ai-internal-plugins#JobsResetEvent` |
| MobileConnectionSettings | Helps model connections that fail on mobile. Select which existing model connections use Obsidian networking | `@obsidian-components/ai-internal-plugins#MobileConnectionSettings` |
| NodeActionAddedEvent |  | `@obsidian-components/ai-internal-plugins#NodeActionAddedEvent` |
| NodeActionDefinition |  | `@obsidian-components/ai-internal-plugins#NodeActionDefinition` |
| NodeActionEvent |  | `@obsidian-components/ai-internal-plugins#NodeActionEvent` |
| NodeActionRemovedEvent |  | `@obsidian-components/ai-internal-plugins#NodeActionRemovedEvent` |
| NodeActionUpdatedEvent |  | `@obsidian-components/ai-internal-plugins#NodeActionUpdatedEvent` |
| NodeViewDefinition |  | `@obsidian-components/ai-internal-plugins#NodeViewDefinition` |
| NodeViewProps |  | `@obsidian-components/ai-internal-plugins#NodeViewProps` |
| QuestionAnswerData | Distinct answers for one question. Single-choice questions accept exactly one answer | `@obsidian-components/ai-internal-plugins#QuestionAnswerData` |
| QuestionRequestData | One ask_user question. An empty options list allows free text only | `@obsidian-components/ai-internal-plugins#QuestionRequestData` |
| SessionCompactionPlugin | Summarizes earlier messages in long conversations. Configure when to summarize, which model to use, and what the summary should cover | `@obsidian-components/ai-internal-plugins#SessionCompactionPlugin` |
| SessionCompactionSettings | Configure automatic summaries for long conversations. Save this JSON using pluginManager with the manifest name `session-compaction`, then reload the enabled plugin to apply it. Read and preserve existing settings before replacing the JSON | `@obsidian-components/ai-internal-plugins#SessionCompactionSettings` |
| SessionListViewService | Open the Session List panel or mount the list in a DOM container. Extend it with ordered items such as banners, buttons, and links | `@obsidian-components/ai-internal-plugins#SessionListViewService` |
| SessionState | Read-only observation owned by a mounted Conversation | `@obsidian-components/ai-internal-plugins#SessionState` |
| SessionToolApprovalService | Manage tool permission modes and handlers. Request, list, and resolve tool approvals in a Session | `@obsidian-components/ai-internal-plugins#SessionToolApprovalService` |
| TitleSettings | Generates titles for new conversations. Configure the title model, prompt, and fallback length | `@obsidian-components/ai-internal-plugins#TitleSettings` |
| TodoPlugin | Provides the todo_write Agent Tool to track Session tasks and show progress in the conversation | `@obsidian-components/ai-internal-plugins#TodoPlugin` |
| ToolApprovalDecision | Allow or reject the proposed call. Approval does not guarantee execution | `@obsidian-components/ai-internal-plugins#ToolApprovalDecision` |
| ToolApprovalEvent | Saved toolApproval requests and accepted decisions | `@obsidian-components/ai-internal-plugins#ToolApprovalEvent` |
| ToolApprovalPlugin | Asks the user to approve tool calls when a Session requires approval. Set the default for new Sessions in plugin settings | `@obsidian-components/ai-internal-plugins#ToolApprovalPlugin` |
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
| WebSearchProviderManager | Register and list providers for the web_search and web_fetch Agent Tools | `@obsidian-components/ai-internal-plugins#WebSearchProviderManager` |
| WebSearchProviderRemovedEvent | A provider registration was withdrawn | `@obsidian-components/ai-internal-plugins#WebSearchProviderRemovedEvent` |
| WebSearchRequest | One search for public web pages | `@obsidian-components/ai-internal-plugins#WebSearchRequest` |

## @obsidian-components/xdb-api（.xdb 数据库）（56）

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
| DatabaseManager | Open an existing .xdb file by its vault-relative path to query and edit a database programmatically | `@obsidian-components/xdb-api#DatabaseManager` |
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

## @obsidian-components/ai-api（插件直接引用的契约）（110）

| 符号 | 说明 | 文档 ID |
| --- | --- | --- |
| AbsolutePath | `vault:/…` inside the Vault, or a system absolute path outside it. Each location has one spelling | `@obsidian-components/ai-api#AbsolutePath` |
| AgentManager | Create, query, update, and delete saved Agent definitions with reusable instructions, tool choices, and defaults | `@obsidian-components/ai-api#AgentManager` |
| AiApp | Access the AI application APIs from a plugin. Use the named Service for each capability to read its API | `@obsidian-components/ai-api#AiApp` |
| AiServices | The services of the AI application container. `aiApp` is the domain-service facade; platform services such as `obsidianApp` are separate. Plugins declare service dependencies through inject. Features add their own names, typed in their own packages | `@obsidian-components/ai-api#AiServices` |
| AppData | Readable application settings. Missing or unreadable values use application defaults; the persistence boundary retains their original data until explicitly changed. Unknown fields and unavailable plugin references survive unrelated edits | `@obsidian-components/ai-api#AppData` |
| AppDataChange | Synchronous immutable replacement; undefined declines the write | `@obsidian-components/ai-api#AppDataChange` |
| AppDataManager | Read and persist application-wide settings such as the default Agent, default model selection, and tool permission mode | `@obsidian-components/ai-api#AppDataManager` |
| AppDataUpdatedEvent | Published after application data is successfully saved and applied | `@obsidian-components/ai-api#AppDataUpdatedEvent` |
| AttachmentStore | Save imported bytes in shared application attachment storage and return an absolute path | `@obsidian-components/ai-api#AttachmentStore` |
| Bot | A plugin-owned messaging endpoint. Configuration and platform state remain with its plugin | `@obsidian-components/ai-api#Bot` |
| BotAddedEvent |  | `@obsidian-components/ai-api#BotAddedEvent` |
| BotMessage | A transport message whose identity supports idempotent delivery | `@obsidian-components/ai-api#BotMessage` |
| BotMessagePart | Supported transport content; conversion to Core message parts happens at the Bot boundary | `@obsidian-components/ai-api#BotMessagePart` |
| BotMessageReceivedEvent | One inbound transport message. The Bot owns protocol acknowledgement | `@obsidian-components/ai-api#BotMessageReceivedEvent` |
| BotProvider | The plugin owns its Bot collection, construction, configuration and persistence. Queries do not connect | `@obsidian-components/ai-api#BotProvider` |
| BotProviderData |  | `@obsidian-components/ai-api#BotProviderData` |
| BotProviderEvent |  | `@obsidian-components/ai-api#BotProviderEvent` |
| BotProviderManager | Register and query messaging Bot Providers that connect external chats to Agent Sessions | `@obsidian-components/ai-api#BotProviderManager` |
| BotRemovedEvent |  | `@obsidian-components/ai-api#BotRemovedEvent` |
| BotUpdatedEvent |  | `@obsidian-components/ai-api#BotUpdatedEvent` |
| Cleanup | An idempotent resource release. The caller awaits asynchronous cleanup and reports failures | `@obsidian-components/ai-api#Cleanup` |
| FileApi | Access files by absolute path. Use workspaceManager for paths relative to a Session workspace | `@obsidian-components/ai-api#FileApi` |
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
| HttpClients | Install an HTTP transport for matching requests or override streaming transport only | `@obsidian-components/ai-api#HttpClients` |
| I18n | Register translation dictionaries for a module or plugin and look up text through its Localizer | `@obsidian-components/ai-api#I18n` |
| I18nNamespaces | Dictionary types keyed by namespace. Features add entries through module augmentation | `@obsidian-components/ai-api#I18nNamespaces` |
| ImageBotMessagePart | An image transferred through a Bot | `@obsidian-components/ai-api#ImageBotMessagePart` |
| InterruptionDefinition | A plugin's load-scoped interpretation and optional response to persisted Turn interrupts. Absence leaves facts intact | `@obsidian-components/ai-api#InterruptionDefinition` |
| InterruptionDefinitionAddedEvent | A definition became available for a previously unregistered request type | `@obsidian-components/ai-api#InterruptionDefinitionAddedEvent` |
| InterruptionDefinitionEvent |  | `@obsidian-components/ai-api#InterruptionDefinitionEvent` |
| InterruptionDefinitionRemovedEvent | The last effective definition was withdrawn. Saved requests remain available by Session ID | `@obsidian-components/ai-api#InterruptionDefinitionRemovedEvent` |
| InterruptionDefinitionUpdatedEvent | The effective definition changed, including restoration of an earlier contribution | `@obsidian-components/ai-api#InterruptionDefinitionUpdatedEvent` |
| InterruptionManager | Register definitions for displaying, projecting, and continuing Turn interruptions such as tool approvals and user questions | `@obsidian-components/ai-api#InterruptionManager` |
| InterruptionRegistration | The active definition and its lifetime. Bind feature work to this signal | `@obsidian-components/ai-api#InterruptionRegistration` |
| InterruptionViewProps | Borrowed scene inputs supplied to a plugin interruption View | `@obsidian-components/ai-api#InterruptionViewProps` |
| Localizer | A module's registered texts. Borrowers read; the registering owner disposes | `@obsidian-components/ai-api#Localizer` |
| MarkdownApi | Render Markdown into a DOM container. Available when the installation supplies a renderer | `@obsidian-components/ai-api#MarkdownApi` |
| MessageNode | A candidate and its accepted message share this node identity and content contract | `@obsidian-components/ai-api#MessageNode` |
| ModelProviderTemplate | Product preset for creating a Provider configuration and suggesting its models | `@obsidian-components/ai-api#ModelProviderTemplate` |
| ModelProviderTemplateManagerApi | Register and list presets for provider settings pages and observe template changes | `@obsidian-components/ai-api#ModelProviderTemplateManagerApi` |
| ModelTemplateAddedEvent | A provider settings template became available | `@obsidian-components/ai-api#ModelTemplateAddedEvent` |
| ModelTemplateEvent | A change to the currently visible provider settings templates | `@obsidian-components/ai-api#ModelTemplateEvent` |
| ModelTemplateEventMap | Template events indexed by subscription name | `@obsidian-components/ai-api#ModelTemplateEventMap` |
| ModelTemplateRemovedEvent | No template remains for this ID | `@obsidian-components/ai-api#ModelTemplateRemovedEvent` |
| ModelTemplateUpdatedEvent | The effective template changed. Use current for the active definition | `@obsidian-components/ai-api#ModelTemplateUpdatedEvent` |
| NodeBranches | Alternate Turn branches available for one node | `@obsidian-components/ai-api#NodeBranches` |
| ObsidianEditorExtensions | Install native CodeMirror 6 extensions in Obsidian note editors for features such as inline suggestions and selection actions | `@obsidian-components/ai-api#ObsidianEditorExtensions` |
| ObsidianPath | A path for the Obsidian API, such as `TFile.path`. It is relative to the Vault root. The root is `/` | `@obsidian-components/ai-api#ObsidianPath` |
| OperatingSystem | iOS includes iPadOS; device shape does not affect plugin loading | `@obsidian-components/ai-api#OperatingSystem` |
| PanelAction | An operation offered by one mounted panel through its header or menu | `@obsidian-components/ai-api#PanelAction` |
| PanelHeader | Title and operations supplied by the current panel mount | `@obsidian-components/ai-api#PanelHeader` |
| PanelOpenMode |  | `@obsidian-components/ai-api#PanelOpenMode` |
| PanelView | A View registered for independent navigation in the workspace | `@obsidian-components/ai-api#PanelView` |
| PanelViewAddedEvent | A panel definition became available | `@obsidian-components/ai-api#PanelViewAddedEvent` |
| PanelViewEvent | Panel registrations, independent of individual mounts | `@obsidian-components/ai-api#PanelViewEvent` |
| PanelViewManager | Register, look up, and open application pages by ID | `@obsidian-components/ai-api#PanelViewManager` |
| PanelViewProps | A mounted View borrows its parameters and one association's lifetime | `@obsidian-components/ai-api#PanelViewProps` |
| PanelViewRemovedEvent | A panel definition was withdrawn | `@obsidian-components/ai-api#PanelViewRemovedEvent` |
| PlatformSelector | Manifest selectors, including device families and all future operating systems | `@obsidian-components/ai-api#PlatformSelector` |
| Plugin | Base class shared by the application and every plugin bundle. Export a concrete subclass. Keep this package external in independently built plugins. The application supplies the same Plugin value, so instanceof Plugin works across bundles | `@obsidian-components/ai-api#Plugin` |
| PluginAddedEvent | A package appeared in the installed plugin list. Check current for its load status | `@obsidian-components/ai-api#PluginAddedEvent` |
| PluginContext | Application capabilities and resource ownership for one plugin load | `@obsidian-components/ai-api#PluginContext` |
| PluginDataApi | JSON access for the current plugin load. Persisted data survives unloading and reloading | `@obsidian-components/ai-api#PluginDataApi` |
| PluginEvent |  | `@obsidian-components/ai-api#PluginEvent` |
| PluginInfo | Current installed metadata, saved enable preference, and load state | `@obsidian-components/ai-api#PluginInfo` |
| PluginManager | Find installed plugins, check load status, and enable, disable, or delete them | `@obsidian-components/ai-api#PluginManager` |
| PluginManifest | Known Agent Plugins v1 metadata; readers retain additional fields. name is the stable package identity | `@obsidian-components/ai-api#PluginManifest` |
| PluginRemovedEvent | The package left the installed plugin list | `@obsidian-components/ai-api#PluginRemovedEvent` |
| PluginStatus | Availability of the current plugin load. A plugin waiting for dependencies starts automatically when its required Services become available. A failed load requires an explicit enable call to retry | `@obsidian-components/ai-api#PluginStatus` |
| PluginUpdatedEvent | Package state changed. Read current for load status and diagnostics | `@obsidian-components/ai-api#PluginUpdatedEvent` |
| SessionManager | Create, update, or delete Agent Sessions, fork a conversation branch, and read saved history | `@obsidian-components/ai-api#SessionManager` |
| Skill | A Skill and the absolute path of its instructions | `@obsidian-components/ai-api#Skill` |
| SkillManager | Discover and list Agent Skills, refresh the catalog, and observe Skill changes | `@obsidian-components/ai-api#SkillManager` |
| StepNode | One execution Step within a Turn | `@obsidian-components/ai-api#StepNode` |
| SystemPath | A native filesystem path for Shell commands, subprocesses, and Node modules. Available on desktop only | `@obsidian-components/ai-api#SystemPath` |
| TextBotMessagePart | Plain text received from or sent to a Bot | `@obsidian-components/ai-api#TextBotMessagePart` |
| Texts | A translation contains strings, string-producing functions, and nested groups | `@obsidian-components/ai-api#Texts` |
| Transcript | A Session's event-driven, reconstructable transcript. It never advances Session execution | `@obsidian-components/ai-api#Transcript` |
| TranscriptEvent |  | `@obsidian-components/ai-api#TranscriptEvent` |
| TranscriptFactory | Create the Transcript that follows a Session: it interprets the Session's events with the rules of transcriptProjectorManager and keeps up with every update | `@obsidian-components/ai-api#TranscriptFactory` |
| TranscriptFailedEvent |  | `@obsidian-components/ai-api#TranscriptFailedEvent` |
| TranscriptNode | An interpreted entry and its ordered children. Narrow by type before reading the payload | `@obsidian-components/ai-api#TranscriptNode` |
| TranscriptProjector | A synchronous interpretation rule; Transcript owns its cursor and nodes. Registered rules may serve several Transcripts | `@obsidian-components/ai-api#TranscriptProjector` |
| TranscriptProjectorManager | Register and observe rules that turn recorded Session events into Transcript nodes | `@obsidian-components/ai-api#TranscriptProjectorManager` |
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
| WorkspaceManager | Create, update, order, and remove workspaces. Use getWorkspaceFileApi for paths relative to a registered directory | `@obsidian-components/ai-api#WorkspaceManager` |
| WorkspaceRemovedEvent | A registration was removed. The directory remains on disk | `@obsidian-components/ai-api#WorkspaceRemovedEvent` |
| WorkspaceUpdatedEvent | Workspace settings were saved. Read them by ID | `@obsidian-components/ai-api#WorkspaceUpdatedEvent` |
| WorkspacesChangedEvent | Reload the ordered collection after a mutation, including a reorder | `@obsidian-components/ai-api#WorkspacesChangedEvent` |
| XdbPluginExtension | XDB metadata shared by plugin authors and the loading boundary | `@obsidian-components/ai-api#XdbPluginExtension` |
| YamlApi | Parse YAML text and serialize JSON-compatible values as YAML | `@obsidian-components/ai-api#YamlApi` |
