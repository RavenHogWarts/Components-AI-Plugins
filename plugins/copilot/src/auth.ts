import type { HttpClient, JsonValue } from '@obsidian-components/ai-api';

/**
 * Obsidian 的 secretStorage（官方 Copilot 要求 Obsidian ≥1.11.4）。
 * 官方插件以最小成员使用，这里以本地接口读取，避免依赖 obsidian 包类型。
 */
export interface SecretStorage {
  getSecret(key: string): string | null | undefined;
  setSecret(key: string, value: string): void | Promise<void>;
}

/** 仅承载插件 data.json 读写的本地接口（PluginContext 已满足） */
export interface PluginData {
  readData(): Promise<JsonValue | undefined>;
  writeData(value: JsonValue): Promise<void>;
}

export const COPILOT_API_BASE = 'https://api.githubcopilot.com';
export const CLIENT_ID = 'Iv1.b507a08c87ecfe98';
export const DEVICE_CODE_URL = 'https://github.com/login/device/code';
export const ACCESS_TOKEN_URL = 'https://github.com/login/oauth/access_token';
export const COPILOT_TOKEN_URL = 'https://api.github.com/copilot_internal/v2/token';
const TOKEN_REFRESH_BUFFER_MS = 60_000;
export const ACCESS_TOKEN_SECRET = 'xdb-ai-copilot-access-token';

export interface CopilotToken {
  readonly value: string;
  readonly expiresAt: number;
  readonly apiBaseUrl: string;
}

export interface DeviceCode {
  readonly deviceCode: string;
  readonly userCode: string;
  readonly verificationUri: string;
  readonly expiresIn: number;
  readonly interval: number;
}

export type AuthStatus = 'authenticated' | 'unauthenticated';

/**
 * GitHub 设备流授权 + Copilot 令牌缓存 + 跨设备恢复码。
 * 访问令牌只存 secretStorage，不落 data.json；Copilot 短时令牌在内存缓存，到期前 60s 刷新。
 */
