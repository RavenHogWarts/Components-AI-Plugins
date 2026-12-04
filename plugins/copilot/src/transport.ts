import type {
  HttpClient,
  HttpRequest,
  HttpResponse,
  ModelInfo,
  ReasoningOptions,
} from '@obsidian-components/ai-api';
import { AsyncLocalStorage } from 'node:async_hooks';
import { COPILOT_API_BASE, CopilotAuth, type CopilotToken } from './auth';

/** /models 目录单个模型的原始能力信息 */
export interface CopilotModelCapabilities {
  readonly endpoints: readonly string[];
  readonly adaptiveThinking: boolean;
  readonly minThinkingBudget?: number;
  readonly maxThinkingBudget?: number;
  readonly efforts?: readonly string[];
}

/** /models 目录条目：能力（供 thinking 配置/协议选择）与标准 ModelInfo（供发现列表） */
export interface CopilotModel {
  readonly info: ModelInfo;
  readonly capabilities: CopilotModelCapabilities;
}

/** 插件装载期间共享的 Copilot 运行状态：授权、模型目录、逐请求推理上下文 */
export interface CopilotShared {
  readonly auth: CopilotAuth;
  /** 按 apiBaseUrl → modelId → 模型 缓存 /models 目录 */
  readonly catalog: Map<string, Map<string, CopilotModel>>;
  /** 逐请求推理选项：ModelClient.generate/stream 在 run 内调用，传输层据此配置 thinking */
  readonly reasoning: AsyncLocalStorage<ReasoningOptions | undefined>;
  /** 共享底层传输（app.httpClient 选择点；转发时去掉内部标记避免重入） */
  readonly http: HttpClient;
  readonly signal: AbortSignal;
}

/** 内部标记头：SDK 经 options.extraHeaders 发出，installClient 的 matches 据此捕获，转发前移除 */
export const INTERNAL_HEADER = 'x-copilot-internal';

/**
 * 与 GitHub Copilot API 匹配的请求选择器：只捕获本插件经 options.extraHeaders 标记的请求。
 * 不按 origin 匹配（apiBaseUrl 可能等于 COPILOT_API_BASE，转发会重入），标记在转发时被移除，故不会二次捕获。
 */
export function copilotMatches(request: HttpRequest): boolean {
  return request.headers?.[INTERNAL_HEADER] === '1';
}

/** 创建注入 Copilot 授权/头部/目录观测/SSE 归一化的 HTTP 客户端（供 httpClients.installClient 使用） */
export function createCopilotHttpClient(shared: CopilotShared): HttpClient {
  return {
    request: (request) => sendAuthorized(request, shared, (authorized) => shared.http.request(authorized)),
    async stream(request) {
      const response = await sendAuthorized(request, shared, (authorized) => shared.http.stream(authorized));
      const pathname = new URL(request.url).pathname;
      return pathname === '/chat/completions' ? normalizeCopilotChatStream(response) : response;
    },
  };
}

async function sendAuthorized<TBody>(
  request: HttpRequest,
  shared: CopilotShared,
  send: (request: HttpRequest) => Promise<HttpResponse<TBody>>,
): Promise<HttpResponse<TBody>> {
  const url = new URL(request.url);
  if (url.origin !== COPILOT_API_BASE) {
    throw new Error('Copilot credentials can only be sent to the Copilot API');
  }
  request.signal?.throwIfAborted();
  const token = await shared.auth.getValidToken();
  const prepared = await prepareRequest(request, url, token, shared);
  const response = await send(prepared);
  if (response.status === 401) {
    await cancelBody(response);
    shared.auth.invalidateToken(token);
    request.signal?.throwIfAborted();
    const retried = await prepareRequest(request, url, await shared.auth.getValidToken(), shared);
    return send(retried);
  }
  return observeCatalog(response, token.apiBaseUrl, shared);
}

/**
 * 在发送前改写请求：注入 Copilot 头、移除内部标记、按 apiBaseUrl 重写 URL。
 * /v1/messages 额外删除 x-api-key 并叠加 thinking 配置（能力来自目录，推理来自 ALS 上下文）。
 */
async function prepareRequest(
  request: HttpRequest,
  url: URL,
  token: CopilotToken,
  shared: CopilotShared,
): Promise<HttpRequest> {
  request.signal?.throwIfAborted();
  let prepared = request;
  if (url.pathname === '/v1/messages') {
    prepared = await withThinking(request, token.apiBaseUrl, shared);
  }
  const headers = new Headers(prepared.headers);
  headers.set('Authorization', `Bearer ${token.value}`);
  if (url.pathname === '/v1/messages') {
    headers.delete('x-api-key');
  }
  headers.delete(INTERNAL_HEADER);
  headers.set('User-Agent', 'GitHubCopilotChat/0.38.2026022001');
  headers.set('Editor-Version', 'vscode/1.110.0');
  headers.set('Editor-Plugin-Version', 'copilot-chat/0.38.2026022001');
  headers.set('Copilot-Integration-Id', 'vscode-chat');
  headers.set('Openai-Intent', url.pathname === '/models' ? 'model-access' : 'conversation-panel');
  headers.set('X-GitHub-Api-Version', '2025-05-01');
  return { ...prepared, url: token.apiBaseUrl + url.pathname + url.search, headers: Object.fromEntries(headers) };
}

