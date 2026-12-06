import type {
  ModelClient,
  ModelInfo,
  ModelProviderClient,
  ModelProviderConfig,
  ModelProviderFactory,
  WebFetchInput,
  WebSearchInput,
} from '@obsidian-components/ai-api';
import { API_BASE } from './siwc';
import { listChatGptModels } from './models';
import { INTERNAL_HEADER, type ChatGptShared } from './transport';

/** 单个 ChatGPT 配置绑定的客户端：推理委托 openai-compatible（openai_responses），目录走 SIWC 的 /v1/models */
class ChatGptProviderClient implements ModelProviderClient {
  readonly config: ModelProviderConfig;

  private readonly delegate: ModelProviderClient;

  constructor(config: ModelProviderConfig, compatible: ModelProviderFactory, private readonly shared: ChatGptShared) {
    this.config = config;
    this.delegate = compatible.create(delegatedConfig(config));
  }

  /**
   * 模型目录；不可达（未登录、套餐未启用、网络）时回退空列表而不是抛错，
   * 让用户能先在模型服务商里添加 ChatGPT，登录后再从列表选模型（官方 chatgpt-plan 同样回退）。
   * 设置页的「模型」行走 listChatGptModels，仍会显示具体原因。
   */
  listModelInfos(signal?: AbortSignal): Promise<readonly ModelInfo[]> {
    return listChatGptModels(this.shared, signal).catch(() => []);
  }

  /** 目录不可达时退回仅含 ID 的信息，不阻断创建客户端 */
  async getModelInfo(modelId: string, signal?: AbortSignal): Promise<ModelInfo> {
    const models = await listChatGptModels(this.shared, signal).catch(() => undefined);
    return models?.find((model) => model.modelId === modelId) ?? { modelId };
  }

  async createModelClient(modelId: string, signal?: AbortSignal): Promise<ModelClient> {
    const client = await this.delegate.createModelClient(modelId, signal);
    const info = await this.getModelInfo(modelId, signal);
    return info.reasoning || info.name ? withInfo(client, info) : client;
  }
}

/** 构造注册到 modelProviderManager 的 chatgpt 工厂（create 不触发 I/O；授权与传输在装载时共享） */
export function createChatGptFactory(shared: ChatGptShared, compatible: ModelProviderFactory): ModelProviderFactory {
  return {
    type: 'chatgpt',
    name: 'ChatGPT',
    // 带 apiFormat 的配置归 openai-compatible 处理（与其 match 规则互斥）
    match: (config) => config.type === 'chatgpt' && !('apiFormat' in config && config.apiFormat !== undefined),
    create: (config) => {
      if (config.baseUrl !== API_BASE) {
        throw new Error('ChatGPT requires its original API URL');
      }
      return new ChatGptProviderClient(config, compatible, shared);
    },
  };
}

/** 委托配置：类型/格式/地址固定，保留模型与选项，移除凭据（传输层统一注入）并打内部标记 */
function delegatedConfig(config: ModelProviderConfig): ModelProviderConfig {
  const base: Record<string, unknown> = { ...config };
  delete base.apiKey;
  return {
    ...base,
    type: 'openai-compatible',
    apiFormat: 'openai_responses',
    baseUrl: API_BASE,
    options: { extraHeaders: { [INTERNAL_HEADER]: '1' } },
  } as unknown as ModelProviderConfig;
}

/** 以目录信息覆盖能力快照（显示名、推理档位）；其余成员原样转交 */
function withInfo(client: ModelClient, info: ModelInfo): ModelClient {
  return {
    ref: client.ref,
    config: client.config,
    info,
    generate: (request) => client.generate(request),
    stream: (request) => client.stream(request),
    ...(client.close ? { close: () => client.close?.() } : {}),
    ...(client.webSearch ? { webSearch: (input: WebSearchInput) => client.webSearch!(input) } : {}),
    ...(client.webFetch ? { webFetch: (input: WebFetchInput) => client.webFetch!(input) } : {}),
  };
}
