import type { JsonValue } from '@obsidian-components/ai-api';
import { isHostId, isIssuedClientId } from './siwc';

/**
 * 写入插件 data.json 的非敏感快照：供设置页展示，并供 ai-usage 插件经 pluginManager.readData('chatgpt') 读取。
 * 令牌、ID token 永远不进入这里（只在 secretStorage）。
 */
export interface ChatGptRegistration {
  /** 回调签发的 oaiapp_… 客户端 ID；登出后保留，便于同账号重新授权时跳过注册 */
  readonly clientId: string;
  readonly email?: string;
}

export interface ChatGptAccountSnapshot {
  readonly clientId: string;
  readonly email?: string;
  readonly name?: string;
  readonly planType?: string;
  /** 授予的 scope 是否含 chatgpt.tokens.use.direct；false 表示已登录但不能用套餐推理 */
  readonly planUsageEnabled: boolean;
  /** 访问令牌到期（毫秒时间戳），到期前自动刷新 */
  readonly accessTokenExpiresAt: number;
  /** 最近一次令牌响应时间；刷新令牌自此刻起 30 天内有效 */
  readonly savedAt: number;
}

export interface ChatGptErrorSnapshot {
  readonly code: string;
  readonly message?: string;
  readonly at: number;
}

export interface ChatGptSnapshot {
  readonly version: 1;
  /** 每台主机稳定的 ext_agent_host_id（urn:uuid:v4），首次登录前生成 */
  readonly hostId: string;
  readonly registration?: ChatGptRegistration;
  readonly account?: ChatGptAccountSnapshot;
  readonly lastError?: ChatGptErrorSnapshot;
}

/** 仅承载插件 data.json 读写的本地接口（PluginContext 已满足） */
export interface PluginData {
  readData(): Promise<JsonValue | undefined>;
  writeData(value: JsonValue): Promise<void>;
}

export function emptySnapshot(): ChatGptSnapshot {
  return { version: 1, hostId: '' };
}

export async function readSnapshot(data: PluginData): Promise<ChatGptSnapshot> {
  const saved = await data.readData();
  if (!isRecord(saved)) {
    return emptySnapshot();
  }
  const registration = record(saved.registration);
  const account = record(saved.account);
  const lastError = record(saved.lastError);
  return {
    version: 1,
    hostId: isHostId(saved.hostId) ? saved.hostId : '',
    registration: registration && isIssuedClientId(registration.clientId)
      ? { clientId: registration.clientId, email: optionalString(registration.email) }
      : undefined,
    account: account && isIssuedClientId(account.clientId)
      ? {
          clientId: account.clientId,
          email: optionalString(account.email),
          name: optionalString(account.name),
          planType: optionalString(account.planType),
          planUsageEnabled: account.planUsageEnabled === true,
          accessTokenExpiresAt: typeof account.accessTokenExpiresAt === 'number' ? account.accessTokenExpiresAt : 0,
          savedAt: typeof account.savedAt === 'number' ? account.savedAt : 0,
        }
      : undefined,
    lastError: lastError && typeof lastError.code === 'string'
      ? { code: lastError.code, message: optionalString(lastError.message), at: typeof lastError.at === 'number' ? lastError.at : 0 }
      : undefined,
  };
}

/** 整体替换 data.json；调用方先合并已有字段（readSnapshot → 展开 → 写回） */
export function snapshotToJson(snapshot: ChatGptSnapshot): JsonValue {
  return JSON.parse(JSON.stringify(snapshot)) as JsonValue;
}

function record(value: unknown): Record<string, unknown> | undefined {
  return isRecord(value) ? value : undefined;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