/** 目录观测：/models 的 2xx 响应写入 shared.catalog（按 apiBaseUrl 键控） */
function observeCatalog<TBody>(response: HttpResponse<TBody>, apiBaseUrl: string, shared: CopilotShared): HttpResponse<TBody> {
  if (response.status >= 200 && response.status < 300 && response.body instanceof ArrayBuffer) {
    const models = readCopilotModels(response.body);
    if (models) {
      shared.catalog.set(apiBaseUrl, models);
    }
  }
  return response;
}

async function cancelBody(response: HttpResponse<unknown>): Promise<void> {
  const body = response.body;
  if (body && typeof body === 'object' && 'cancel' in body && typeof (body as { cancel: unknown }).cancel === 'function') {
    await (body as { cancel: () => Promise<void> }).cancel();
  }
}

function readCopilotModels(body: ArrayBuffer): Map<string, CopilotModel> | undefined {
  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return undefined;
  }
  const data = record(payload)?.data;
  if (!Array.isArray(data)) {
    return undefined;
  }
  const models = new Map<string, CopilotModel>();
  for (const entry of data) {
    const model = record(entry);
    if (typeof model?.id !== 'string') {
      continue;
    }
    const capabilities = modelCapabilities(model);
    models.set(model.id, {
      info: modelInfo(model),
      capabilities,
    });
  }
  return models;
}

/** Copilot /models 条目 → 标准 ModelInfo（发现列表用；缺省字段省略，由配置覆盖） */
function modelInfo(model: Record<string, unknown>): ModelInfo {
  const capabilities = record(model.capabilities);
  const limits = record(capabilities?.limits);
  const supports = record(capabilities?.supports);
  const vision = record(limits?.vision);
  const info: Record<string, unknown> = { modelId: model.id };
  if (typeof model.name === 'string' && model.name) {
    info.name = model.name;
  }
  const contextWindow = positiveInteger(limits?.max_context_window_tokens);
  if (contextWindow !== undefined) {
    info.contextWindow = contextWindow;
  }
  const inputTokenLimit = positiveInteger(limits?.max_prompt_tokens);
  if (inputTokenLimit !== undefined) {
    info.inputTokenLimit = inputTokenLimit;
  }
  const outputTokenLimit = positiveInteger(limits?.max_output_tokens);
  if (outputTokenLimit !== undefined) {
    info.outputTokenLimit = outputTokenLimit;
  }
  if (supports?.tool_calls === true) {
    info.toolCalling = true;
  }
  const efforts = strings(supports?.reasoning_effort);
  if (efforts.length) {
    info.reasoning = { efforts, toggle: true };
  }
  const inputTypes: ('text' | 'image' | 'pdf')[] = ['text'];
  if (supports?.vision === true) {
    inputTypes.push('image');
  }
  if (Array.isArray(vision?.supported_media_types) && (vision.supported_media_types as unknown[]).includes('application/pdf')) {
    inputTypes.push('pdf');
  }
  if (inputTypes.length > 1 || inputTypes[0] !== 'text') {
    info.supportedInputTypes = inputTypes;
  }
  return info as unknown as ModelInfo;
}

function modelCapabilities(model: Record<string, unknown>): CopilotModelCapabilities {
  const supports = record(record(model.capabilities)?.supports);
  return {
    endpoints: strings(model.supported_endpoints),
    adaptiveThinking: supports?.adaptive_thinking === true,
    minThinkingBudget: positiveInteger(supports?.min_thinking_budget),
    maxThinkingBudget: positiveInteger(supports?.max_thinking_budget),
    efforts: strings(supports?.reasoning_effort),
  };
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function positiveInteger(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
    return value;
  }
  return undefined;
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0) : [];
}

/** /v1/messages 的 thinking 配置：从请求体取 model/max_tokens，能力查目录，推理读 ALS，缺省用官方默认 */
async function withThinking(
  request: HttpRequest,
  apiBaseUrl: string,
  shared: CopilotShared,
): Promise<HttpRequest> {
  if (request.body === undefined) {
    return request;
  }
  let body: Record<string, unknown>;
  try {
    const parsed = record(JSON.parse(typeof request.body === 'string' ? request.body : new TextDecoder().decode(request.body)));
    if (!parsed) {
      return request;
    }
    body = parsed;
  } catch {
    return request;
  }
  const modelId = typeof body.model === 'string' ? body.model : undefined;
  const capabilities = modelId ? shared.catalog.get(apiBaseUrl)?.get(modelId)?.capabilities : undefined;
  const reasoning = shared.reasoning.getStore();
  if (reasoning?.enabled === false) {
    return request;
  }
  const thinking = defaultThinking(capabilities, reasoning, typeof body.max_tokens === 'number' ? body.max_tokens : undefined);
  if (!thinking) {
    return request;
  }
  const configuration: Record<string, unknown> = { thinking, ...body };
  if (record(configuration.thinking) && (configuration.thinking as Record<string, unknown>).type !== 'disabled') {
    const effort = selectEffort(capabilities, reasoning?.effort);
    if (effort && (body.output_config === undefined || record(body.output_config))) {
      configuration.output_config = { effort, ...record(body.output_config) };
    }
  }
  return { ...request, headers: thinkingHeaders(request.headers, configuration.thinking), body: JSON.stringify(configuration) };
}

