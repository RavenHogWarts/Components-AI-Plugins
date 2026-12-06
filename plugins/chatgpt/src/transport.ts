import type { HttpClient, HttpRequest, HttpResponse } from '@obsidian-components/ai-api';
import type { ChatGptAuth } from './auth';
import type { ChatGptCatalog } from './models';
import { API_ORIGIN, requestUserAgent, SiwcError } from './siwc';

export const MODELS_PATH = '/v1/models';
const RESPONSES_PATH = '/v1/responses';
/** 401 后丢弃访问令牌并用刷新后的令牌重试的次数上限 */
const MAX_UNAUTHORIZED_RETRIES = 1;
/** 工具形态被拒（400）后换另一种形态重试的次数上限 */
const MAX_SHAPE_RETRIES = 1;
const MAX_ERROR_TEXT = 300;

type ApiHeaders = Readonly<Record<string, string>>;
type StreamBody = ReadableStream<Uint8Array> | null;
type AnyResponse = HttpResponse<ArrayBuffer> | HttpResponse<StreamBody>;

/**
 * /v1/responses 请求体形态：
 * - siwc：官方 SIWC 文档形式（system→developer、工具改为 additional_tools 输入项）；
 * - native：官方 chatgpt-plan 插件形式（仅删不支持字段，保留原角色与扁平 tools）。
 * 服务端实际接受哪种未真机确认，先按 siwc 发送，被拒时自动换 native 并记住结果。
 */
export type RequestShape = 'siwc' | 'native';

/** 插件装载期间共享的 ChatGPT 运行状态：授权与底层 HTTP（app.httpClient 选择点） */
export interface ChatGptShared {
  readonly auth: ChatGptAuth;
  readonly http: HttpClient;
  readonly signal: AbortSignal;
  readonly catalog: ChatGptCatalog;
  /** 当前采用的请求体形态（自适应后跨请求保持） */
  readonly shape: { current: RequestShape };
}

/** 内部标记头：本插件的请求经 options.extraHeaders 发出，installClient 的 matches 据此捕获，转发前移除 */
export const INTERNAL_HEADER = 'x-xdb-chatgpt-internal';

/** 只捕获本插件标记的请求；标记在转发时被移除，不会二次捕获 */
export function chatgptMatches(request: HttpRequest): boolean {
  return request.headers?.[INTERNAL_HEADER] === '1';
}

/**
 * 注入 ChatGPT 授权并适配 SIWC 限制的 HTTP 客户端（供 httpClients.installClient 使用）：
 * - 凭据只发往 https://api.openai.com/v1/*；
 * - POST /v1/responses 改写请求体（SIWC Preview limitations）；上游始终 SSE：stream() 透传并观测终态，
 *   request() 消费事件流并聚合为完整 response JSON；
 * - 401（令牌失效）丢弃访问令牌后重试一次；400 指向 input/tools 时换另一种请求体形态重试一次；
 * - 最终失败写入 data.json.lastError（设置页与 ai-usage 读取）。
 */
export function createChatGptHttpClient(shared: ChatGptShared): HttpClient {
  return {
    request: (request) => sendAuthorized(request, shared, 'collect') as Promise<HttpResponse<ArrayBuffer>>,
    stream: (request) => sendAuthorized(request, shared, 'stream') as Promise<HttpResponse<StreamBody>>,
  };
}

/** 一次发送的结果：response 可继续交给委托解析；failure 为非 2xx 时的结构化错误 */
interface Sent {
  readonly response: AnyResponse;
  readonly failure?: Failure;
}

