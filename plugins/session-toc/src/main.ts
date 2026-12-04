import { Plugin } from '@obsidian-components/ai-api';
import type { AiApp, ConversationViewProps, PluginManifest, View } from '@obsidian-components/ai-api';
import { createElement } from 'react';
import { createReactView, mountSettingsView, SettingsStore } from 'ai-plugin-kit';
import { loadSettings, type PluginSettings } from './settings';
import { SessionDirectorySettingsView } from './settingsView';
import { createTocBlockRenderer } from './tocView';

const INJECT = ['conversationViewService', 'transcriptFactory'] as const;

export default class SessionDirectoryPlugin extends Plugin<typeof INJECT> {
  static inject = INJECT;

  private static readonly BLOCK_ID = 'session-toc.toc';

  private store?: SettingsStore<PluginSettings>;

  async onResolving(): Promise<void> {
    const { api } = this;
    this.store = new SettingsStore(api, loadSettings(await api.readData()), loadSettings);
    const { conversationViewService, transcriptFactory } = this.dependencies;

    conversationViewService.registerBlock({
      id: SessionDirectoryPlugin.BLOCK_ID,
      order: 2000,
      renderer: createTocBlockRenderer(transcriptFactory, this.store),
    } satisfies View<ConversationViewProps>);

    this.provideSettingsView(api, this.store);
  }

  async onDisposing(): Promise<void> {
    // 释放本插件直接持有的注册（面板块 / 设置视图由框架代管）
    this.dependencies.conversationViewService.unregisterBlock(SessionDirectoryPlugin.BLOCK_ID);
    this.store = undefined;
  }

  private provideSettingsView(
    api: SessionDirectoryPlugin['api'],
    store: SettingsStore<PluginSettings>,
  ): void {
    const Form = createReactView((input: {
      store: SettingsStore<PluginSettings>;
      app: AiApp;
      manifest: PluginManifest;
    }) => createElement(SessionDirectorySettingsView, input));
    mountSettingsView(api, Form, () => ({ app: api.app, manifest: api.manifest, store }));
  }
}
