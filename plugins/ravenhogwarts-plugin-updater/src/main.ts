import { Plugin } from '@obsidian-components/ai-api';
import type { FileApi, HttpClient, PluginInfo, PluginManager } from '@obsidian-components/ai-api';
import { createElement } from 'react';
import { createReactView, mountSettingsView } from 'ai-plugin-kit';
import { PackageInstaller } from './installer';
import { ListButtons } from './listButtons';
import { BRAND, currentVersionOf, displayNameOf, errorMessage, isUpdatable } from './manifest';
import { PluginUpdaterSettings, type SettingsInput } from './settings';
import { compareVersions } from './semver';
import { UpdateSource, type ReleaseCache } from './source';
import { UpdateStore } from './store';
import { createUi, type Ui } from './ui';

/** 启动后延迟自动检查：避开应用启动期的批量读写，也不拖慢启动。 */
const AUTO_CHECK_DELAY_MS = 5000;

const SettingsForm = createReactView<SettingsInput>((input) =>
  createElement(PluginUpdaterSettings, input),
);

export default class PluginUpdaterPlugin extends Plugin {
  static inject = ['pluginManager', 'httpClient', 'files'] as const;

  private pm!: PluginManager;
  private readonly store = new UpdateStore();
  private source!: UpdateSource;
  private installer!: PackageInstaller;
  private ui!: Ui;
  private buttons!: ListButtons;
  private releasePlugins?: () => void;
  private readyTimer?: ReturnType<typeof setTimeout>;

  async onResolving(): Promise<void> {
    const pm = this.dependencies['pluginManager'] as PluginManager | undefined;
    const http = this.dependencies['httpClient'] as HttpClient | undefined;
    const files = this.dependencies['files'] as FileApi | undefined;
    if (!pm || !http || !files) return;
    this.pm = pm;
    this.source = new UpdateSource(http);
    this.installer = new PackageInstaller(http, files);
    this.ui = createUi();
    this.buttons = new ListButtons({
      tracked: () => this.tracked(),
      store: this.store,
      onClick: (name) => void this.activate(name),
    });
    this.buttons.start();

    // 重载后清单版本变化，列表行重渲染，需重新匹配并刷新按钮状态
    this.releasePlugins = this.pm.on('plugin.updated', () => this.buttons.scan());

    mountSettingsView<SettingsInput>(this.api, SettingsForm, () => ({
      store: this.store,
      tracked: () => this.tracked(),
      onCheckAll: () => void this.checkAll(),
      onActivate: (name) => void this.activate(name),
    }));
  }

  onApplicationReady(): void {
    this.readyTimer = setTimeout(() => {
      this.readyTimer = undefined;
      void this.checkAll();
    }, AUTO_CHECK_DELAY_MS);
  }

  async onDisposing(): Promise<void> {
    if (this.readyTimer != null) clearTimeout(this.readyTimer);
    this.readyTimer = undefined;
    this.releasePlugins?.();
    this.releasePlugins = undefined;
    this.buttons?.destroy();
    this.ui?.destroy();
  }

  private tracked(): PluginInfo[] {
    return this.pm.list().filter(isUpdatable);
  }

  private async checkAll(): Promise<void> {
    const infos = this.tracked();
    if (infos.length === 0 || this.store.getSnapshot().busy) return;
    this.store.beginAll();
    try {
      const cache: ReleaseCache = new Map();
      await Promise.all(infos.map((info) => this.checkOne(info, cache)));
    } finally {
      if (!this.api.signal.aborted) this.store.endAll();
    }
  }

  private async checkOne(info: PluginInfo, cache?: ReleaseCache): Promise<void> {
    const name = info.manifest.name;
    this.store.set(name, { state: 'checking' });
    try {
      const candidate = await this.source.latest(info, this.api.signal, cache);
      const checkedAt = Date.now();
      if (candidate && compareVersions(candidate.version, currentVersionOf(info)) > 0) {
        this.store.set(name, {
          state: 'available',
          latest: candidate.version,
          url: candidate.url,
          notes: candidate.notes,
          checkedAt,
        });
      } else {
        this.store.set(name, { state: 'up-to-date', latest: candidate?.version ?? currentVersionOf(info), checkedAt });
      }
    } catch (error) {
      if (this.api.signal.aborted) return;
      this.store.set(name, { state: 'error', message: errorMessage(error) });
    }
  }

  /** 列表按钮 / 设置视图入口：未检查或已过期则先检查，再按结果提示或进入更新确认。 */
  private async activate(name: string): Promise<void> {
    const info = this.tracked().find((item) => item.manifest.name === name);
    if (!info) return;
    let entry = this.store.get(name);
    if (!entry || entry.state === 'error' || entry.state === 'up-to-date') {
      await this.checkOne(info);
      if (this.api.signal.aborted) return;
      entry = this.store.get(name);
    }
    const display = displayNameOf(info);
    switch (entry?.state) {
      case 'available': {
        const notes = entry.notes ? `\n\n${entry.notes}` : '';
        const accepted = await this.ui.confirm({
          title: `更新 ${display}`,
          body: `${currentVersionOf(info)} → ${entry.latest}${notes}`,
          confirmLabel: '更新',
          footer: `由 ${BRAND} 提供（非官方）`,
        });
        if (accepted && !this.api.signal.aborted) await this.update(info, entry);
        break;
      }
      case 'up-to-date':
        this.ui.toast(`${BRAND}：${display} 已是最新版本（v${entry.latest}）`);
        break;
      case 'error':
        this.ui.toast(`${BRAND}：${display}：${entry.message}`, 'error');
        break;
      default:
        break;
    }
  }

  private async update(
    info: PluginInfo,
    entry: Extract<ReturnType<UpdateStore['get']>, { state: 'available' }>,
  ): Promise<void> {
    const name = info.manifest.name;
    this.store.set(name, { state: 'updating', latest: entry.latest });
    try {
      await this.installer.install(info, entry.url, this.api.signal);
      await this.pm.reload(name);
      // 自更新：reload 已结束本次加载，后续状态由新实例负责，不得再触碰旧 store/DOM
      if (this.api.signal.aborted) return;
      this.store.set(name, { state: 'up-to-date', latest: entry.latest, checkedAt: Date.now() });
      this.ui.toast(`${BRAND}：${displayNameOf(info)} 已更新到 v${entry.latest}`, 'success');
    } catch (error) {
      if (this.api.signal.aborted) return;
      const message = errorMessage(error);
      this.store.set(name, { state: 'error', message: `更新失败：${message}` });
      this.ui.toast(`${BRAND}：${displayNameOf(info)} 更新失败：${message}`, 'error');
    }
  }
}