async function sendAuthorized(request: HttpRequest, shared: ChatGptShared, mode: 'collect' | 'stream'): Promise<AnyResponse> {
  const url = apiEndpoint(request.url);
  let sent: Sent;
  let authRetries = 0;
  let shapeRetries = 0;
  for (;;) {
    sent = await sendOnce(request, url, shared, mode);
    const { response, failure } = sent;
    if (response.status === 401 && isInvalidToken(response) && authRetries < MAX_UNAUTHORIZED_RETRIES) {
      authRetries += 1;
      await cancelBody(response.body);
      shared.auth.invalidateAccessToken();
      continue;
    }
    if (
      response.status === 400 &&
      url.pathname === RESPONSES_PATH &&
      failure &&
      isShapeRejection(failure) &&
      shapeRetries < MAX_SHAPE_RETRIES
    ) {
      shapeRetries += 1;
      await cancelBody(response.body);
      shared.shape.current = shared.shape.current === 'siwc' ? 'native' : 'siwc';
      continue;
    }
    break;
  }
  // 换形态后仍被拒：恢复原形态，避免记住错误选择
  if (shapeRetries > 0 && sent.response.status === 400) {
    shared.shape.current = shared.shape.current === 'siwc' ? 'native' : 'siwc';
  }
  if (sent.failure) {
    await recordFailure(sent.failure, sent.response.status, shared);
  }
  return sent.response;
}

async function sendOnce(request: HttpRequest, url: URL, shared: ChatGptShared, mode: 'collect' | 'stream'): Promise<Sent> {
  const response = await dispatch(await prepareRequest(request, url, shared), url, shared, mode);
  if (response.status >= 200 && response.status < 300) {
    return { response };
  }
  const peeked = await peekFailure(response);
  return { response: peeked.response, failure: peeked.failure };
}

/** 非 2xx：取出错误体文本供判定与记录；流式分支 tee 一份，另一份留给委托解析并抛出 */
async function peekFailure(response: AnyResponse): Promise<{ response: AnyResponse; failure: Failure }> {
  if (response.body instanceof ReadableStream) {
    const [forDelegate, forRecord] = response.body.tee();
    const bytes = await readAll(forRecord).catch(() => new ArrayBuffer(0));
    return { response: { ...response, body: forDelegate }, failure: describeFailure(response.status, decode(bytes)) };
  }
  const text = response.body instanceof ArrayBuffer ? decode(response.body) : '';
  return { response, failure: describeFailure(response.status, text) };
}

/** 令牌失效的 401 才刷新重试（官方 chatgpt-plan 同款判定）；没有 WWW-Authenticate 时按失效处理 */
function isInvalidToken(response: AnyResponse): boolean {
  const challenge = headerOf(response.headers, 'www-authenticate');
  if (challenge === undefined) {
    return true;
  }
  return /\bbearer\b/i.test(challenge) && /\berror\s*=\s*"invalid_token"/i.test(challenge);
}

/** 错误是否指向请求体形态（角色 / 工具）而非其它参数问题 */
function isShapeRejection(failure: Failure): boolean {
  if (failure.param === 'input' || failure.param === 'tools' || failure.param === 'tool_choice') {
    return true;
  }
  return /additional_tools|tool_choice|"tools"|developer|system/i.test(failure.message);
}

function headerOf(headers: ApiHeaders | undefined, name: string): string | undefined {
  if (!headers) {
    return undefined;
  }
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target) {
      return value;
    }
  }
  return undefined;
}

/** 只允许 OpenAI API origin 下的 /v1/* 路径，防止把令牌发往别处 */
function apiEndpoint(rawUrl: string): URL {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new SiwcError('unexpected_endpoint', 'ChatGPT requests must target the OpenAI API.');
  }
  if (url.origin !== API_ORIGIN || !url.pathname.startsWith('/v1/')) {
    throw new SiwcError('unexpected_endpoint', 'ChatGPT credentials can only be sent to the OpenAI API.');
  }
  return url;
}