export class CopilotAuth {
  private accessToken?: string;
  private copilotToken?: CopilotToken;
  private refresh?: Promise<CopilotToken>;
  private authorizationAttempt?: AbortController;
  private recoveryWrite?: Promise<string>;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly http: HttpClient, private readonly storage: SecretStorage) {
    this.accessToken = storage.getSecret(ACCESS_TOKEN_SECRET)?.trim() || undefined;
  }

  get status(): AuthStatus {
    return this.accessToken ? 'authenticated' : 'unauthenticated';
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async startDeviceCode(): Promise<DeviceCode> {
    const response = await this.http.request({
      url: DEVICE_CODE_URL,
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: CLIENT_ID, scope: 'read:user' }).toString(),
    });
    if (response.status !== 200) {
      throw new Error(`GitHub device authorization failed (${response.status})`);
    }
    const data = asRecord(JSON.parse(new TextDecoder().decode(response.body)));
    const verificationUri = data.verification_uri ?? data.verification_uri_complete;
    if (
      typeof data.device_code !== 'string' ||
      !data.device_code ||
      typeof data.user_code !== 'string' ||
      !data.user_code ||
      typeof verificationUri !== 'string' ||
      typeof data.expires_in !== 'number' ||
      !Number.isFinite(data.expires_in) ||
      data.expires_in <= 0 ||
      !isGitHubUrl(verificationUri)
    ) {
      throw new Error('Invalid GitHub device authorization response');
    }
    return {
      deviceCode: data.device_code,
      userCode: data.user_code,
      verificationUri,
      expiresIn: data.expires_in,
      interval: typeof data.interval === 'number' && Number.isFinite(data.interval) && data.interval > 0 ? data.interval : 5,
    };
  }

  async authorize(code: DeviceCode, signal: AbortSignal): Promise<void> {
    await this.completeAuthorization(signal, (attemptSignal) => this.pollAccessToken(code, attemptSignal));
  }

  async createRecoveryCode(data: PluginData, signal: AbortSignal): Promise<string> {
    signal.throwIfAborted();
    const accessToken = this.accessToken;
    if (!accessToken) {
      throw new Error('GitHub Copilot is not authorized');
    }
    if (this.recoveryWrite) {
      throw new Error('Copilot recovery data is already being saved');
    }
    const authorizationChange = new AbortController();
    const unsubscribe = this.subscribe(() => authorizationChange.abort());
    const write = saveRecoveryCredential(data, accessToken, AbortSignal.any([signal, authorizationChange.signal]));
    this.recoveryWrite = write;
    try {
      return await write;
    } finally {
      this.recoveryWrite = undefined;
      unsubscribe();
    }
  }

  async restoreFromRecoveryCode(data: PluginData, code: string, signal: AbortSignal): Promise<void> {
    if (this.accessToken) {
      throw new Error('GitHub Copilot is already connected');
    }
    await this.completeAuthorization(signal, (attemptSignal) => readRecoveryCredential(data, code, attemptSignal));
  }

  async getValidToken(): Promise<CopilotToken> {
    const accessToken = this.accessToken;
    if (!accessToken) {
      throw new Error('GitHub Copilot is not authorized');
    }
    if (this.copilotToken && this.copilotToken.expiresAt > Date.now() + TOKEN_REFRESH_BUFFER_MS) {
      return this.copilotToken;
    }
    if (this.refresh) {
      return this.refresh;
    }
    const refresh = this.fetchCopilotToken(accessToken)
      .then((token) => {
        if (this.refresh !== refresh || this.accessToken !== accessToken) {
          throw new Error('GitHub Copilot authorization changed');
        }
        this.copilotToken = token;
        return token;
      })
      .finally(() => {
        if (this.refresh === refresh) {
          this.refresh = undefined;
        }
      });
    this.refresh = refresh;
    return refresh;
  }

  invalidateToken(token: CopilotToken): void {
    if (this.copilotToken === token) {
      this.copilotToken = undefined;
    }
  }

  logout(): void {
    void this.storage.setSecret(ACCESS_TOKEN_SECRET, '');
    this.authorizationAttempt?.abort();
    this.accessToken = undefined;
    this.copilotToken = undefined;
    this.refresh = undefined;
    this.notify();
  }

  private async completeAuthorization(signal: AbortSignal, readAccessToken: (signal: AbortSignal) => Promise<string>): Promise<void> {
    signal.throwIfAborted();
    this.authorizationAttempt?.abort();
    const attempt = new AbortController();
    this.authorizationAttempt = attempt;
    const attemptSignal = AbortSignal.any([signal, attempt.signal]);
    try {
      const accessToken = await readAccessToken(attemptSignal);
      attemptSignal.throwIfAborted();
      const token = await this.fetchCopilotToken(accessToken, attemptSignal);
      attemptSignal.throwIfAborted();
      await this.storage.setSecret(ACCESS_TOKEN_SECRET, accessToken);
      this.accessToken = accessToken;
      this.copilotToken = token;
      this.refresh = undefined;
      this.notify();
    } finally {
      if (this.authorizationAttempt === attempt) {
        this.authorizationAttempt = undefined;
      }
    }
  }

  private async pollAccessToken(code: DeviceCode, signal: AbortSignal): Promise<string> {
    const expiresAt = Date.now() + code.expiresIn * 1000;
    let interval = code.interval;
    while (Date.now() < expiresAt) {
      await delay(interval * 1000, signal);
      const response = await this.http.request({
        url: ACCESS_TOKEN_URL,
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: CLIENT_ID,
          device_code: code.deviceCode,
          grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
        }).toString(),
        signal,
      });
      signal.throwIfAborted();
      if (response.status !== 200) {
        throw new Error(`GitHub authorization failed (${response.status})`);
      }
      const data = asRecord(JSON.parse(new TextDecoder().decode(response.body)));
      if (typeof data.access_token === 'string' && data.access_token.trim()) {
        return data.access_token.trim();
      }
      if (data.error === 'authorization_pending') {
        continue;
      }
      if (data.error === 'slow_down') {
        interval += 5;
        continue;
      }
      throw new Error(`GitHub authorization ${typeof data.error === 'string' ? data.error : 'returned no token'}`);
    }
    throw new Error('GitHub device code expired');
  }

  private async fetchCopilotToken(accessToken: string, signal?: AbortSignal): Promise<CopilotToken> {
    const response = await this.http.request({
      url: COPILOT_TOKEN_URL,
      method: 'GET',
      headers: { Accept: 'application/json', Authorization: `token ${accessToken}` },
      signal,
    });
    if (response.status !== 200) {
      throw new Error(`GitHub Copilot token request failed (${response.status})`);
    }
    const data = asRecord(JSON.parse(new TextDecoder().decode(response.body)));
    if (typeof data.token !== 'string' || !data.token) {
      throw new Error('GitHub Copilot token response is missing a token');
    }
    return { value: data.token, expiresAt: tokenExpiration(data), apiBaseUrl: this.readApiBaseUrl(data.endpoints) };
  }

  private readApiBaseUrl(endpoints: unknown): string {
    const address =
      endpoints && typeof endpoints === 'object' && 'api' in endpoints
        ? (endpoints as { api?: unknown }).api
        : undefined;
    if (address === undefined || address === null || address === '') {
      return COPILOT_API_BASE;
    }
    let url: URL;
    try {
      if (typeof address !== 'string') {
        throw new Error('Expected a URL string');
      }
      url = new URL(address);
    } catch {
      throw new Error('Invalid GitHub Copilot API endpoint');
    }
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.githubcopilot.com') || [url.port, url.username, url.password, url.search, url.hash].some(Boolean)) {
      throw new Error('Invalid GitHub Copilot API endpoint');
    }
    return url.origin + url.pathname.replace(/\/+$/, '');
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export class CopilotRecoveryError extends Error {
  constructor(readonly reason: 'missing' | 'invalidData' | 'invalidCode') {
    super(`Copilot login recovery failed (${reason})`);
  }
}

