import { Plugin } from '@obsidian-components/ai-api';
import type { AiApp, PluginManifest } from '@obsidian-components/ai-api';
import { createElement } from 'react';
import { loadSettings, type PluginSettings } from './settings';
import { createReactView, mountSettingsView, SettingsStore } from 'ai-plugin-kit';
import { LiveSessionTitleSettingsView } from './settingsView';
import { TitleService } from './titleService';

const INJECT = ['sessionManager', 'modelProviderManager', 'transcriptFactory'] as const;

/** 内置的首轮标题插件（plugin.auto-session-title）；按清单名（不带 plugin. 前缀）查询 */
const BUILTIN_TITLE_PLUGIN = 'auto-session-title';

export default class LiveSessionTitlePlugin extends Plugin<typeof INJECT> {
  static inject = INJECT;

  private store?: SettingsStore<PluginSettings>;
  private titleService?: TitleService;
  private releaseBuiltin?: () => void;
  /** 内置标题插件的启用状态。pluginManager.get 是异步的，运行期用事件维护快照供同步读取 */
  private builtinTitleEnabled = false;

  async onResolving(): Promise<void> {
    const { api } = this;
    this.store = new SettingsStore(api, loadSettings(await api.readData()), loadSettings);
    await this.watchBuiltinTitle();
    this.titleService = new TitleService(
      {
        sessionManager: this.dependencies.sessionManager,
        modelProviderManager: this.dependencies.modelProviderManager,
        transcriptFactory: this.dependencies.transcriptFactory,
        isBuiltinTitleEnabled: () => this.builtinTitleEnabled,
      },
      this.store.getSettings,
      api.signal,
    );
    this.titleService.start();
    this.provideSettingsView(api, this.store);
  }

  /** 读取内置标题插件的启用状态，并跟随其后续变化 */
  private async watchBuiltinTitle(): Promise<void> {
    const { pluginManager } = this.api.app;
    const apply = (info: { enabled: boolean } | undefined): void => {
      this.builtinTitleEnabled = info?.enabled === true;
    };
    apply(await pluginManager.get(BUILTIN_TITLE_PLUGIN));
    if (this.api.signal.aborted) return;
    this.releaseBuiltin = pluginManager.on('plugin.updated', ({ pluginName, current }) => {
      if (pluginName === BUILTIN_TITLE_PLUGIN) apply(current);
    });
  }

  async onDisposing(): Promise<void> {
    this.releaseBuiltin?.();
    this.releaseBuiltin = undefined;
    this.titleService?.dispose();
    this.titleService = undefined;
    this.store = undefined;
  }

  /** 与官方插件一致的设置视图挂载方式（React + 尺寸上下文，kit 公共件） */
  private provideSettingsView(api: LiveSessionTitlePlugin['api'], store: SettingsStore<PluginSettings>): void {
    const Form = createReactView((input: {
      store: SettingsStore<PluginSettings>;
      app: AiApp;
      manifest: PluginManifest;
    }) => createElement(LiveSessionTitleSettingsView, input));
    mountSettingsView(api, Form, () => ({ app: api.app, manifest: api.manifest, store }));
  }
}
