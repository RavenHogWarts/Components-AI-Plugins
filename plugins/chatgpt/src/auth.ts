import type { HttpClient } from '@obsidian-components/ai-api';
import { openCallbackListener } from './loopback';
import {
  AUTHORIZATION_TIMEOUT_MS,
  CALLBACK_PATH,
  DYNAMIC_AGENT_CLIENT,
  PLAN_USAGE_SCOPE,
  RESOURCE_SCOPE,
  SiwcError,
  buildAuthorizationUrl,
  createHostId,
  createPkce,
  discoverEndpoints,
  exchangeAuthorizationCode,
  isAccessTokenFresh,
  isHostId,
  isIssuedClientId,
  isTerminalRefreshError,
  parseCallback,
  randomToken,
  refreshTokens,
  revokeSession,
  verifyIdToken,
  type Identity,
  type OidcEndpoints,
  type TokenSet,
} from './siwc';
import { readSnapshot, snapshotToJson, type ChatGptAccountSnapshot, type ChatGptErrorSnapshot, type ChatGptRegistration, type ChatGptSnapshot, type PluginData } from './snapshot';

/**
 * Obsidian 的 secretStorage（需要 Obsidian ≥1.11.4）。以最小成员的本地接口读取，避免依赖 obsidian 包类型。
 */
export interface SecretStorage {
  getSecret(key: string): string | null | undefined;
  setSecret(key: string, value: string): void | Promise<void>;
}

export const CREDENTIALS_SECRET = 'xdb-ai-chatgpt-credentials';

/** secretStorage 中的凭据记录（单一账号；按签发 client_id + 校验过的 sub 区分登记） */
interface Credentials {
  readonly version: 1;
  readonly clientId: string;
  readonly subject: string;
  readonly email?: string;
  readonly name?: string;
  readonly picture?: string;
  readonly planType?: string;
  readonly idToken: string;
  readonly accessToken: string;
  /** 仅登录（未授予 offline_access）的授权没有刷新令牌：访问令牌到期即视为登录过期 */
  readonly refreshToken?: string;
  readonly scopes: readonly string[];
  readonly accessTokenExpiresAt: number;
  readonly savedAt: number;
}

export type ChatGptAuthStatus = 'disconnected' | 'connected' | 'planUsageDisabled';

export interface ChatGptAccount extends Identity {
  readonly clientId: string;
  readonly planUsageEnabled: boolean;
  /** 有刷新令牌才能自动续期 */
  readonly renewable: boolean;
  readonly accessTokenExpiresAt: number;
  readonly savedAt: number;
}

export interface SignInOptions {
  readonly signal: AbortSignal;
  /** auto：有登记则按已登记客户端重新授权，否则动态注册；reregister：丢弃登记、以新客户端注册（换账号） */
  readonly mode?: 'auto' | 'reregister';
  /** false＝仅登录（身份 scope，不申请套餐使用）：用于不含第三方应用额度的套餐或诊断登录账号 */
  readonly planUsage?: boolean;
  /** 回调监听就绪后回调授权 URL，由调用方打开系统浏览器 */
  readonly onAuthorizationUrl?: (url: string) => void;
}

const REVOKE_TIMEOUT_MS = 10_000;

/**
 * Sign in with ChatGPT 授权：loopback 回调 + PKCE 换码 + ID token 验签 + 刷新串行化 + 撤销。
 * 令牌只存 secretStorage；data.json 只写非敏感快照（snapshot.ts）。
 * signIn / disconnect 会在授权状态变化时通知订阅者（设置页据此刷新）。
 */
