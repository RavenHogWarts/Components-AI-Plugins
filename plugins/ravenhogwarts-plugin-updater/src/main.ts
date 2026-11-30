import { Plugin } from '@obsidian-components/ai-api';
import type { FileApi, HttpClient, PluginInfo, PluginManager } from '@obsidian-components/ai-api';
import { createElement } from 'react';
import { createReactView, mountSettingsView, SettingsStore } from 'ai-plugin-kit';
import { PackageInstaller } from './installer';
import { ListButtons } from './listButtons';
import { BRAND, currentVersionOf, displayNameOf, errorMessage, isExternal, readUpdateUrl } from './manifest';
import { PluginUpdaterSettings, type SettingsInput, type UpdateSettings } from './settings';
import { compareVersions } from './semver';
import { parseGithubRepo, pickFromReleases, UpdateSource, type ReleaseCache } from './source';
import { UpdateStore } from './store';
import { createUi, type Ui } from './ui';

/** 启动后延迟自动检查：避开应用启动期的批量读写，也不拖慢启动。 */
const AUTO_CHECK_DELAY_MS = 5000;

const SettingsForm = createReactView<SettingsInput>((input) =>
  createElement(PluginUpdaterSettings, input),
);

type AvailableEntry = Extract<ReturnType<UpdateStore['get']>, { state: 'available' }>;

export default class PluginUpdaterPlugin extends Plugin {
  static inject = ['pluginManager', 'httpClient', 'files'] as const;

  private pm!: PluginManager;
  private readonly store = new UpdateStore();
  private preferences!: SettingsStore<UpdateSettings>;
  private source!: UpdateSource;
  private installer!: PackageInstaller;
  private ui!: Ui;
  private buttons!: ListButtons;
  private releasePlugins?: () => void;
  private releasePreferences?: () => void;
  private readyTimer?: ReturnType<typeof setTimeout>;
  /** 未声明 updateUrl、但在默认源里能找到发布包的插件名；由最近一次全量检查得出 */
  private implicit = new Set<string>();

  async onResolving(): Promise<void> {
    const pm = this.dependencies['pluginManager'] as PluginManager | undefined;
    const http = this.dependencies['httpClient'] as HttpClient | undefined;
    const files = this.dependencies['files'] as FileApi | undefined;
    if (!pm || !http || !files) return;
    this.pm = pm;
    this.source = new UpdateSource(http);
    this.installer = new PackageInstaller(http, files);
    this.ui = createUi();

    // 默认源的缺省值取本插件清单声明的仓库；用户清空（存成 ""）后保持关闭
    const defaultSource = readUpdateUrl(this.api.manifest) ?? '';
    const parse = (raw: unknown): UpdateSettings => ({
      defaultSource:
        raw && typeof (raw as UpdateSettings).defaultSource === 'string'
          ? (raw as UpdateSettings).defaultSource
          : defaultSource,
    });
    this.preferences = new SettingsStore<UpdateSettings>(this.api, parse(await this.api.readData()), parse);

    this.buttons = new ListButtons({
      tracked: () => this.tracked(),
      store: this.store,
      onClick: (name) => void this.activate(name),
    });
    this.buttons.start();

    // 重载后清单版本变化，列表行重渲染，需重新匹配并刷新按钮状态
    this.releasePlugins = this.pm.on('plugin.updated', () => this.buttons.scan());
    // 默认源变化会改变哪些插件受管，立即重新检查
    this.releasePreferences = this.preferences.subscribe(() => {
      this.implicit = new Set();
      void this.checkAll();
    });

    mountSettingsView<SettingsInput>(this.api, SettingsForm, () => ({
      store: this.store,
      settings: this.preferences,
      tracked: () => this.tracked(),
      onCheckAll: () => void this.checkAll(),
      onActivate: (name) => void this.activate(name),
      onDefaultSourceChange: (value) => void this.preferences.update({ defaultSource: value }),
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
    this.releasePreferences?.();
    this.releasePreferences = undefined;
    this.buttons?.destroy();
    this.ui?.destroy();
  }

  /** 受管插件：清单声明了 updateUrl，或被默认源收录 */
  private tracked(): PluginInfo[] {
    return this.pm
      .list()
      .filter((info) => isExternal(info) && (readUpdateUrl(info.manifest) !== undefined || this.implicit.has(info.manifest.name)));
  }

  /** 默认更新源；只有 GitHub 仓库地址才能枚举发布包，其他形态不参与兜底 */
  private fallbackSource(): string | undefined {
    const url = this.preferences.getSettings().defaultSource.trim();
    return url && parseGithubRepo(url) ? url : undefined;
  }

  private async checkAll(): Promise<void> {
    const externals = this.pm.list().filter(isExternal);
    if (externals.length === 0 || this.store.getSnapshot().busy) return;
    const signal = this.api.signal;
    const fallback = this.fallbackSource();
    this.store.beginAll();
    try {
      const cache: ReleaseCache = new Map();
      const explicit = externals.filter((info) => readUpdateUrl(info.manifest) !== undefined);
      const undeclared = fallback ? externals.filter((info) => readUpdateUrl(info.manifest) === undefined) : [];
      const next = new Set<string>();
      if (fallback && undeclared.length > 0) {
        try {
          const releases = await this.source.releases(parseGithubRepo(fallback) as { owner: string; repo: string }, signal, cache);
          for (const info of undeclared) {
            if (pickFromReleases(releases, info.manifest.name)) next.add(info.manifest.name);
          }
        } catch (error) {
          if (!signal.aborted) console.warn(`[${BRAND}] 读取默认源失败，仅检查已声明地址的插件`, error);
        }
      }
      if (signal.aborted) return;
      this.implicit = next;
      await Promise.all([...explicit, ...undeclared.filter((info) => next.has(info.manifest.name))].map((info) => this.checkOne(info, cache)));
    } finally {
      if (!signal.aborted) this.store.endAll();
    }
  }

  private async checkOne(info: PluginInfo, cache?: ReleaseCache): Promise<void> {
    const name = info.manifest.name;
    const signal = this.api.signal;
    const fallback = readUpdateUrl(info.manifest) ? undefined : this.fallbackSource();
    this.store.set(name, { state: 'checking' });
    try {
      const candidate = await this.source.latest(info, signal, cache, fallback);
      const checkedAt = Date.now();
      if (candidate && compareVersions(candidate.version, currentVersionOf(info)) > 0) {
        this.store.set(name, {
          state: 'available',
          latest: candidate.version,
          url: candidate.url,
          notes: candidate.notes,
          updateUrl: UpdateSource.resolveSource(info, fallback),
          checkedAt,
        });
      } else {
        this.store.set(name, { state: 'up-to-date', latest: candidate?.version ?? currentVersionOf(info), checkedAt });
      }
    } catch (error) {
      if (signal.aborted) return;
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

  private async update(info: PluginInfo, entry: AvailableEntry): Promise<void> {
    const name = info.manifest.name;
    this.store.set(name, { state: 'updating', latest: entry.latest });
    try {
      await this.installer.install(info, entry.url, this.api.signal, entry.updateUrl);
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

