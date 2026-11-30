import type { PluginInfo } from '@obsidian-components/ai-api';

/** 清单里承载 xdb-ai 平台扩展的键；更新地址约定写在 extensions['xdb-ai'].updateUrl */
const PLATFORM_KEY = 'xdb-ai';
const DISPLAY_KEY = 'io.github.vran-dev.xdb';

/** 非官方插件的署名，出现在按钮提示、设置页与确认弹窗，避免被误认为应用内置功能。 */
export const BRAND = 'RavenHogWarts 插件更新器';

export function displayNameOf(info: PluginInfo): string {
  const platform = info.manifest.extensions as Record<string, Record<string, unknown> | undefined> | undefined;
  const displayName = platform?.[DISPLAY_KEY]?.displayName;
  return typeof displayName === 'string' && displayName ? displayName : info.manifest.name;
}

/** 读取 plugin.json 声明的更新地址；未声明或非字符串返回 undefined。 */
export function readUpdateUrl(info: PluginInfo): string | undefined {
  const extensions = info.manifest.extensions as Record<string, unknown> | undefined;
  const platform = extensions?.[PLATFORM_KEY];
  if (!platform || typeof platform !== 'object') return undefined;
  const url = (platform as Record<string, unknown>).updateUrl;
  return typeof url === 'string' && url.trim() ? url.trim() : undefined;
}

/** 可被本插件管理的插件：外部安装（有包目录）且声明了更新地址。 */
export function isUpdatable(info: PluginInfo): boolean {
  return Boolean(info.path) && readUpdateUrl(info) !== undefined;
}

export function currentVersionOf(info: PluginInfo): string {
  return info.manifest.version?.trim() || '0.0.0';
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