async function prepareRequest(request: HttpRequest, url: URL, shared: ChatGptShared): Promise<HttpRequest> {
  request.signal?.throwIfAborted();
  shared.signal.throwIfAborted();
  if (shared.auth.status !== 'connected') {
    const planUsageDisabled = shared.auth.status === 'planUsageDisabled';
    throw new SiwcError(
      planUsageDisabled ? 'plan_usage_disabled' : 'not_connected',
      planUsageDisabled
        ? 'ChatGPT plan usage is not enabled for this sign-in. Sign in again with plan usage, or use another provider.'
        : 'ChatGPT is not connected.',
    );
  }
  const token = await shared.auth.getValidToken(request.signal);
  const headers = new Headers(request.headers);
  headers.delete(INTERNAL_HEADER);
  headers.set('Authorization', `Bearer ${token.accessToken}`);
  headers.set('User-Agent', requestUserAgent());
  const isResponses = request.method?.toUpperCase() === 'POST' && url.pathname === RESPONSES_PATH;
  return {
    ...request,
    headers: Object.fromEntries(headers),
    ...(isResponses ? { body: shapeResponsesBody(request.body, shared.shape.current) } : {}),
  };
}

async function dispatch(request: HttpRequest, url: URL, shared: ChatGptShared, mode: 'collect' | 'stream'): Promise<AnyResponse> {
  const response = await shared.http.stream(request);
  if (mode === 'stream') {
    return url.pathname === RESPONSES_PATH && response.body && response.status >= 200 && response.status < 300
      ? { ...response, body: observeStream(response.body, shared) }
      : response;
  }
  if (response.status === 200 && url.pathname === RESPONSES_PATH && isEventStream(response)) {
    return aggregateStream(response, shared);
  }
  return { ...response, body: await readAll(response.body) };
}

// ===== 请求体改写（SIWC Preview limitations） =====

/** SIWC 不接受的顶层字段：出现即删除，避免 subscription_sharing_unsupported_capability */
const UNSUPPORTED_FIELDS = [
  'background',
  'conversation',
  'max_output_tokens',
  'max_tool_calls',
  'metadata',
  'moderation',
  'multi_agent',
  'previous_response_id',
  'prompt',
  'prompt_cache_retention',
  'safety_identifier',
  'service_tier',
  'temperature',
  'top_logprobs',
  'top_p',
  'truncation',
  'user',
] as const;

/** 仅客户端执行的 function/custom 工具可用；托管型工具（web_search 等）不被 SIWC 接受 */
const SUPPORTED_TOOL_TYPES = new Set(['function', 'custom']);

function shapeResponsesBody(body: string | ArrayBuffer | undefined, shape: RequestShape): string | ArrayBuffer | undefined {
  if (body === undefined) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(typeof body === 'string' ? body : new TextDecoder().decode(body));
  } catch {
    return body;
  }
  if (!isRecord(parsed)) {
    return body;
  }
  const shaped: Record<string, unknown> = { ...parsed };
  for (const field of UNSUPPORTED_FIELDS) {
    delete shaped[field];
  }
  // SIWC 强制：不存储、始终流式
  shaped.store = false;
  shaped.stream = true;
  if (shape === 'native') {
    return JSON.stringify(shaped);
  }
  const items = Array.isArray(shaped.input) ? shaped.input.map(toSiwcInputItem) : [{ role: 'user', content: shaped.input }];
  const tools = Array.isArray(shaped.tools) ? shaped.tools.filter((tool) => isRecord(tool) && SUPPORTED_TOOL_TYPES.has(String(tool.type))) : [];
  delete shaped.tools;
  if (tools.length === 0 || shaped.tool_choice === 'auto') {
    delete shaped.tool_choice;
  }
  // 顶层扁平 function 工具不被接受：改用 additional_tools 输入项（官方支持的两种形态之一）
  shaped.input = tools.length ? [{ type: 'additional_tools', role: 'developer', tools }, ...items] : items;
  return JSON.stringify(shaped);
}

/** 显式 system 消息会被拒绝：改为 developer 消息 */
function toSiwcInputItem(item: unknown): unknown {
  return isRecord(item) && item.role === 'system' ? { ...item, role: 'developer' } : item;
}

// ===== 响应处理 =====

/** 终态事件：completed/incomplete 携带完整 response；failed/error 携带结构化错误 */
interface Terminal {
  readonly response?: Record<string, unknown>;
  readonly failure?: Failure;
}