export class ChatGptAuth {
  private credentials?: Credentials;
  private snapshot: ChatGptSnapshot = { version: 1, hostId: '' };
  private endpoints?: OidcEndpoints;
  private refreshing?: Promise<{ readonly accessToken: string; readonly expiresAt: number }>;
  private attempt?: AbortController;
  private disconnecting?: Promise<{ revoked: boolean }>;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly http: HttpClient,
    private readonly storage: SecretStorage,
    private readonly data: PluginData,
    private readonly options: { readonly agentName: string; readonly signal: AbortSignal },
  ) {
    this.credentials = readCredentials(storage.getSecret(CREDENTIALS_SECRET));
  }

  /** 读取 data.json 快照（hostId / 登记信息）；需在构造后、任何登录操作前调用一次 */
  async load(): Promise<void> {
    this.snapshot = await readSnapshot(this.data);
  }

  get status(): ChatGptAuthStatus {
    if (!this.credentials) {
      return 'disconnected';
    }
    return this.credentials.scopes.includes(PLAN_USAGE_SCOPE) ? 'connected' : 'planUsageDisabled';
  }

  get account(): ChatGptAccount | undefined {
    const credentials = this.credentials;
    if (!credentials) {
      return undefined;
    }
    return {
      subject: credentials.subject,
      email: credentials.email,
      name: credentials.name,
      picture: credentials.picture,
      planType: credentials.planType,
      clientId: credentials.clientId,
      planUsageEnabled: this.status === 'connected',
      renewable: Boolean(credentials.refreshToken),
      accessTokenExpiresAt: credentials.accessTokenExpiresAt,
      savedAt: credentials.savedAt,
    };
  }

  /** 登出后保留的账号登记（签发客户端 ID），用于同账号重新授权 */
  get registration(): ChatGptRegistration | undefined {
    return this.snapshot.registration;
  }

  /** 本机稳定 ext_agent_host_id（首次登录前为空串） */
  get hostId(): string {
    return this.snapshot.hostId;
  }

  /** 最近一次授权/刷新类错误（ai-usage 也会读 data.json 里的同一字段） */
  get lastError(): ChatGptErrorSnapshot | undefined {
    return this.snapshot.lastError;
  }

  get signingIn(): boolean {
    return Boolean(this.attempt);
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** 取消进行中的登录（关闭回调监听；不改动已保存的凭据） */
  cancelSignIn(): void {
    this.attempt?.abort();
  }

  async signIn(options: SignInOptions): Promise<void> {
    options.signal.throwIfAborted();
    this.attempt?.abort();
    const attempt = new AbortController();
    this.attempt = attempt;
    const signal = AbortSignal.any([options.signal, this.options.signal, attempt.signal]);
    const mode = options.mode ?? 'auto';
    const planUsage = options.planUsage ?? true;
    try {
      const registration = mode === 'auto' ? this.snapshot.registration : undefined;
      const current = mode === 'auto' ? this.credentials : undefined;
      const hostId = await this.ensureHostId();
      const endpoints = await this.getEndpoints(signal);
      const state = randomToken();
      const nonce = randomToken();
      const pkce = await createPkce();
      const listener = await openCallbackListener({ path: CALLBACK_PATH, signal, timeoutMs: AUTHORIZATION_TIMEOUT_MS });
      try {
        const clientId = current?.clientId ?? registration?.clientId;
        const authorizationUrl = buildAuthorizationUrl(endpoints.authorization, {
          clientId: clientId ?? DYNAMIC_AGENT_CLIENT,
          hostId,
          redirectUri: listener.redirectUri,
          state,
          nonce,
          pkce,
          agentNameHint: clientId ? undefined : this.options.agentName,
          idTokenHint: current?.idToken,
          loginHint: current?.email ?? registration?.email,
          planUsage,
        });
        options.onAuthorizationUrl?.(authorizationUrl);
        const callbackUrl = await listener.callback;
        signal.throwIfAborted();
        const result = parseCallback(callbackUrl, state);
        if (!result.ok) {
          throw result.reason === 'access_denied'
            ? new SiwcError('access_denied', 'ChatGPT authorization was declined.')
            : new SiwcError(result.reason, result.error ? `ChatGPT authorization failed (${result.error}).` : undefined);
        }
        const exchangeClientId = resolveClientId(clientId, result.clientId);
        let tokens: TokenSet;
        try {
          try {
            tokens = await exchangeAuthorizationCode(this.http, endpoints.token, {
              clientId: exchangeClientId,
              code: result.code,
              codeVerifier: pkce.verifier,
              redirectUri: listener.redirectUri,
              planUsage,
            }, signal);
          } catch (error) {
            // 套餐不含第三方应用额度时，授权页可能只批身份 scope：带 resource 换码会被拒，去掉 resource 重试一次
            signal.throwIfAborted();
            if (!planUsage || !(error instanceof SiwcError) || (error.code !== 'invalid_grant' && error.code !== 'invalid_target')) {
              throw error;
            }
            tokens = await exchangeAuthorizationCode(this.http, endpoints.token, {
              clientId: exchangeClientId,
              code: result.code,
              codeVerifier: pkce.verifier,
              redirectUri: listener.redirectUri,
              planUsage: false,
            }, signal);
          }
        } catch (error) {
          // 授权码一次性：换码失败时保留已签发的 client_id，下一次登录直接走重新授权
          signal.throwIfAborted();
          if (error instanceof SiwcError && !clientId && isIssuedClientId(exchangeClientId)) {
            await this.persist({ registration: { clientId: exchangeClientId } });
          }
          throw error;
        }
        signal.throwIfAborted();
        const identity = await verifyIdToken(this.http, endpoints, tokens.idToken, { clientId: exchangeClientId, nonce }, signal);
        // 重新授权必须仍是所选账号，否则拒绝替换凭据
        if (current && identity.subject !== current.subject) {
          throw new SiwcError('account_mismatch', 'The signed-in ChatGPT account does not match the connected account.');
        }
        const scopes = tokens.scopes.length ? tokens.scopes : current?.scopes ?? [];
        const credentials: Credentials = {
          version: 1,
          clientId: exchangeClientId,
          subject: identity.subject,
          email: identity.email ?? current?.email,
          name: identity.name ?? current?.name,
          picture: identity.picture ?? current?.picture,
          planType: identity.planType ?? current?.planType,
          idToken: tokens.idToken,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          scopes,
          accessTokenExpiresAt: tokens.accessTokenExpiresAt,
          savedAt: tokens.savedAt,
        };
        await this.storage.setSecret(CREDENTIALS_SECRET, JSON.stringify(credentials));
        signal.throwIfAborted();
        this.credentials = credentials;
        await this.persist({ registration: { clientId: exchangeClientId, email: credentials.email }, account: accountSnapshot(credentials), lastError: undefined });
        this.notify();
      } finally {
        listener.close();
      }
    } catch (error) {
      // 中断（取消/卸载）不算错误；其余记录到快照供 ai-usage 与下次打开设置页时看到
      if (!(signal.aborted && error === signal.reason)) {
        await this.recordError(error).catch(() => undefined);
      }
      throw error;
    } finally {
      if (this.attempt === attempt) {
        this.attempt = undefined;
      }
      this.notify();
    }
  }

  /** 有效的访问令牌（到期前 60s 自动刷新；并发刷新合并为一次，刷新令牌整体替换） */
  async getValidToken(signal?: AbortSignal): Promise<{ readonly accessToken: string; readonly expiresAt: number }> {
    const credentials = this.credentials;
    if (!credentials) {
      throw new SiwcError('not_connected', 'ChatGPT is not connected.');
    }
    if (isAccessTokenFresh(credentials.accessTokenExpiresAt)) {
      return toAccessToken(credentials);
    }
    if (this.refreshing) {
      return this.refreshing;
    }
    const refresh = this.refresh(credentials, signal)
      .then((next) => {
        this.credentials = next;
        return toAccessToken(next);
      })
      .catch(async (error: unknown) => {
        // 刷新令牌已被确认作废：清令牌、保留登记，让设置页提示重新登录；临时故障不动凭据
        if (error instanceof SiwcError && isTerminalRefreshError(error.code)) {
          this.credentials = undefined;
          await Promise.resolve(this.storage.setSecret(CREDENTIALS_SECRET, '')).catch(() => undefined);
          await this.recordError(error);
          this.notify();
        }
        throw error;
      })
      .finally(() => {
        if (this.refreshing === refresh) {
          this.refreshing = undefined;
        }
      });
    this.refreshing = refresh;
    return refresh;
  }

  /** 传输层收到 401 时调用：丢弃缓存的访问令牌，下一次取用强制刷新 */
  invalidateAccessToken(): void {
    const credentials = this.credentials;
    if (credentials) {
      this.credentials = { ...credentials, accessTokenExpiresAt: 0 };
    }
  }

  /** 登出：先撤销可续期会话再清本地凭据；远端撤销未确认时仍清本地并告知调用方 */
  disconnect(): Promise<{ revoked: boolean }> {
    this.attempt?.abort();
    if (this.disconnecting) {
      return this.disconnecting;
    }
    const pending = (async () => {
      const credentials = this.credentials;
      let revoked = true;
      if (credentials?.refreshToken) {
        try {
          const endpoints = await this.getEndpoints(AbortSignal.timeout(REVOKE_TIMEOUT_MS));
          const endpoint = endpoints.revocation;
          revoked = Boolean(endpoint) && (await revokeSession(this.http, endpoint as string, { clientId: credentials.clientId, refreshToken: credentials.refreshToken }, AbortSignal.timeout(REVOKE_TIMEOUT_MS)));
        } catch {
          revoked = false;
        }
      }
      this.credentials = undefined;
      this.refreshing = undefined;
      await this.storage.setSecret(CREDENTIALS_SECRET, '');
      await this.persist({ account: undefined, lastError: undefined });
      this.notify();
      return { revoked };
    })().finally(() => {
      if (this.disconnecting === pending) {
        this.disconnecting = undefined;
      }
    });
    this.disconnecting = pending;
    return pending;
  }

  private async refresh(current: Credentials, signal?: AbortSignal): Promise<Credentials> {
    if (!current.refreshToken) {
      // 没有可续期会话：按已确认失效处理（清凭据、要求重新登录），不能无限期把过期登录当成已连接
      throw new SiwcError('sign_in_expired', 'This sign-in has no refresh token and has expired. Sign in again.');
    }
    const endpoints = await this.getEndpoints(this.options.signal);
    const next = await refreshTokens(this.http, endpoints.token, {
      clientId: current.clientId,
      refreshToken: current.refreshToken,
      planUsage: current.scopes.includes(RESOURCE_SCOPE),
    }, signal ? AbortSignal.any([signal, this.options.signal]) : this.options.signal);
    const credentials: Credentials = {
      ...current,
      accessToken: next.accessToken,
      refreshToken: next.refreshToken ?? current.refreshToken,
      scopes: next.scopes.length ? next.scopes : current.scopes,
      accessTokenExpiresAt: next.accessTokenExpiresAt,
      savedAt: next.savedAt,
    };
    await this.storage.setSecret(CREDENTIALS_SECRET, JSON.stringify(credentials));
    await this.persist({ account: accountSnapshot(credentials) });
    this.notify();
    return credentials;
  }

  /** 记录授权/推理类错误到快照：设置页与 ai-usage 都能据此提示；不改动凭据 */
  async recordError(error: unknown): Promise<void> {
    await this.persist({
      lastError: {
        code: error instanceof SiwcError ? error.code : 'unknown',
        message: error instanceof Error ? error.message : String(error),
        at: Date.now(),
      },
    });
    this.notify();
  }

  /** 推理成功后清除上次错误，避免 ai-usage 一直显示已过期的「已达套餐上限」 */
  async clearError(): Promise<void> {
    if (!this.snapshot.lastError) return;
    await this.persist({ lastError: undefined });
    this.notify();
  }

  private async ensureHostId(): Promise<string> {
    if (isHostId(this.snapshot.hostId)) {
      return this.snapshot.hostId;
    }
    const hostId = createHostId();
    await this.persist({ hostId });
    return hostId;
  }

  private async getEndpoints(signal: AbortSignal): Promise<OidcEndpoints> {
    if (this.endpoints) {
      return this.endpoints;
    }
    const endpoints = await discoverEndpoints(this.http, AbortSignal.any([signal, this.options.signal]));
    this.endpoints = endpoints;
    return endpoints;
  }

  private async persist(patch: Partial<ChatGptSnapshot>): Promise<void> {
    if (this.options.signal.aborted) {
      return;
    }
    this.snapshot = { ...this.snapshot, ...patch };
    try {
      await this.data.writeData(snapshotToJson(this.snapshot));
    } catch (error) {
      if (!this.options.signal.aborted) {
        throw error;
      }
    }
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

function toAccessToken(credentials: Credentials): { readonly accessToken: string; readonly expiresAt: number } {
  return { accessToken: credentials.accessToken, expiresAt: credentials.accessTokenExpiresAt };
}

function accountSnapshot(credentials: Credentials): ChatGptAccountSnapshot {
  return {
    clientId: credentials.clientId,
    email: credentials.email,
    name: credentials.name,
    planType: credentials.planType,
    planUsageEnabled: credentials.scopes.includes(PLAN_USAGE_SCOPE),
    accessTokenExpiresAt: credentials.accessTokenExpiresAt,
    savedAt: credentials.savedAt,
  };
}

/** 回调签发的 client_id 必须与本次所选登记一致；新登记缺失签发 ID 视为注册未完成 */
function resolveClientId(selected: string | undefined, callbackClientId: string | undefined): string {
  if (selected) {
    if (callbackClientId && callbackClientId !== selected) {
      throw new SiwcError('client_mismatch', 'ChatGPT returned a different client registration than the selected account.');
    }
    return selected;
  }
  if (!callbackClientId) {
    throw new SiwcError('registration_incomplete', 'ChatGPT did not issue a client ID for this registration.');
  }
  return callbackClientId;
}

function readCredentials(raw: string | null | undefined): Credentials | undefined {
  if (!raw || !raw.trim()) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return undefined;
    }
    const value = parsed as Record<string, unknown>;
    const strings = ['clientId', 'subject', 'idToken', 'accessToken'] as const;
    if (
      value.version !== 1 ||
      !isIssuedClientId(value.clientId) ||
      strings.some((key) => typeof value[key] !== 'string' || !(value[key] as string).trim()) ||
      (value.refreshToken !== undefined && (typeof value.refreshToken !== 'string' || !value.refreshToken.trim())) ||
      !Array.isArray(value.scopes) ||
      value.scopes.some((scope) => typeof scope !== 'string')
    ) {
      return undefined;
    }
    return value as unknown as Credentials;
  } catch {
    return undefined;
  }
}
