import type { HttpClient } from '@obsidian-components/ai-api';

/**
 * Sign in with ChatGPT（SIWC，开源应用直连路线）协议常量与纯函数。
 * 文档：https://developers.openai.com/siwc/token-sharing-open-source
 */

export const ISSUER = 'https://auth.openai.com';
export const DISCOVERY_URL = `${ISSUER}/.well-known/openid-configuration`;
export const RESOURCE = 'https://api.openai.com/v1';
/** OpenAI API origin（不含 /v1）：/v1/models 等路径需自行拼接 */
export const API_ORIGIN = 'https://api.openai.com';
export const API_BASE = RESOURCE;

/**
 * 发往 OpenAI 的请求统一带应用的 User-Agent：令牌端点要求应用表明身份，
 * 运行时缺失 UA 时可能被拒（官方 chatgpt-plan 插件同样显式设置）。
 */
export function requestUserAgent(): string {
  return globalThis.navigator?.userAgent || 'obsidian-components-chatgpt';
}

/** 常见请求头组合 */
const ACCEPT_JSON = { Accept: 'application/json', 'User-Agent': requestUserAgent() };
const FORM_HEADERS = { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': requestUserAgent() };
const REVOKE_HEADERS = { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': requestUserAgent() };
/** 首次动态注册入口；签发的 oaiapp_… 才能用于换码，绝不能保存这个值 */
export const DYNAMIC_AGENT_CLIENT = 'dynamic_agent_client';
/** 官方示例端口；被占用时回退到任意空闲端口（规则只要求 scheme/host/path 不变） */
export const PREFERRED_CALLBACK_PORT = 1455;
export const CALLBACK_PATH = '/auth/callback';
/** 身份 scope + 套餐额度 scope；套餐 scope 缺失时只能登录、不能推理 */
export const SCOPE = 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct';
/**
 * 仅登录（不含套餐使用）：用于 Free 等不含第三方应用额度的套餐，或诊断浏览器里登录的是哪个账号。
 * offline_access 属于套餐使用 scope（官方文档如此划分），仅登录不会被授予，因此也没有刷新令牌。
 */
export const IDENTITY_SCOPE = 'openid profile email';
export const PLAN_USAGE_SCOPE = 'chatgpt.tokens.use.direct';
export const RESOURCE_SCOPE = 'resource.invoke';
/** 授权等待上限：与官方示例的事务有效期（10 分钟）一致 */
export const AUTHORIZATION_TIMEOUT_MS = 10 * 60 * 1000;
/** 刷新令牌寿命：每次刷新成功都换新并重新计时 */
export const REFRESH_TOKEN_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;
const TOKEN_REFRESH_BUFFER_MS = 60_000;
const CLAIM_CLOCK_TOLERANCE_S = 5;

export interface OidcEndpoints {
  readonly issuer: string;
  readonly authorization: string;
  readonly token: string;
  readonly revocation?: string;
  readonly jwks: string;
}

const FALLBACK_ENDPOINTS: OidcEndpoints = {
  issuer: ISSUER,
  authorization: `${ISSUER}/api/accounts/authorize`,
  token: `${ISSUER}/api/accounts/oauth/token`,
  revocation: `${ISSUER}/api/accounts/oauth/revoke`,
  jwks: `${ISSUER}/.well-known/jwks.json`,
};

/** 已确认失效的刷新错误码：出现即清凭据、要求重新登录（其余错误视为临时故障，保留凭据） */
const TERMINAL_REFRESH_ERRORS = new Set([
  'invalid_grant',
  'invalid_refresh_token',
  'token_expired',
  'refresh_token_expired',
  'refresh_token_invalidated',
  'refresh_token_reused',
  'sign_in_expired',
]);

export function isTerminalRefreshError(error: string | undefined): boolean {
  return Boolean(error && TERMINAL_REFRESH_ERRORS.has(error));
}

export function isAccessTokenFresh(expiresAt: number, now = Date.now()): boolean {
  return expiresAt > now + TOKEN_REFRESH_BUFFER_MS;
}

/**
 * 读取 OIDC 发现文档。issuer 必须精确等于 OpenAI 的生产签发者，且各端点必须落在同一 origin，
 * 否则一律回退到内置常量——发现文档被篡改时不能把令牌送到别处。
 */
export async function discoverEndpoints(http: HttpClient, signal?: AbortSignal): Promise<OidcEndpoints> {
  try {
    const response = await http.request({ url: DISCOVERY_URL, method: 'GET', headers: ACCEPT_JSON, signal });
    if (response.status !== 200) {
      return FALLBACK_ENDPOINTS;
    }
    const data = asRecord(parseJson(response.body));
    if (data.issuer !== ISSUER) {
      return FALLBACK_ENDPOINTS;
    }
    const endpoint = (value: unknown): string | undefined => {
      if (typeof value !== 'string' || !value.startsWith(`${ISSUER}/`)) {
        return undefined;
      }
      try {
        return new URL(value).origin === ISSUER ? value : undefined;
      } catch {
        return undefined;
      }
    };
    const authorization = endpoint(data.authorization_endpoint);
    const token = endpoint(data.token_endpoint);
    const jwks = endpoint(data.jwks_uri);
    if (!authorization || !token || !jwks) {
      return FALLBACK_ENDPOINTS;
    }
    return { issuer: ISSUER, authorization, token, revocation: endpoint(data.revocation_endpoint), jwks };
  } catch {
    if (signal?.aborted) {
      throw signal.reason;
    }
    return FALLBACK_ENDPOINTS;
  }
}

export interface PkcePair {
  readonly verifier: string;
  readonly challenge: string;
}

export function randomToken(bytes = 32): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

/** PKCE S256：challenge = base64url(sha256(verifier))，无填充 */
export async function createPkce(): Promise<PkcePair> {
  const verifier = randomToken();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return { verifier, challenge: base64Url(new Uint8Array(digest)) };
}

export function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeBase64Url(value: string): Uint8Array | undefined {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) {
    return undefined;
  }
  try {
    const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    return undefined;
  }
}

/** 每台主机稳定的 ext_agent_host_id（urn:uuid:<v4>），首次登录前生成并持久化 */
export function createHostId(): string {
  return `urn:uuid:${crypto.randomUUID()}`;
}

export function isHostId(value: unknown): value is string {
  return typeof value === 'string' && /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function isIssuedClientId(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('oaiapp_') && !/\s/.test(value);
}

export interface AuthorizationRequest {
  readonly clientId: string;
  readonly hostId: string;
  readonly redirectUri: string;
  readonly state: string;
  readonly nonce: string;
  readonly pkce: PkcePair;
  /** 仅首次动态注册携带；重新授权必须省略 */
  readonly agentNameHint?: string;
  readonly idTokenHint?: string;
  readonly loginHint?: string;
}

export function buildAuthorizationUrl(endpoint: string, request: AuthorizationRequest & { readonly planUsage?: boolean }): string {
  const url = new URL(endpoint);
  const planUsage = request.planUsage ?? true;
  const params = new URLSearchParams({
    client_id: request.clientId,
    response_type: 'code',
    redirect_uri: request.redirectUri,
    scope: planUsage ? SCOPE : IDENTITY_SCOPE,
    state: request.state,
    nonce: request.nonce,
    code_challenge: request.pkce.challenge,
    code_challenge_method: 'S256',
    ext_agent_host_id: request.hostId,
  });
  // resource 只在申请套餐使用时携带；仅登录的授权与换码都不带
  if (planUsage) {
    params.set('resource', RESOURCE);
  }
  if (request.agentNameHint) {
    params.set('agent_name_hint', request.agentNameHint);
  }
  if (request.idTokenHint) {
    // id_token 只允许发给 OpenAI 授权端点，且含 id_token_hint 的 URL 不得写日志
    params.set('id_token_hint', request.idTokenHint);
  }
  if (request.loginHint) {
    params.set('login_hint', request.loginHint);
  }
  url.search = params.toString();
  return url.toString();
}

export type CallbackResult =
  | { readonly ok: true; readonly code: string; readonly clientId?: string; readonly scope?: string }
  | { readonly ok: false; readonly reason: 'state_mismatch' | 'access_denied' | 'missing_code' | 'oauth_error'; readonly error?: string };

/** 解析 loopback 回调：state 不匹配一律按失败处理，且不得拿 code 去换令牌 */
export function parseCallback(url: string, expectedState: string): CallbackResult {
  let params: URLSearchParams;
  try {
    params = new URL(url, 'http://127.0.0.1').searchParams;
  } catch {
    return { ok: false, reason: 'state_mismatch' };
  }
  if (!params.get('state') || !timingSafeEqual(params.get('state') as string, expectedState)) {
    return { ok: false, reason: 'state_mismatch' };
  }
  const error = params.get('error');
  if (error) {
    return { ok: false, reason: error === 'access_denied' ? 'access_denied' : 'oauth_error', error };
  }
  const code = params.get('code');
  if (!code) {
    return { ok: false, reason: 'missing_code' };
  }
  const clientId = params.get('client_id');
  return {
    ok: true,
    code,
    clientId: clientId && isIssuedClientId(clientId) ? clientId : undefined,
    scope: params.get('scope') ?? undefined,
  };
}

export interface TokenSet {
  readonly accessToken: string;
  /** 仅在授予 offline_access 时下发；仅登录的授权没有刷新令牌 */
  readonly refreshToken?: string;
  readonly idToken: string;
  readonly scopes: readonly string[];
  readonly accessTokenExpiresAt: number;
  readonly savedAt: number;
}

export class SiwcError extends Error {
  constructor(
    readonly code: string,
    message?: string,
    readonly status?: number,
  ) {
    super(message ?? code);
  }
}

/** 授权码换令牌；无 client secret。非 200 时以响应体的 error 字段作为机器可读码抛出 */
export async function exchangeAuthorizationCode(
  http: HttpClient,
  endpoint: string,
  input: { clientId: string; code: string; codeVerifier: string; redirectUri: string; planUsage?: boolean },
  signal?: AbortSignal,
): Promise<TokenSet> {
  return requestToken(
    http,
    endpoint,
    {
      grant_type: 'authorization_code',
      client_id: input.clientId,
      code: input.code,
      code_verifier: input.codeVerifier,
      redirect_uri: input.redirectUri,
      ...(input.planUsage === false ? {} : { resource: RESOURCE }),
    },
    signal,
  );
}

/** 刷新：省略 scope 以保留原授权；返回的刷新令牌是替换品，必须整体覆盖保存 */
export async function refreshTokens(
  http: HttpClient,
  endpoint: string,
  input: { clientId: string; refreshToken: string; planUsage: boolean },
  signal?: AbortSignal,
): Promise<TokenSet> {
  return requestToken(
    http,
    endpoint,
    {
      grant_type: 'refresh_token',
      client_id: input.clientId,
      refresh_token: input.refreshToken,
      ...(input.planUsage ? { resource: RESOURCE } : {}),
    },
    signal,
  );
}

async function requestToken(
  http: HttpClient,
  endpoint: string,
  form: Record<string, string>,
  signal?: AbortSignal,
): Promise<TokenSet> {
  const response = await http.request({
    url: endpoint,
    method: 'POST',
    headers: FORM_HEADERS,
    body: new URLSearchParams(form).toString(),
    signal,
  });
  const data = asRecord(parseJson(response.body));
  if (response.status !== 200) {
    throw new SiwcError(
      typeof data.error === 'string' ? data.error : `http_${response.status}`,
      typeof data.error_description === 'string' ? data.error_description : undefined,
      response.status,
    );
  }
  // 只报告缺失的字段名，绝不把响应体（含令牌）写进错误信息；refresh_token 仅在授予 offline_access 时才有
  const missing = (['access_token', 'id_token'] as const).filter((key) => !nonEmptyString(data[key]));
  if (missing.length) {
    throw new SiwcError('invalid_token_response', `The token endpoint returned an incomplete token set (missing: ${missing.join(', ')}).`, response.status);
  }
  const accessToken = data.access_token as string;
  const refreshToken = nonEmptyString(data.refresh_token);
  const idToken = data.id_token as string;
  const expiresIn = typeof data.expires_in === 'number' && Number.isFinite(data.expires_in) && data.expires_in > 0 ? data.expires_in : 3600;
  const savedAt = Date.now();
  return {
    accessToken,
    refreshToken,
    idToken,
    // 刷新响应可能不带 scope：调用方用保留的授权 scope 判断套餐使用
    scopes: typeof data.scope === 'string' ? data.scope.split(/\s+/).filter(Boolean) : [],
    accessTokenExpiresAt: savedAt + expiresIn * 1000,
    savedAt,
  };
}

/** 撤销可续期会话；空 200 即成功（含令牌已失效的情况） */
export async function revokeSession(
  http: HttpClient,
  endpoint: string,
  input: { clientId: string; refreshToken: string },
  signal?: AbortSignal,
): Promise<boolean> {
  const response = await http.request({
    url: endpoint,
    method: 'POST',
    headers: REVOKE_HEADERS,
    body: new URLSearchParams({ token: input.refreshToken, token_type_hint: 'refresh_token', client_id: input.clientId }).toString(),
    signal,
  });
  return response.status === 200;
}

export interface Identity {
  readonly subject: string;
  readonly email?: string;
  readonly name?: string;
  readonly picture?: string;
  /** 套餐类型（如 plus/pro）；官方未把它列进 ID token 契约，仅在 OpenAI 确实下发时展示 */
  readonly planType?: string;
}

/**
 * 校验 ID token：RS256 + kid 对应的 JWKS 密钥验签，再核对 iss / aud=签发 client_id / exp / iat / nonce / sub。
 * 验签通过的 sub 才是账号身份；email 与 sub 都不是工作区标识，账号登记以 (client_id, sub) 区分。
 */
export async function verifyIdToken(http: HttpClient, endpoints: OidcEndpoints, idToken: string, expected: { clientId: string; nonce: string }, signal?: AbortSignal): Promise<Identity> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new SiwcError('invalid_id_token', 'The ID token is malformed.');
  }
  const header = asRecord(parseJson(decodePart(parts[0])));
  const claims = asRecord(parseJson(decodePart(parts[1])));
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new SiwcError('invalid_id_token', 'The ID token signing header is unsupported.');
  }
  const key = await findJwk(http, endpoints.jwks, header.kid, signal);
  const signature = decodeBase64Url(parts[2]);
  if (!signature) {
    throw new SiwcError('invalid_id_token', 'The ID token signature is malformed.');
  }
  const cryptoKey = await crypto.subtle.importKey('jwk', key, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const verified = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    signature as BufferSource,
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`) as BufferSource,
  );
  if (!verified) {
    throw new SiwcError('invalid_id_token', 'The ID token signature did not verify.');
  }
  const now = Date.now() / 1000;
  const exp = typeof claims.exp === 'number' ? claims.exp : undefined;
  const iat = typeof claims.iat === 'number' ? claims.iat : undefined;
  if (claims.iss !== endpoints.issuer) {
    throw new SiwcError('invalid_id_token', 'The ID token issuer did not match.');
  }
  if (!audienceIncludes(claims.aud, expected.clientId)) {
    throw new SiwcError('invalid_id_token', 'The ID token audience did not match.');
  }
  if (exp === undefined || iat === undefined || exp + CLAIM_CLOCK_TOLERANCE_S <= now || iat > now + CLAIM_CLOCK_TOLERANCE_S) {
    throw new SiwcError('invalid_id_token', 'The ID token is outside its validity window.');
  }
  if (typeof claims.nonce !== 'string' || !timingSafeEqual(claims.nonce, expected.nonce)) {
    throw new SiwcError('invalid_id_token', 'The ID token nonce did not match.');
  }
  if (typeof claims.sub !== 'string' || !claims.sub.trim()) {
    throw new SiwcError('invalid_id_token', 'The ID token did not contain a subject.');
  }
  const auth = claims['https://api.openai.com/auth'];
  const planType = isRecord(auth) ? nonEmptyString(auth.chatgpt_plan_type) : undefined;
  return {
    subject: claims.sub,
    email: nonEmptyString(claims.email),
    name: nonEmptyString(claims.name),
    picture: nonEmptyString(claims.picture),
    planType,
  };
}

async function findJwk(http: HttpClient, jwksUri: string, kid: string, signal?: AbortSignal): Promise<JsonWebKey> {
  const response = await http.request({ url: jwksUri, method: 'GET', headers: ACCEPT_JSON, signal });
  if (response.status !== 200) {
    throw new SiwcError('jwks_unavailable', `The signing keys could not be loaded (${response.status}).`, response.status);
  }
  const keys = asRecord(parseJson(response.body)).keys;
  if (!Array.isArray(keys)) {
    throw new SiwcError('jwks_unavailable', 'The signing keys response is malformed.');
  }
  const key = keys.find((candidate) => isRecord(candidate) && candidate.kid === kid && candidate.kty === 'RSA');
  if (!isRecord(key) || typeof key.n !== 'string' || typeof key.e !== 'string') {
    throw new SiwcError('jwks_unavailable', 'The ID token signing key is unknown.');
  }
  // 只透传 JWK 标准成员，避免服务端附加的其他成员影响 WebCrypto 导入
  return { kty: 'RSA', n: key.n, e: key.e, alg: 'RS256', ext: true };
}

function audienceIncludes(aud: unknown, clientId: string): boolean {
  if (typeof aud === 'string') {
    return aud === clientId;
  }
  return Array.isArray(aud) && aud.includes(clientId);
}

function timingSafeEqual(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a[index] ^ b[index];
  }
  return diff === 0;
}

function decodePart(part: string): string {
  const bytes = decodeBase64Url(part);
  if (!bytes) {
    throw new SiwcError('invalid_id_token', 'The ID token is malformed.');
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function parseJson(body: ArrayBuffer | string): unknown {
  try {
    return JSON.parse(typeof body === 'string' ? body : new TextDecoder().decode(body));
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new SiwcError('invalid_response', 'The server returned an unexpected response.');
  }
  return value;
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}