interface Failure {
  readonly code: string;
  readonly message: string;
  /** 出错参数（OpenAI 错误体的 error.param），用于区分请求体形态问题 */
  readonly param?: string | null;
}

/** 非流式调用：读完事件流，以终态事件的 response 作为完整 JSON 返回（委托按非流式解析） */
async function aggregateStream(response: HttpResponse<StreamBody>, shared: ChatGptShared): Promise<HttpResponse<ArrayBuffer>> {
  const terminal = await readTerminal(response.body, shared);
  if (terminal.failure) {
    const status = statusForCode(terminal.failure.code);
    return jsonResponse(status, { error: { code: terminal.failure.code, message: terminal.failure.message, param: null } }, response.headers);
  }
  if (!terminal.response) {
    return jsonResponse(502, { error: { code: 'stream_incomplete', message: 'The ChatGPT stream ended without a terminal event.', param: null } }, response.headers);
  }
  return jsonResponse(200, terminal.response, response.headers);
}

async function readTerminal(body: StreamBody, shared: ChatGptShared): Promise<Terminal> {
  if (!body) {
    return {};
  }
  const reader = body.getReader();
  const frames = new SseFrames();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      const terminal = terminalOf(done ? frames.end() : frames.push(value as Uint8Array), shared);
      if (terminal) {
        // 读到终态即止：若上游未及时关流，不能让非流式调用挂住
        if (!done) {
          await reader.cancel().catch(() => undefined);
        }
        return terminal;
      }
      if (done) {
        return {};
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/** 流式调用：原样透传字节给委托的 Responses 解析器，同时观测终态以记录结构化错误 */
function observeStream(body: ReadableStream<Uint8Array>, shared: ChatGptShared): ReadableStream<Uint8Array> {
  const frames = new SseFrames();
  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform: (chunk, controller) => {
        controller.enqueue(chunk);
        terminalOf(frames.push(chunk), shared);
      },
      flush: () => {
        terminalOf(frames.end(), shared);
      },
    }),
  );
}

/** 事件帧 → 终态；failed/error 顺带写入 lastError（供 ai-usage 显示「已达套餐上限」等） */
function terminalOf(frames: readonly SseFrame[], shared: ChatGptShared): Terminal | undefined {
  for (const frame of frames) {
    const event = parseJson(frame.data);
    if (!isRecord(event)) {
      continue;
    }
    const failure = failureOf(event);
    if (failure) {
      void recordFailure(failure, statusForCode(failure.code), shared);
      return { failure };
    }
    if ((event.type === 'response.completed' || event.type === 'response.incomplete') && isRecord(event.response)) {
      void shared.auth.clearError().catch(() => undefined);
      return { response: event.response };
    }
  }
  return undefined;
}

async function recordFailure(failure: Failure, status: number, shared: ChatGptShared): Promise<void> {
  await shared.auth.recordError(new SiwcError(failure.code, failure.message, status));
}

/** 非 2xx 响应体 → 结构化错误：优先 error.code / error.message，其次裸 detail，最后按状态码 */
function describeFailure(status: number, text: string): Failure {
  const data = parseJson(text);
  if (isRecord(data)) {
    const error = isRecord(data.error) ? data.error : undefined;
    if (error && errorText(error.code)) {
      return {
        code: errorText(error.code) as string,
        message: clip(errorText(error.message) ?? text),
        ...(typeof error.param === 'string' || error.param === null ? { param: error.param } : {}),
      };
    }
    if (errorText(data.detail)) {
      return { code: `http_${status}`, message: clip(errorText(data.detail) as string) };
    }
  }
  return { code: `http_${status}`, message: clip(text) || `HTTP ${status}` };
}

function failureOf(event: Record<string, unknown>): Failure | undefined {
  if (event.type === 'response.failed') {
    const error = isRecord(event.response) && isRecord(event.response.error) ? event.response.error : undefined;
    return { code: errorText(error?.code) ?? 'response_failed', message: clip(errorText(error?.message) ?? 'The ChatGPT response failed.') };
  }
  if (event.type === 'error') {
    return { code: errorText(event.code) ?? 'stream_error', message: clip(errorText(event.message) ?? 'The ChatGPT stream reported an error.') };
  }
  return undefined;
}

