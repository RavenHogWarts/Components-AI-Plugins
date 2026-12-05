import { Plugin } from '@obsidian-components/ai-api';
import type { AiApp, ModelProviderConfig, ModelProviderEvent, PluginManifest } from '@obsidian-components/ai-api';
import { createElement } from 'react';
import { createReactView, mountSettingsView, PollingStore, SettingsStore } from 'ai-plugin-kit';
import {
  canSpawnProcesses,
  fetchChatgptReading,
  fetchCodexReading,
  fetchCopilotReading,
  fetchDeepseekReading,
  fetchGlmReading,
  probeCodex,
  type Reading,
} from './fetchers';
import {
  CHATGPT_PLUGIN_NAME,
  classifyConnections,
  codexTarget,
  COPILOT_TOKEN_SECRET,
  type UsageTarget,
} from './providers';
import { isEnabled, loadSettings, type FooterPosition, type PluginSettings } from './settings';
import { AiUsageSettingsView } from './settingsView';
import type { ProviderStatus } from './store';
import { UsageStatusView } from './statusView';

const INJECT = ['modelProviderManager'] as const;

interface ComposerFooterItem {
  id: string;
  order?: number;
  renderer: unknown;
}

interface ComposerFooterService {
  registerFooterItem(item: ComposerFooterItem): void;
  unregisterFooterItem(id: string): void;
}

const STATUS_ITEM_ID = 'ai-usage';

/** 供应商配置的增删改都会改变可识别的用量来源，任一事件到达即重读快照 */
const PROVIDER_EVENT_TYPES = [
  'model.provider.added',
  'model.provider.updated',
  'model.provider.removed',
  'model.providers.changed',
] as const satisfies readonly ModelProviderEvent['type'][];

function footerOrderOf(position: FooterPosition): number {
  return position === 'left' ? -2000 : position === 'right' ? 2000 : 10;
}

function failureMessage(error: unknown, target: UsageTarget): string {
  const status = (error as { status?: number } | null)?.status;
  const hint =
    target.kind === 'glm'
      ? '请检查该连接的 GLM API Key'
      : target.kind === 'deepseek'
        ? '请检查该连接的 DeepSeek API Key'
        : target.kind === 'copilot'
          ? '请先在 GitHub Copilot 插件中完成授权'
          : target.kind === 'chatgpt'
            ? '请先在 ChatGPT 插件中完成登录'
            : '请先安装并运行 codex login';
  if (status === 401 || status === 403) return `认证失败（HTTP ${status}）：${hint}`;
  return error instanceof Error ? error.message : String(error);
}

export default class AiUsagePlugin extends Plugin<typeof INJECT> {
  static inject = INJECT;

  private settingsStore?: SettingsStore<PluginSettings>;
  private usageStore?: PollingStore<readonly ProviderStatus[]>;
  private readonly resources: Array<() => void> = [];
  private codexProbes = new Map<string, Promise<boolean>>();
  /** 已保存供应商配置的快照。getProviders 是异步的，而用量目标列表需要同步读取 */
  private providers: readonly ModelProviderConfig[] = [];

