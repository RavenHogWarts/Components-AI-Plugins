import type { ModelInfo } from '@obsidian-components/ai-api';
import { API_ORIGIN, SiwcError } from './siwc';
import { INTERNAL_HEADER, MODELS_PATH, type ChatGptShared } from './transport';

/** /v1/models 目录缓存；refresh 为强制重新拉取（设置页「刷新」/切号后） */
export interface ChatGptCatalog {
  models?: readonly ModelInfo[];
  fetchedAt: number;
}

/** 目录缓存有效期：模型列表变化不频繁，避免每次打开选择器都打接口 */
export const CATALOG_TTL_MS = 5 * 60 * 1000;

/** GET /v1/models → 标准 ModelInfo 列表：只保留 visibility=list 的条目并保持服务端顺序 */
export function parseChatGptModels(body: ArrayBuffer | string): ModelInfo[] {
  let payload: unknown;
  try {
    payload = JSON.parse(typeof body === 'string' ? body : new TextDecoder().decode(body));
  } catch {
    return [];
  }
  const models = isRecord(payload) && Array.isArray(payload.models) ? payload.models : [];
  const result: ModelInfo[] = [];
  for (const entry of models) {
    if (!isRecord(entry) || !nonEmpty(entry.slug) || entry.visibility !== 'list') {
      continue;
    }
    const info: Record<string, unknown> = { modelId: entry.slug };
    const name = nonEmpty(entry.display_name);
    if (name) {
      info.name = name;
    }
    const efforts = effortsOf(entry.supported_reasoning_levels);
    if (efforts.length) {
      info.reasoning = { efforts, toggle: true };
    }
    result.push(info as unknown as ModelInfo);
  }
  return result;
}

/** 账号可用的模型列表（经共享传输：授权、错误记录都走同一条链路） */
export async function listChatGptModels(
  shared: ChatGptShared,
  signal?: AbortSignal,
  refresh = false,
): Promise<readonly ModelInfo[]> {
  const { catalog } = shared;
  if (!refresh && catalog.models && Date.now() - catalog.fetchedAt < CATALOG_TTL_MS) {
    return catalog.models;
  }
  const response = await shared.http.request({
    url: `${API_ORIGIN}${MODELS_PATH}`,
    method: 'GET',
    headers: { [INTERNAL_HEADER]: '1', Accept: 'application/json' },
    signal: signal ? AbortSignal.any([signal, shared.signal]) : shared.signal,
  });
  if (response.status !== 200) {
    throw new SiwcError(`http_${response.status}`, describe(response.body), response.status);
  }
  const models = parseChatGptModels(response.body);
  if (!models.length) {
    throw new SiwcError('invalid_models_response', 'ChatGPT returned no usable models for this account.');
  }
  catalog.models = models;
  catalog.fetchedAt = Date.now();
  return models;
}

function effortsOf(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const efforts = value
    .map((level) => (isRecord(level) ? nonEmpty(level.effort) : nonEmpty(level)))
    .filter((effort): effort is string => Boolean(effort));
  return [...new Set(efforts)];
}

function describe(body: ArrayBuffer): string {
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder().decode(body));
  } catch {
    data = undefined;
  }
  if (isRecord(data)) {
    const error = isRecord(data.error) ? data.error : undefined;
    const text = nonEmpty(error?.message) ?? nonEmpty(data.detail);
    if (text) {
      return text;
    }
  }
  return 'The ChatGPT model list could not be loaded.';
}

function nonEmpty(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
