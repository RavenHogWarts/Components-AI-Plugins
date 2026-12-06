import { Plugin } from '@obsidian-components/ai-api';
import type { PluginInfo } from '@obsidian-components/ai-api';
import { createElement } from 'react';
import { createReactView, mountSettingsView, SettingsStore } from 'ai-plugin-kit';
import { PackageInstaller } from './installer';
import { ListButtons } from './listButtons';
import {
  BRAND,
  currentVersionOf,
  displayNameOf,
  errorMessage,
  hasInvalidUpdateSource,
  idOf,
  isExternal,
  parseGithubRepo,
  readUpdateSource,
} from './manifest';
import { PluginUpdaterSettings, type SettingsInput, type UpdateSettings } from './settings';
import { compareVersions } from './semver';
import { pickFromReleases, UpdateSource, type ReleaseCache } from './source';
import { UpdateStore } from './store';
import { createUi, type Ui } from './ui';

const INJECT = ['pluginManager', 'httpClient', 'files'] as const;

/** 启动后延迟自动检查：避开应用启动期的批量读写，也不拖慢启动。 */
const AUTO_CHECK_DELAY_MS = 5000;

const SettingsForm = createReactView<SettingsInput>((input) =>
  createElement(PluginUpdaterSettings, input),
);

type AvailableEntry = Extract<ReturnType<UpdateStore['get']>, { state: 'available' }>;

export default class PluginUpdaterPlugin extends Plugin<typeof INJECT> {
  static inject = INJECT;

  private readonly store = new UpdateStore();
  private preferences!: SettingsStore<UpdateSettings>;
  private source!: UpdateSource;
  private installer!: PackageInstaller;
  private ui!: Ui;
  private buttons!: ListButtons;
  private releases: (() => void)[] = [];
  private readyTimer?: ReturnType<typeof setTimeout>;
  /** 未声明更新来源、但在默认源里能找到发布包的插件 id；由最近一次全量检查得出 */
  private implicit = new Set<string>();
  /** 最近一次 pluginManager.list() 的快照。list 是异步的，而按钮注入与设置视图需要同步读取 */
  private plugins: readonly PluginInfo[] = [];