  async onResolving(): Promise<void> {
    const { api } = this;
    const app = api.app;
    const modelProviderManager = this.dependencies.modelProviderManager;

    // Copilot 用量凭据由 copilot 插件写入 Obsidian secretStorage（可选服务）
    const obsidianApp = api.getService('obsidianApp') as
      | { secretStorage?: { getSecret?(key: string): string | null } }
      | undefined;
    const readCopilotToken = (): string => {
      const token = obsidianApp?.secretStorage?.getSecret?.(COPILOT_TOKEN_SECRET);
      return typeof token === 'string' && token.trim() ? token.trim() : '';
    };
    const requireCopilotToken = (): string => {
      const token = readCopilotToken();
      if (!token) throw new Error('请先在 GitHub Copilot 插件中完成授权');
      return token;
    };

    // ChatGPT 套餐状态来自 chatgpt 插件 data.json 的非敏感快照（pluginManager 为可选服务）
    const pluginManager = api.getService('pluginManager') as
      | { readData?(name: string): Promise<unknown> }
      | undefined;
    const readChatGptSnapshot = (): Promise<unknown> => {
      if (!pluginManager?.readData) throw new Error('当前应用不支持读取 ChatGPT 插件数据');
      return pluginManager.readData(CHATGPT_PLUGIN_NAME);
    };

    this.settingsStore = new SettingsStore(api, loadSettings(await api.readData()), loadSettings);
    const settingsStore = this.settingsStore;
    this.providers = await modelProviderManager.getProviders();
    if (api.signal.aborted) return;

    const probe = (command: string): Promise<boolean> => {
      const key = command.length > 0 ? command : 'codex';
      let cached = this.codexProbes.get(key);
      if (!cached) {
        cached = probeCodex(key).catch(() => false);
        this.codexProbes.set(key, cached);
      }
      return cached;
    };

    const getTargets = (): UsageTarget[] => {
      const settings = settingsStore.getSettings();
      const list = classifyConnections(this.providers);
      const wantsCodex = canSpawnProcesses();
      return wantsCodex
        ? [...list, codexTarget(settings.codexCommandPath)]
        : list;
    };
    // 按目标分发到对应读取实现（保持行为一致，仅提取以便阅读）
    const readTarget = async (target: UsageTarget, codexCommandPath: string): Promise<Reading> => {
      if (target.kind === 'glm') return fetchGlmReading(app.httpClient, target);
      if (target.kind === 'deepseek') return fetchDeepseekReading(app.httpClient, target);
      if (target.kind === 'copilot') return fetchCopilotReading(app.httpClient, requireCopilotToken());
      if (target.kind === 'chatgpt') return fetchChatgptReading(readChatGptSnapshot);
      return fetchCodexReading(codexCommandPath);
    };
    // Codex 可用性放在 read() 内探测（结果按命令缓存）：避免每次列出目标都 spawn 一次探测进程
    const read = async (): Promise<readonly ProviderStatus[]> => {
      const settings = settingsStore.getSettings();
      const codexReady = await probe(settings.codexCommandPath);
      const targets = getTargets()
        .filter((target) => target.kind !== 'codex' || codexReady)
        .filter((target) => isEnabled(settings, target.key));
      return Promise.all(
        targets.map(async (target): Promise<ProviderStatus> => {
          const base = { key: target.key, title: target.title, subtitle: target.subtitle, kind: target.kind };
          try {
            const reading = await readTarget(target, settings.codexCommandPath);
            return { ...base, result: { type: 'ok', reading } };
          } catch (error) {
            return { ...base, result: { type: 'error', message: failureMessage(error, target) } };
          }
        }),
      );
    };

    this.usageStore = new PollingStore<readonly ProviderStatus[]>(
      read,
      () => settingsStore.getSettings().pollMinutes * 60_000,
      api.signal,
      [],
    );
    const usageStore = this.usageStore;
    usageStore.start();

    // 供应商配置变化：刷新来源快照并立即重查，设置页的目标开关也随之更新
    for (const type of PROVIDER_EVENT_TYPES) {
      this.resources.push(
        modelProviderManager.on(type, () => void this.refreshProviders()),
      );
    }

    // Composer 底部状态项（可选服务；停靠位置由设置决定，变更时重注册）
    const footer = api.getService('composerViewService') as ComposerFooterService | undefined;
    const registerFooter = (position: FooterPosition): void => {
      if (!footer) return;
      footer.unregisterFooterItem(STATUS_ITEM_ID);
      const renderer = createReactView(() =>
        createElement(UsageStatusView, {
          store: usageStore,
          settingsStore,
          onManualRefresh: () => {
            void usageStore.refresh();
          },
        }),
      );
      const item: ComposerFooterItem = { id: STATUS_ITEM_ID, order: footerOrderOf(position), renderer };
      footer.registerFooterItem(item);
    };
    if (footer) {
      registerFooter(settingsStore.getSettings().footerPosition);
      this.resources.push(() => footer.unregisterFooterItem(STATUS_ITEM_ID));
    }

    // 设置变化：通知界面重渲染；开关/命令路径变化立即重查，位置变化重注册
    let lastReaction = { disabled: '', codexCommandPath: '', footerPosition: '' };
    const syncReaction = (): void => {
      const settings = settingsStore.getSettings();
      usageStore.notify();
      const next = {
        disabled: [...settings.disabled].sort().join(','),
        codexCommandPath: settings.codexCommandPath,
        footerPosition: settings.footerPosition,
      };
      if (next.disabled !== lastReaction.disabled || next.codexCommandPath !== lastReaction.codexCommandPath) {
        void usageStore.refresh();
      }
      if (next.footerPosition !== lastReaction.footerPosition) {
        registerFooter(settings.footerPosition);
      }
      lastReaction = next;
    };
    syncReaction();
    this.resources.push(settingsStore.subscribe(syncReaction));

    // markdownRenderer 可选：设置说明块用它渲染 MD/HTML，缺失时说明块回退纯文本
    const markdownRenderer = api.getService('markdownRenderer') as
      | { render(content: string, container: HTMLElement, signal: AbortSignal): Promise<void> }
      | undefined;
    const renderMarkdown = markdownRenderer
      ? (content: string, container: HTMLElement, signal: AbortSignal): Promise<void> =>
          markdownRenderer.render(content, container, signal)
      : undefined;
    const Form = createReactView((input: {
      store: SettingsStore<PluginSettings>;
      app: AiApp;
      manifest: PluginManifest;
      getTargets: () => readonly UsageTarget[];
      renderMarkdown?: (content: string, container: HTMLElement, signal: AbortSignal) => Promise<void>;
    }) => createElement(AiUsageSettingsView, input));
    mountSettingsView(api, Form, () => ({
      app,
      manifest: api.manifest,
      store: settingsStore,
      getTargets,
      renderMarkdown,
    }));
  }

  /** 重新读取供应商配置快照；来源可能增减，随后立即重查用量 */
  private async refreshProviders(): Promise<void> {
    const providers = await this.dependencies.modelProviderManager.getProviders();
    if (this.api.signal.aborted) return;
    this.providers = providers;
    void this.usageStore?.refresh();
  }

  async onDisposing(): Promise<void> {
    this.usageStore?.stop();
    this.usageStore = undefined;
    for (const release of this.resources.splice(0).reverse()) release();
  }
}