function thinkingHeaders(headers: Readonly<Record<string, string>> | undefined, thinking: unknown): Record<string, string> {
  const config = record(thinking);
  if (!config || config.type !== 'enabled') {
    return { ...(headers ?? {}) };
  }
  const result = new Headers(headers ?? {});
  const betas = (result.get('anthropic-beta') ?? '').split(',').map((value) => value.trim());
  result.set('anthropic-beta', [...new Set([...betas, 'interleaved-thinking-2025-05-14'])].join(','));
  return Object.fromEntries(result);
}

function defaultThinking(
  capabilities: CopilotModelCapabilities | undefined,
  reasoning: ReasoningOptions | undefined,
  maxTokens: number | undefined,
): Record<string, unknown> | undefined {
  if (capabilities?.adaptiveThinking) {
    return { type: 'adaptive', display: 'summarized' };
  }
  const minimum = capabilities?.minThinkingBudget;
  const maximum = capabilities?.maxThinkingBudget;
  if (minimum === undefined || maximum === undefined || typeof maxTokens !== 'number') {
    return undefined;
  }
  const budget = Math.min(maximum, maxTokens - 1, Math.max(minimum, reasoning?.budgetTokens ?? 16000));
  if (budget >= minimum) {
    return { type: 'enabled', budget_tokens: budget };
  }
  return undefined;
}

function selectEffort(capabilities: CopilotModelCapabilities | undefined, requested: string | undefined): string | undefined {
  const efforts = capabilities?.efforts;
  if (efforts === undefined) {
    return capabilities?.adaptiveThinking ? (requested ?? 'high') : undefined;
  }
  if (requested !== undefined) {
    return efforts.includes(requested) ? requested : undefined;
  }
  return efforts.includes('medium') ? 'medium' : efforts[Math.floor((efforts.length - 1) / 2)];
}

/** /chat/completions 的 SSE 流归一化：把 delta.cot_summary/reasoning_text/thinking 提升为 reasoning_content */
function normalizeCopilotChatStream(response: HttpResponse<ReadableStream<Uint8Array> | null>): HttpResponse<ReadableStream<Uint8Array> | null> {
  if (response.status < 200 || response.status >= 300 || !response.body || !response.headers['content-type']?.toLowerCase().startsWith('text/event-stream')) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return { ...response, headers: Object.fromEntries(headers), body: normalizeEvents(response.body) };
}

function normalizeEvents(body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let pending = '';
  let skipLineFeed = false;
  const event: string[] = [];
  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform: (chunk, controller) => process(decoder.decode(chunk, { stream: true }), controller),
      flush(controller) {
        process(decoder.decode(), controller);
        if (event.length || pending) {
          controller.enqueue(encoder.encode([...event, pending].join('\n')));
        }
      },
    }),
  );

  function process(chunk: string, controller: TransformStreamDefaultController<Uint8Array>): void {
    if (!chunk) {
      return;
    }
    const start = skipLineFeed && chunk.startsWith('\n') ? 1 : 0;
    skipLineFeed = chunk.endsWith('\r');
    const lines = (pending + chunk.slice(start)).split(/\r\n|\r|\n/);
    pending = lines.pop() ?? '';
    for (const line of lines) {
      if (line) {
        event.push(line);
      } else if (event.length) {
        controller.enqueue(encoder.encode(normalizeEvent(event) + '\n\n'));
        event.length = 0;
      }
    }
  }
}

function normalizeEvent(lines: string[]): string {
  const data = lines
    .filter((line) => line === 'data' || line.startsWith('data:'))
    .map((line) => line.slice(5).replace(/^ /, ''))
    .join('\n');
  if (data.trimStart().startsWith('{')) {
    try {
      const payload = record(JSON.parse(data));
      if (payload && addReasoningContent(payload)) {
        return [...lines.filter((line) => line !== 'data' && !line.startsWith('data:')), `data: ${JSON.stringify(payload)}`].join('\n');
      }
    } catch {
      // 保留原样
    }
  }
  return lines.join('\n');
}

function addReasoningContent(payload: Record<string, unknown>): boolean {
  if (!Array.isArray(payload.choices)) {
    return false;
  }
  let changed = false;
  for (const choice of payload.choices) {
    const entry = record(choice);
    const delta = entry ? record(entry.delta) : undefined;
    if (!entry || !delta || delta.reasoning_content || delta.reasoning) {
      continue;
    }
    const summary = [delta.cot_summary, delta.reasoning_text, delta.thinking].find(
      (field) => typeof field === 'string' && field.length > 0,
    );
    if (summary) {
      delta.reasoning_content = summary;
      changed = true;
    }
  }
  return changed;
}