  async onResolving(): Promise<void> {
    const { pluginManager, httpClient, files } = this.dependencies;
    this.source = new UpdateSource(httpClient);
    this.installer = new PackageInstaller(httpClient, files);
    this.ui = createUi();

    // 默认源的缺省值取本插件清单声明的仓库地址；用户清空（存成 ""）后保持关闭
    const defaultSource = readUpdateSource(this.api.manifest)?.url ?? '';
    const parse = (raw: unknown): UpdateSettings => ({
      defaultSource:
        raw && typeof (raw as UpdateSettings).defaultSource === 'string'
          ? (raw as UpdateSettings).defaultSource
          : defaultSource,
    });
    this.preferences = new SettingsStore<UpdateSettings>(this.api, parse(await this.api.readData()), parse);

    this.plugins = await pluginManager.list();
    this.buttons = new ListButtons({
      tracked: () => this.tracked(),
      store: this.store,
      onClick: (id) => void this.activate(id),
      onCheckAll: () => void this.checkAll(),
    });
    this.buttons.start();

    // 插件增删、重载后清单版本变化（列表行重渲染）都要重新匹配并刷新按钮状态
    for (const event of ['plugin.added', 'plugin.updated', 'plugin.removed'] as const) {
      this.releases.push(pluginManager.on(event, () => void this.refreshPlugins()));
    }
    // 默认源变化会改变哪些插件受管，立即重新检查
    this.releases.push(
      this.preferences.subscribe(() => {
        this.implicit = new Set();
        void this.checkAll();
      }),
    );

    mountSettingsView<SettingsInput>(this.api, SettingsForm, () => ({
      store: this.store,
      settings: this.preferences,
      tracked: () => this.tracked(),
      onCheckAll: () => void this.checkAll(),
      onActivate: (id) => void this.activate(id),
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
    for (const release of this.releases.splice(0)) release();
    this.buttons?.destroy();
    this.ui?.destroy();
  }

  /** 重新读取插件清单快照并让列表按钮重新匹配 */
  private async refreshPlugins(): Promise<void> {
    const plugins = await this.dependencies.pluginManager.list();
    if (this.api.signal.aborted) return;
    this.plugins = plugins;
    this.buttons?.scan();
  }

  /** 受管插件：清单声明了更新来源（含声明不合法的，便于报错），或被默认源收录 */
  private tracked(): readonly PluginInfo[] {
    return this.plugins.filter((info) => this.isTracked(info));
  }

  private isTracked(info: PluginInfo): boolean {
    if (!isExternal(info)) return false;
    return Boolean(readUpdateSource(info.manifest)) || hasInvalidUpdateSource(info.manifest) || this.implicit.has(idOf(info));
  }

  /** 默认更新源；只有 GitHub 仓库地址才能枚举发布包，其他形态不参与兜底 */
  private fallbackSource(): string | undefined {
    const url = this.preferences.getSettings().defaultSource.trim();
    return url && parseGithubRepo(url) ? url : undefined;
  }

  private async checkAll(): Promise<void> {
    await this.refreshPlugins();
    const externals = this.plugins.filter(isExternal);
    if (externals.length === 0 || this.store.getSnapshot().busy) return;
    const signal = this.api.signal;
    const fallback = this.fallbackSource();
    this.store.beginAll();
    try {
      const cache: ReleaseCache = new Map();
      const explicit = externals.filter((info) => readUpdateSource(info.manifest) || hasInvalidUpdateSource(info.manifest));
      const undeclared = fallback ? externals.filter((info) => !this.isDeclared(info)) : [];
      const next = new Set<string>();
      if (fallback && undeclared.length > 0) {
        try {
          const releases = await this.source.releases(parseGithubRepo(fallback) as { owner: string; repo: string }, signal, cache);
          for (const info of undeclared) {
            if (pickFromReleases(releases, idOf(info))) next.add(idOf(info));
          }
        } catch (error) {
          if (!signal.aborted) console.warn(`[${BRAND}] 读取默认源失败，仅检查已声明来源的插件`, error);
        }
      }
      if (signal.aborted) return;
      this.implicit = next;
      await Promise.all([...explicit, ...undeclared.filter((info) => next.has(idOf(info)))].map((info) => this.checkOne(info, cache)));
    } finally {
      if (!signal.aborted) this.store.endAll();
    }
  }

  private isDeclared(info: PluginInfo): boolean {
    return Boolean(readUpdateSource(info.manifest)) || hasInvalidUpdateSource(info.manifest);
  }

  private async checkOne(info: PluginInfo, cache?: ReleaseCache): Promise<void> {
    const id = idOf(info);
    const signal = this.api.signal;
    const fallback = this.isDeclared(info) ? undefined : this.fallbackSource();
    this.store.set(id, { state: 'checking' });
    try {
      if (hasInvalidUpdateSource(info.manifest)) {
        throw new Error('更新声明无效：extensions["io.github.ravenhogwarts.plugins"].update 需要 type（github-releases | manifest）与 url');
      }
      const candidate = await this.source.latest(info, signal, cache, fallback);
      const checkedAt = Date.now();
      if (candidate && compareVersions(candidate.version, currentVersionOf(info)) > 0) {
        this.store.set(id, {
          state: 'available',
          latest: candidate.version,
          url: candidate.url,
          notes: candidate.notes,
          source: UpdateSource.resolve(info, fallback)?.url,
          checkedAt,
        });
      } else {
        this.store.set(id, { state: 'up-to-date', latest: candidate?.version ?? currentVersionOf(info), checkedAt });
      }
    } catch (error) {
      if (signal.aborted) return;
      this.store.set(id, { state: 'error', message: errorMessage(error) });
    }
  }

  /** 列表按钮 / 设置视图入口：未检查或已过期则先检查，再按结果提示或进入更新确认。 */
  private async activate(id: string): Promise<void> {
    await this.refreshPlugins();
    const info = this.tracked().find((item) => idOf(item) === id);
    if (!info) return;
    let entry = this.store.get(id);
    if (!entry || entry.state === 'error' || entry.state === 'up-to-date') {
      await this.checkOne(info);
      if (this.api.signal.aborted) return;
      entry = this.store.get(id);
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
    const id = idOf(info);
    this.store.set(id, { state: 'updating', latest: entry.latest });
    try {
      await this.installer.install(info, entry.url, this.api.signal);
      // 新契约没有 reload：文件变更后须先 disable 再 enable，同一插件的控制操作按顺序 await。
      // 自更新时 disable 会中止本插件的 signal，但 enable 仍必须执行，否则插件停留在禁用状态
      await this.dependencies.pluginManager.disable(id);
      await this.dependencies.pluginManager.enable(id);
      // 自更新：本次加载已结束，后续状态由新实例负责，不得再触碰旧 store/DOM
      if (this.api.signal.aborted) return;
      this.store.set(id, { state: 'up-to-date', latest: entry.latest, checkedAt: Date.now() });
      this.ui.toast(`${BRAND}：${displayNameOf(info)} 已更新到 v${entry.latest}`, 'success');
    } catch (error) {
      if (this.api.signal.aborted) return;
      const message = errorMessage(error);
      this.store.set(id, { state: 'error', message: `更新失败：${message}` });
      this.ui.toast(`${BRAND}：${displayNameOf(info)} 更新失败：${message}`, 'error');
    }
  }
}
