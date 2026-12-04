import type {
  ModelClient,
  ModelInfo,
  ModelProviderClient,
  ModelProviderConfig,
  ModelProviderFactory,
  ModelStreamChunk,
  ReasoningOptions,
} from '@obsidian-components/ai-api';
import { AsyncLocalStorage } from 'node:async_hooks';
import { COPILOT_API_BASE } from './auth';
import { INTERNAL_HEADER, type CopilotModel, type CopilotShared } from './transport';

export type CopilotProtocol = 'chat' | 'responses' | 'messages';

/** 单个 Copilot 配置绑定的客户端：按协议委托给 openai-compatible 实现 */
class CopilotProviderClient implements ModelProviderClient {
  readonly config: ModelProviderConfig;

  private readonly delegates: Record<CopilotProtocol, ModelProviderClient>;
  private readonly protocolByModel = new Map<string, CopilotProtocol>();

  constructor(
    config: ModelProviderConfig,
    compatible: ModelProviderFactory,
    private readonly shared: CopilotShared,
  ) {
    this.config = config;
    const common = delegatedConfig(config);
    this.delegates = {
      chat: compatible.create({ ...common, apiFormat: 'openai_chat_completions', baseUrl: COPILOT_API_BASE }),
      responses: compatible.create({ ...common, apiFormat: 'openai_responses', baseUrl: COPILOT_API_BASE }),
      messages: compatible.create({ ...common, apiFormat: 'anthropic_messages', baseUrl: `${COPILOT_API_BASE}/v1` }),
    };
  }

  async listModelInfos(signal?: AbortSignal): Promise<readonly ModelInfo[]> {
    await this.ensureCatalog(signal);
    const apiBaseUrl = (await this.shared.auth.getValidToken()).apiBaseUrl;
    return [...(this.shared.catalog.get(apiBaseUrl) ?? new Map<string, CopilotModel>()).values()].map((model) => model.info);
  }

  async getModelInfo(modelId: string, signal?: AbortSignal): Promise<ModelInfo> {
    await this.ensureCatalog(signal);
    const apiBaseUrl = (await this.shared.auth.getValidToken()).apiBaseUrl;
    const cached = this.shared.catalog.get(apiBaseUrl)?.get(modelId);
    if (cached) {
      return cached.info;
    }
    return this.delegates.chat.getModelInfo(modelId, signal);
  }

  async createModelClient(modelId: string, signal?: AbortSignal): Promise<ModelClient> {
    const protocol = await this.resolveProtocol(modelId, signal);
    const client = await this.delegates[protocol].createModelClient(modelId, signal);
    return protocol === 'messages' ? wrapReasoning(client, this.shared.reasoning) : client;
  }

  /** 确保 /models 目录已入缓存（经共享传输请求，传输层负责授权与目录观测） */
  private async ensureCatalog(signal?: AbortSignal): Promise<void> {
    signal?.throwIfAborted();
    const apiBaseUrl = (await this.shared.auth.getValidToken()).apiBaseUrl;
    if (this.shared.catalog.has(apiBaseUrl)) {
      return;
    }
    const response = await this.shared.http.request({
      url: `${COPILOT_API_BASE}/models`,
      method: 'GET',
      headers: { [INTERNAL_HEADER]: '1', Accept: 'application/json' },
      signal,
    });
    signal?.throwIfAborted();
    if (response.status !== 200) {
      throw new Error(`GitHub Copilot model list failed (${response.status})`);
    }
    if (!this.shared.catalog.has(apiBaseUrl)) {
      throw new Error('Invalid Copilot model list');
    }
  }

