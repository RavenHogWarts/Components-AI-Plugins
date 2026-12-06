import { createElement as h, useSyncExternalStore, type ReactNode } from 'react';
import type { PluginInfo } from '@obsidian-components/ai-api';
import { Button, SettingItem, SettingsSection, SettingText } from 'ai-plugin-kit';
import type { SettingsStore } from 'ai-plugin-kit';
import { BRAND, currentVersionOf, displayNameOf, idOf, isLegacySource } from './manifest';
import type { Entry, UpdateStore } from './store';

export interface UpdateSettings {
  /** 默认更新源（GitHub 仓库地址）；留空关闭兜底 */
  readonly defaultSource: string;
}

export type SettingsInput = {
  readonly store: UpdateStore;
  readonly settings: SettingsStore<UpdateSettings>;
  readonly tracked: () => readonly PluginInfo[];
  readonly onCheckAll: () => void;
  readonly onActivate: (id: string) => void;
  readonly onDefaultSourceChange: (value: string) => void;
};

function describe(entry: Entry | undefined, info: PluginInfo): string {
  const base = (() => {
    switch (entry?.state) {
      case 'checking':
        return '正在检查更新…';
      case 'up-to-date':
        return `已是最新版本（v${entry.latest}）`;
      case 'available':
        return `有新版本 v${entry.latest}，当前 v${currentVersionOf(info)}`;
      case 'updating':
        return `正在更新到 v${entry.latest}…`;
      case 'error':
        return entry.message;
      default:
        return `当前 v${currentVersionOf(info)}，尚未检查`;
    }
  })();
  return isLegacySource(info) ? `${base}（更新声明仍用旧约定 extensions['xdb-ai'].updateUrl，建议迁移）` : base;
}

function actionLabel(entry: Entry | undefined): string {
  switch (entry?.state) {
    case 'checking':
    case 'updating':
      return '处理中…';
    case 'available':
      return '更新';
    default:
      return '检查更新';
  }
}

/** 列表中的一行：名称 + 状态描述，右侧为检查/更新按钮 */
function PluginRow(props: {
  readonly info: PluginInfo;
  readonly entry: Entry | undefined;
  readonly onActivate: (id: string) => void;
}): ReactNode {
  const { info, entry, onActivate } = props;
  const busy = entry?.state === 'checking' || entry?.state === 'updating';
  return h(SettingItem, {
    size: 'sm',
    error: entry?.state === 'error' ? entry.message : undefined,
    children: [
      h(SettingItem.Label, {
        key: 'label',
        description: describe(entry, info),
        children: displayNameOf(info),
      }),
      h(
        SettingItem.Control,
        { key: 'control' },
        h(
          Button,
          {
            variant: entry?.state === 'available' ? 'solid' : 'outline',
            size: 'sm',
            disabled: busy,
            onClick: () => onActivate(idOf(info)),
          },
          actionLabel(entry),
        ),
      ),
    ],
  });
}

export function PluginUpdaterSettings(input: SettingsInput): ReactNode {
  const { store, settings, tracked, onCheckAll, onActivate, onDefaultSourceChange } = input;
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const preferences = useSyncExternalStore(settings.subscribe, settings.getSettings);
  const plugins = [...tracked()].sort((a, b) => displayNameOf(a).localeCompare(displayNameOf(b)));
  const lastChecked = snapshot.checkedAt
    ? `上次检查：${new Date(snapshot.checkedAt).toLocaleTimeString()}`
    : '尚未检查';
  return h(SettingsSection, {
    header: BRAND,
    children: [
      h(
        SettingItem,
        { key: 'check-all', size: 'sm' },
        h(
          SettingItem.Label,
          {
            key: 'label',
            description: `非官方插件。只管理 plugin.json 里声明了更新来源（extensions['io.github.ravenhogwarts.plugins'].update）的插件，以及默认更新源里能找到发布包的插件；更新只覆盖包内文件，不动 data.json，也不改写任何清单。${lastChecked}`,
            children: '检查更新',
          },
        ),
        h(
          SettingItem.Control,
          { key: 'control' },
          h(
            Button,
            { variant: 'outline', size: 'sm', disabled: snapshot.busy, onClick: onCheckAll },
            snapshot.busy ? '检查中…' : '检查全部',
          ),
        ),
      ),
      h(SettingText, {
        key: 'default-source',
        label: '默认更新源',
        description:
          'GitHub 仓库地址。未声明更新来源的外部插件，若此仓库的 Releases 里有 <id>-v<version>.zip（标签 <id>-v<version>），也会被纳入管理。留空则关闭。',
        size: 'sm',
        value: preferences.defaultSource,
        placeholder: 'https://github.com/<owner>/<repo>',
        onBlur: (event) => onDefaultSourceChange(event.currentTarget.value.trim()),
      }),
      ...plugins.map((info) =>
        h(PluginRow, { key: idOf(info), info, entry: snapshot.entries.get(idOf(info)), onActivate }),
      ),
    ],
  });
}
