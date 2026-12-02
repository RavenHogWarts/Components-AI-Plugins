/**
 * 插件设置：功能开关。
 * 运行逻辑按需读取当前值（不缓存），设置页改动即时生效，无需重载插件。
 */
export interface PluginSettings {
  /**
   * 注入「删除工作区」按钮与删除流程。
   * 官方「更多 → 删除工作区」已支持归档会话 / 移入废纸篓，故默认关闭，优先引导用户走官方入口。
   */
  enableDelete: boolean;
  /** 会话行可拖拽到其他工作区分支以改归属 */
  enableDragDrop: boolean;
}

export const DEFAULT_SETTINGS: Readonly<PluginSettings> = {
  enableDelete: false,
  enableDragDrop: true,
};

/** 从 data.json 原始对象还原设置：缺失或类型不符的键取默认值（已下线的键一律忽略） */
export function loadSettings(raw: unknown): PluginSettings {
  const source = raw != null && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const pick = (key: keyof PluginSettings): boolean => {
    const value = source[key];
    return typeof value === 'boolean' ? value : DEFAULT_SETTINGS[key];
  };
  return {
    enableDelete: pick('enableDelete'),
    enableDragDrop: pick('enableDragDrop'),
  };
}
