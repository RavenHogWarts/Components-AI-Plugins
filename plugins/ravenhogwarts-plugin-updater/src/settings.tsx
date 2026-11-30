import { createElement as h, useSyncExternalStore, type ReactNode } from 'react';
import type { PluginInfo } from '@obsidian-components/ai-api';
import { Button, SettingItem, SettingsSection } from 'ai-plugin-kit';
import { BRAND, currentVersionOf, displayNameOf } from './manifest';
import type { Entry, UpdateStore } from './store';

export type SettingsInput = {
  readonly store: UpdateStore;
  readonly tracked: () => readonly PluginInfo[];
  readonly onCheckAll: () => void;
  readonly onActivate: (name: string) => void;
};

function describe(entry: Entry | undefined, current: string): string {
  switch (entry?.state) {
    case 'checking':
      return '正在检查更新…';
    case 'up-to-date':
      return `已是最新版本（v${entry.latest}）`;
    case 'available':
      return `有新版本 v${entry.latest}，当前 v${current}`;
    case 'updating':
      return `正在更新到 v${entry.latest}…`;
    case 'error':
      return entry.message;
    default:
      return `当前 v${current}，尚未检查`;
  }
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
  readonly onActivate: (name: string) => void;
}): ReactNode {
  const { info, entry, onActivate } = props;
  const busy = entry?.state === 'checking' || entry?.state === 'updating';
  return h(SettingItem, {
    size: 'sm',
    error: entry?.state === 'error' ? entry.message : undefined,
    children: [
      h(SettingItem.Label, { key: 'label', description: describe(entry, currentVersionOf(info)), children: displayNameOf(info) }),
      h(
        SettingItem.Control,
        { key: 'control' },
        h(
          Button,
          {
            variant: entry?.state === 'available' ? 'solid' : 'outline',
            size: 'sm',
            disabled: busy,
            onClick: () => onActivate(info.manifest.name),
          },
          actionLabel(entry),
        ),
      ),
    ],
  });
}

export function PluginUpdaterSettings(input: SettingsInput): ReactNode {
  const { store, tracked, onCheckAll, onActivate } = input;
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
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
            description: `非官方插件。只管理 plugin.json 里声明了 extensions['xdb-ai'].updateUrl 的插件；更新只覆盖包内文件，不动 data.json。${lastChecked}`,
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
      ...plugins.map((info) =>
        h(PluginRow, { key: info.manifest.name, info, entry: snapshot.entries.get(info.manifest.name), onActivate }),
      ),
    ],
  });
}