  /** 解析模型 → 协议：按 /models 目录的 supported_endpoints（responses → /v1/messages → chat） */
  private async resolveProtocol(modelId: string, signal?: AbortSignal): Promise<CopilotProtocol> {
    const cached = this.protocolByModel.get(modelId);
    if (cached) {
      return cached;
    }
    await this.ensureCatalog(signal);
    const apiBaseUrl = (await this.shared.auth.getValidToken()).apiBaseUrl;
    const models = this.shared.catalog.get(apiBaseUrl);
    if (!models) {
      throw new Error('Invalid Copilot model list');
    }
    const endpoints = models.get(modelId)?.capabilities.endpoints ?? [];
    let protocol: CopilotProtocol;
    if (endpoints.some((endpoint) => endpoint === 'responses' || endpoint === '/responses')) {
      protocol = 'responses';
    } else if (endpoints.includes('/v1/messages')) {
      protocol = 'messages';
    } else if (!endpoints.length || endpoints.some((endpoint) => endpoint === 'chat_completions' || endpoint.endsWith('/chat/completions'))) {
      protocol = 'chat';
    } else {
      throw new Error(`No supported Copilot endpoint for model: ${modelId}`);
    }
    this.protocolByModel.set(modelId, protocol);
    return protocol;
  }
}

/** 构造注册到 modelProviderManager 的 copilot 工厂（create 不触发 I/O；授权与传输在装载时共享） */
export function createCopilotFactory(shared: CopilotShared, compatible: ModelProviderFactory): ModelProviderFactory {
  return {
    type: 'copilot',
    name: 'GitHub Copilot',
    match: (config) => config.type === 'copilot' && !('apiFormat' in config && config.apiFormat !== undefined),
    create: (config) => {
      if (config.baseUrl !== COPILOT_API_BASE) {
        throw new Error('GitHub Copilot requires its original API URL');
      }
      return new CopilotProviderClient(config, compatible, shared);
    },
  };
}

/** 构造 openai-compatible 委托配置：类型/格式/地址由协议决定，保留模型与选项，移除凭据（传输层统一注入） */
function delegatedConfig(config: ModelProviderConfig): ModelProviderConfig {
  const options = asOptions(config.options);
  const base = { ...config };
  delete base.apiKey;
  return {
    ...base,
    type: 'openai-compatible',
    options: {
      extraBody: (options?.extraBody ?? {}) as Record<string, unknown>,
      extraHeaders: { ...(options?.extraHeaders ?? {}), [INTERNAL_HEADER]: '1' },
    },
  };
}

function asOptions(value: unknown): { extraBody?: unknown; extraHeaders?: Record<string, string> } | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as { extraBody?: unknown; extraHeaders?: Record<string, string> }) : undefined;
}

/**
 * 让 /v1/messages 的 thinking 配置能读到逐请求推理：把 generate/stream 放进 ALS 上下文运行。
 * generate 是普通 async（run 包住整个调用）；stream 是异步迭代器，需逐个 next() 包进上下文。
 */
function wrapReasoning(client: ModelClient, reasoning: AsyncLocalStorage<ReasoningOptions | undefined>): ModelClient {
  return {
    ref: client.ref,
    config: client.config,
    info: client.info,
    close: client.close ? () => client.close!() : undefined,
    webSearch: client.webSearch,
    webFetch: client.webFetch,
    async generate(request) {
      return reasoning.run(request.reasoning, () => client.generate(request));
    },
    stream(request) {
      return wrapIterator(reasoning, request.reasoning, client.stream(request));
    },
  };
}

function wrapIterator(
  reasoning: AsyncLocalStorage<ReasoningOptions | undefined>,
  context: ReasoningOptions | undefined,
  source: AsyncIterable<ModelStreamChunk>,
): AsyncIterable<ModelStreamChunk> {
  const iterator = source[Symbol.asyncIterator]();
  const returnMethod = iterator.return?.bind(iterator);
  const throwMethod = iterator.throw?.bind(iterator);
  const self = {
    async next(): Promise<IteratorResult<ModelStreamChunk>> {
      return reasoning.run(context, () => iterator.next());
    },
    async return(): Promise<IteratorResult<ModelStreamChunk>> {
      return returnMethod ? reasoning.run(context, () => returnMethod()) : { done: true as const, value: undefined };
    },
    async throw(error?: unknown): Promise<IteratorResult<ModelStreamChunk>> {
      return throwMethod ? reasoning.run(context, () => throwMethod(error)) : { done: true as const, value: undefined };
    },
    [Symbol.asyncIterator](): AsyncIterator<ModelStreamChunk> {
      return self;
    },
  };
  return self;
}
