import { Plugin } from '@obsidian-components/ai-api';
import type { ModelProviderFactory } from '@obsidian-components/ai-api';
import { createElement } from 'react';
import { createReactView, mountSettingsView } from 'ai-plugin-kit';
import { ChatGptAuth, type SecretStorage } from './auth';
import { createChatGptFactory } from './factory';
import { selectChatGptText } from './i18n';
import { listChatGptModels } from './models';
import { ChatGptSettingsView, type ChatGptSettingsInput } from './settingsView';
import { API_BASE } from './siwc';
import { chatgptMatches, createChatGptHttpClient, type ChatGptShared } from './transport';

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
    throw new AggregateError(errors, 'ChatGPT plugin resources failed to release');
  }
}

/**
 * ChatGPT（Sign in with ChatGPT）模型接入；额度与用量展示归 ai-usage 插件。
 * 结构：ChatGptAuth（浏览器 OAuth + loopback 回调 + 刷新/撤销）→ 共享传输（Bearer 注入、SIWC 请求体改写、SSE 聚合）
 * → chatgpt 工厂（委托 openai-compatible 的 openai_responses 实现）→ 官方皮肤设置视图。
 * 凭据只存 Obsidian secretStorage，data.json 只留非敏感快照。
 */
export default class ChatgptPlugin extends Plugin<typeof INJECT> {
  static inject = INJECT;

  private readonly resources: Array<() => void | Promise<void>> = [];
  private auth?: ChatGptAuth;

  async onResolving(): Promise<void> {
    const obsidianApp = this.dependencies.obsidianApp as { readonly secretStorage?: unknown };
    if (!obsidianApp.secretStorage) {
      throw new Error('ChatGPT sign-in requires Obsidian 1.11.4 or later for secret storage');
    }
    const { app, signal } = this.api;
    const auth = new ChatGptAuth(app.httpClient, obsidianApp.secretStorage as SecretStorage, this.api, {
      // agent_name_hint 必须是应用真名且跨安装一致：用户在授权页看到并可以修改，仅用于展示
      agentName: 'Obsidian Components',
      signal,
    });
    await auth.load();
    signal.throwIfAborted();
    this.auth = auth;

    const httpClients = this.api.getService('httpClients');
    const compatible = app.modelProviderManager.providerFactories.find(
      (factory): factory is ModelProviderFactory => factory.type === 'openai-compatible',
    );
    if (!httpClients || !compatible) {
      throw new Error('HTTP client selection or the OpenAI-compatible model provider is unavailable');
    }
    const shared: ChatGptShared = { auth, http: app.httpClient, signal, catalog: { fetchedAt: 0 }, shape: { current: 'siwc' } };

    this.resources.push(httpClients.installClient(createChatGptHttpClient(shared), chatgptMatches, signal));
    app.modelProviderManager.registerProviderFactory(createChatGptFactory(shared, compatible));
    this.resources.push(() => app.modelProviderManager.unregisterProviderFactory('chatgpt'));
    const templateToken = app.modelProviderTemplateManager.register({
      id: 'chatgpt',
      name: 'ChatGPT',
      description: selectChatGptText(app.i18n.language).pluginDescription,
      type: 'chatgpt',
      baseUrl: API_BASE,
    });
    this.resources.push(() => app.modelProviderTemplateManager.unregister(templateToken));

    const text = selectChatGptText(app.i18n.language);
    const Form = createReactView((input: ChatGptSettingsInput) => createElement(ChatGptSettingsView, input));
    mountSettingsView(this.api, Form, () => ({
      auth,
      signal,
      text,
      language: app.i18n.language,
      listModels: (refresh: boolean) => listChatGptModels(shared, undefined, refresh),
    }));
  }

  async onDisposing(): Promise<void> {
    // 设置视图由框架卸载（其 unmount 会取消进行中的登录）；这里先中断仍挂起的授权监听，再释放注册
    this.auth?.cancelSignIn();
    this.auth = undefined;
    await releaseAll(this.resources);
  }
}
