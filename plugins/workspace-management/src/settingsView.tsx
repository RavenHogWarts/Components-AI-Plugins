import { useState } from 'react';
import type { AiApp, PluginManifest } from '@obsidian-components/ai-api';
import type { SettingsStore } from 'ai-plugin-kit';
import { Button, SettingItem, SettingNote, SettingSelect, SettingsSection } from 'ai-plugin-kit';
import { DEFAULT_SETTINGS, type PluginSettings } from './settings';

export interface WorkspaceManagementViewProps {
  store: SettingsStore<PluginSettings>;
  app: AiApp;
  manifest: PluginManifest;
}

/** 开/关下拉行：与其它插件设置页一致的下拉开关样式 */
function ToggleRow(props: { label: string; description: string; value: boolean; onChange: (value: boolean) => void }) {
  const { label, description, value, onChange } = props;
  return (
    <SettingSelect
      label={label}
      description={description}
      value={value ? '1' : '0'}
      onChange={(event) => onChange(event.currentTarget.value === '1')}
    >
      <option value="1">开启</option>
      <option value="0">关闭</option>
    </SettingSelect>
  );
}

export function WorkspaceManagementSettingsView(props: WorkspaceManagementViewProps) {
  const { store, manifest } = props;
  const [settings, setSettings] = useState<PluginSettings>(() => store.getSettings());
  const apply = (patch: Partial<PluginSettings>): void => {
    void store.update(patch).then(setSettings);
  };

  return (
    <SettingsSection header={`工作区管理 · v${manifest.version ?? '0.0.0'}`}>
      <SettingNote
        label="优先使用官方功能"
        description="应用已原生支持：拖动排序工作区、为工作区设置默认助手，以及在工作区行「更多 → 删除工作区」时选择归档会话（移入「归档」分组）或移入废纸篓。本插件的「删除工作区」按钮与之重叠，默认关闭；需要强制彻底删除会话（连同文件夹，不进废纸篓）时再开启。以下开关改动即时生效，无需重载插件。"
      />
      <ToggleRow
        label="删除工作区按钮"
        description="在会话列表的工作区行注入删除按钮：可仅删除工作区（会话移到「归档」），或连同会话一起强制删除。默认关闭。"
        value={settings.enableDelete}
        onChange={(value) => apply({ enableDelete: value })}
      />
      <ToggleRow
        label="拖拽会话到其他工作区"
        description="按住会话行拖到目标工作区分支即可改归属；与官方的工作区拖动排序互不冲突。"
        value={settings.enableDragDrop}
        onChange={(value) => apply({ enableDragDrop: value })}
      />
      <SettingItem>
        <SettingItem.Label>恢复默认</SettingItem.Label>
        <SettingItem.Control>
          <Button size="sm" variant="outline" onClick={() => apply({ ...DEFAULT_SETTINGS })}>
            恢复默认设置
          </Button>
        </SettingItem.Control>
      </SettingItem>
    </SettingsSection>
  );
}
