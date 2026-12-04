import { Plugin } from '@obsidian-components/ai-api';
import type { ModelProviderFactory } from '@obsidian-components/ai-api';
import { createElement } from 'react';
import { createReactView, mountSettingsView } from 'ai-plugin-kit';
import { AsyncLocalStorage } from 'node:async_hooks';
import { COPILOT_API_BASE, CopilotAuth, type SecretStorage } from './auth';
import { createCopilotFactory } from './factory';
import { selectCopilotText } from './i18n';
import { CopilotSettingsView, type CopilotSettingsInput } from './settingsView';
import { copilotMatches, createCopilotHttpClient, type CopilotShared } from './transport';

const INJECT = ['obsidianApp'] as const;

/** 卸载资源：后注册先释放；一个失败仍释放其余，汇总抛出 */
async function releaseAll(resources: Array<() => void | Promise<void>>): Promise<void> {
  const errors: unknown[] = [];
  for (const release of resources.splice(0).reverse()) {
    try {
      await release();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length) {
    throw new AggregateError(errors, 'Copilot plugin resources failed to release');
  }
}

/**
 * GitHub Copilot 模型接入（无用量/配额检查，额度由 ai-usage 插件负责）。
 * 结构：CopilotAuth（设备流 + 令牌缓存 + 恢复码）→ 共享传输（HTTP 注入授权）→ copilot 工厂
 * （按 /models 目录的 supported_endpoints 委托 openai-compatible 实现）→ 官方皮肤设置视图。
 */
export default class CopilotPlugin extends Plugin<typeof INJECT> {
  static inject = INJECT;

  private readonly resources: Array<() => void | Promise<void>> = [];

  async onResolving(): Promise<void> {
    const obsidianApp = this.dependencies.obsidianApp as { readonly secretStorage?: unknown };
    if (!obsidianApp.secretStorage) {
      throw new Error('GitHub Copilot requires Obsidian 1.11.4 or later for secret storage');
    }
    const { app, signal } = this.api;
    const auth = new CopilotAuth(app.httpClient, obsidianApp.secretStorage as SecretStorage);
    const httpClients = this.api.getService('httpClients');
    if (!httpClients) {
      throw new Error('HTTP client selection service is unavailable');
    }
    const compatible = app.modelProviderManager.providerFactories.find(
      (factory): factory is ModelProviderFactory => factory.type === 'openai-compatible',
    );
    if (!compatible) {
      throw new Error('OpenAI-compatible model provider is unavailable');
    }
    const shared: CopilotShared = {
      auth,
      catalog: new Map(),
      reasoning: new AsyncLocalStorage(),
      http: app.httpClient,
      signal,
    };
    const text = selectCopilotText(app.i18n.language);

    this.resources.push(httpClients.installClient(createCopilotHttpClient(shared), copilotMatches, signal));
    app.modelProviderManager.registerProviderFactory(createCopilotFactory(shared, compatible));
    this.resources.push(() => app.modelProviderManager.unregisterProviderFactory('copilot'));
    const templateToken = app.modelProviderTemplateManager.register({
      id: 'copilot',
      name: 'GitHub Copilot',
      description: text.pluginDescription,
      type: 'copilot',
      baseUrl: COPILOT_API_BASE,
    });
    this.resources.push(() => app.modelProviderTemplateManager.unregister(templateToken));

    const Form = createReactView((input: CopilotSettingsInput) => createElement(CopilotSettingsView, input));
    mountSettingsView(this.api, Form, () => ({ auth, data: this.api, signal, text }));
  }

  async onDisposing(): Promise<void> {
    await releaseAll(this.resources);
  }
}
