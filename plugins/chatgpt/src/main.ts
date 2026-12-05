import { Plugin } from '@obsidian-components/ai-api';
import { createElement } from 'react';
import { createReactView, mountSettingsView } from 'ai-plugin-kit';
import { ChatGptAuth, type SecretStorage } from './auth';
import { selectChatGptText } from './i18n';
import { ChatGptSettingsView, type ChatGptSettingsInput } from './settingsView';

const INJECT = ['obsidianApp'] as const;

/**
 * ChatGPT（Sign in with ChatGPT）模型接入。凭据只存 Obsidian secretStorage，data.json 只留非敏感快照。
 * 当前里程碑：授权链路（浏览器登录 → 127.0.0.1 回调 → 换码 → ID token 验签 → 刷新/撤销）与设置页；
 * 模型服务商工厂与推理传输在后续里程碑加入。
 */
export default class ChatgptPlugin extends Plugin<typeof INJECT> {
  static inject = INJECT;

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
    this.api.signal.throwIfAborted();
    this.auth = auth;

    const text = selectChatGptText(app.i18n.language);
    const Form = createReactView((input: ChatGptSettingsInput) => createElement(ChatGptSettingsView, input));
    mountSettingsView(this.api, Form, () => ({ auth, signal, text, language: app.i18n.language }));
  }

  async onDisposing(): Promise<void> {
    // 设置视图由框架卸载（其 unmount 会取消进行中的登录）；这里只中断仍挂起的授权监听
    this.auth?.cancelSignIn();
    this.auth = undefined;
  }
}