/** 结构化错误码 → 语义化 HTTP 状态（官方 errors-and-recovery），让委托抛出带状态的模型错误 */
function statusForCode(code: string): number {
  switch (code) {
    case 'subscription_sharing_usage_limit_exceeded':
      return 429;
    case 'subscription_sharing_usage_unavailable':
    case 'subscription_sharing_user_unavailable':
      return 503;
    case 'subscription_sharing_user_not_eligible':
    case 'subscription_sharing_route_not_supported':
    case 'chatpass_v2_scope_not_authorized':
    case 'chatpass_v2_invalid_authorization_context':
      return 403;
    case 'subscription_sharing_unsupported_capability':
      return 400;
    case 'subscription_sharing_invalid_user':
      return 401;
    default:
      return 502;
  }
}

function jsonResponse(status: number, payload: unknown, headers: ApiHeaders): HttpResponse<ArrayBuffer> {
  const requestId = headers['x-request-id'];
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const body = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  body.set(bytes);
  return {
    status,
    headers: { 'content-type': 'application/json', ...(requestId ? { 'x-request-id': requestId } : {}) },
    body: body.buffer,
  };
}

function isEventStream(response: HttpResponse<StreamBody>): boolean {
  return Boolean(response.body) && Boolean(response.headers['content-type']?.toLowerCase().includes('text/event-stream'));
}

async function readAll(body: StreamBody): Promise<ArrayBuffer> {
  if (!body) {
    return new ArrayBuffer(0);
  }
  const reader = body.getReader();
  const parts: Uint8Array[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      parts.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const joined = new Uint8Array(new ArrayBuffer(parts.reduce((sum, part) => sum + part.byteLength, 0)));
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.byteLength;
  }
  return joined.buffer;
}

async function cancelBody(body: unknown): Promise<void> {
  if (body instanceof ReadableStream) {
    await body.cancel().catch(() => undefined);
  }
}

function decode(body: ArrayBuffer): string {
  return new TextDecoder().decode(body);
}

function errorText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function clip(text: string): string {
  return text.length > MAX_ERROR_TEXT ? `${text.slice(0, MAX_ERROR_TEXT)}…` : text;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

// ===== SSE 帧解析 =====

interface SseFrame {
  readonly event?: string;
  readonly data: string;
}

/** 增量 SSE 解析：按空行分帧，data 多行以换行拼接；兼容 CRLF / CR / LF */
class SseFrames {
  private readonly decoder = new TextDecoder();
  private pending = '';
  private event?: string;
  private data: string[] = [];

  push(chunk: Uint8Array): SseFrame[] {
    return this.feed(this.decoder.decode(chunk, { stream: true }));
  }

  end(): SseFrame[] {
    const frames = this.feed(this.decoder.decode());
    const rest = this.pending;
    this.pending = '';
    return [...frames, ...this.consumeLine(rest), ...this.close()];
  }

  private feed(text: string): SseFrame[] {
    const frames: SseFrame[] = [];
    const lines = (this.pending + text).split(/\r\n|\r|\n/);
    this.pending = lines.pop() ?? '';
    for (const line of lines) {
      frames.push(...this.consumeLine(line));
    }
    return frames;
  }

  private consumeLine(line: string): SseFrame[] {
    if (!line) {
      return this.close();
    }
    if (line.startsWith(':')) {
      return [];
    }
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '');
    if (field === 'event') {
      this.event = value;
    } else if (field === 'data') {
      this.data.push(value);
    }
    return [];
  }

  private close(): SseFrame[] {
    if (!this.data.length && !this.event) {
      return [];
    }
    const frame: SseFrame = { data: this.data.join('\n'), ...(this.event ? { event: this.event } : {}) };
    this.event = undefined;
    this.data = [];
    return [frame];
  }
}