const RECOVERY_AAD = new TextEncoder().encode('copilot-login-recovery:v1');

async function saveRecoveryCredential(data: PluginData, accessToken: string, signal: AbortSignal): Promise<string> {
  const secret = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.importKey('raw', secret as BufferSource, 'AES-GCM', false, ['encrypt']);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, additionalData: RECOVERY_AAD as BufferSource },
    key,
    new TextEncoder().encode(accessToken) as BufferSource,
  );
  signal.throwIfAborted();
  const saved = await readPluginData(data);
  signal.throwIfAborted();
  await data.writeData({
    ...saved,
    loginRecovery: { version: 1, iv: base64Url(iv), ciphertext: base64Url(new Uint8Array(ciphertext)) },
  });
  signal.throwIfAborted();
  return base64Url(secret);
}

async function readRecoveryCredential(data: PluginData, code: string, signal: AbortSignal): Promise<string> {
  const saved = await readPluginData(data);
  signal.throwIfAborted();
  const recovery = saved.loginRecovery;
  if (recovery === undefined) {
    throw new CopilotRecoveryError('missing');
  }
  if (!isRecord(recovery) || recovery.version !== 1 || typeof recovery.iv !== 'string' || recovery.iv.length !== 16) {
    throw new CopilotRecoveryError('invalidData');
  }
  const iv = decodeBase64Url(recovery.iv);
  const ciphertext = typeof recovery.ciphertext === 'string' ? decodeBase64Url(recovery.ciphertext) : undefined;
  if (!iv || !ciphertext || ciphertext.length <= 16) {
    throw new CopilotRecoveryError('invalidData');
  }
  const recoveryCode = code.trim();
  const secret = recoveryCode.length === 43 ? decodeBase64Url(recoveryCode) : undefined;
  if (!secret) {
    throw new CopilotRecoveryError('invalidCode');
  }
  const key = await crypto.subtle.importKey('raw', secret as BufferSource, 'AES-GCM', false, ['decrypt']);
  let accessToken: string;
  try {
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource, additionalData: RECOVERY_AAD as BufferSource },
      key,
      ciphertext as BufferSource,
    );
    accessToken = new TextDecoder('utf-8', { fatal: true }).decode(plaintext);
  } catch {
    signal.throwIfAborted();
    throw new CopilotRecoveryError('invalidCode');
  }
  signal.throwIfAborted();
  if (!/^[\x21-\x7e]+$/.test(accessToken)) {
    throw new CopilotRecoveryError('invalidData');
  }
  return accessToken;
}

async function readPluginData(data: PluginData): Promise<Record<string, JsonValue>> {
  const saved = await data.readData();
  if (saved === undefined) {
    return {};
  }
  if (!isRecord(saved)) {
    throw new CopilotRecoveryError('invalidData');
  }
  return saved as Record<string, JsonValue>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid GitHub authorization response');
  }
  return value as Record<string, unknown>;
}

function isGitHubUrl(value: string): boolean {
  try {
    return new URL(value).origin === 'https://github.com';
  } catch {
    return false;
  }
}

function tokenExpiration(data: Record<string, unknown>): number {
  const raw = data.expires_at;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    // Copilot 当前返回秒级 Unix 时间戳；兼容毫秒值
    return raw < 1e12 ? raw * 1000 : raw;
  }
  if (typeof raw === 'string' && raw) {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  const expiresIn = typeof data.expires_in === 'string' ? Number(data.expires_in) : data.expires_in;
  if (typeof expiresIn === 'number' && Number.isFinite(expiresIn) && expiresIn > 0) {
    return Date.now() + expiresIn * 1000;
  }
  throw new Error('GitHub Copilot token response is missing its expiration');
}

function delay(milliseconds: number, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, milliseconds);
    signal.addEventListener('abort', onAbort, { once: true });
    if (signal.aborted) {
      onAbort();
    }
  });
}

function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(value: string): Uint8Array | undefined {
  let bytes: Uint8Array;
  try {
    const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
    bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    return undefined;
  }
  return base64Url(bytes) === value ? bytes : undefined;
}
