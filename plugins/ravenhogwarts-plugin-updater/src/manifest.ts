import type { PluginInfo } from '@obsidian-components/ai-api';

/** 更新声明的命名空间（反向域名，归属作者）；update 只是其中一个约定 */
export const NAMESPACE = 'io.github.ravenhogwarts.plugins';
/** 旧约定的扩展键；迁移前安装的清单仍在用，只读不写 */
const LEGACY_KEY = 'xdb-ai';

export type UpdateType = 'github-releases' | 'manifest';

/** 插件清单里声明的更新来源 */
export interface UpdateSourceDecl {
  /** github-releases：url 为仓库地址；manifest：url 为自托管版本清单 JSON */
  readonly type: UpdateType;
  readonly url: string;
  /** 是否把 GitHub 预发布纳入候选 */
  readonly prerelease: boolean;
  /** 来自旧约定 extensions['xdb-ai'].updateUrl（type 靠嗅探），设置页提示迁移 */
  readonly legacy: boolean;
}

/** 非官方插件的署名，出现在按钮提示、设置页与确认弹窗，避免被误认为应用内置功能。 */
export const BRAND = 'RavenHogWarts 插件更新器';

/** 插件的稳定身份：用于 Manager 调用、发布包/标签命名与状态键；显示名（manifest.name）不可用于此 */
export function idOf(info: PluginInfo): string {
  return info.name;
}

export function displayNameOf(info: PluginInfo): string {
  const name = info.manifest.name;
  return typeof name === 'string' && name ? name : idOf(info);
}

/** 列表行可能显示的全部名称：顶层 name 与各语言翻译。应用按界面语言选用，匹配行时需全部纳入 */
export function nameCandidatesOf(info: PluginInfo): ReadonlySet<string> {
  return new Set(collectTexts(info.manifest, 'name'));
}

/** 列表行可能显示的全部描述，同名插件靠它区分 */
export function descriptionCandidatesOf(info: PluginInfo): ReadonlySet<string> {
  return new Set(collectTexts(info.manifest, 'description'));
}

function collectTexts(manifest: unknown, field: 'name' | 'description'): string[] {
  const texts: string[] = [];
  const add = (value: unknown) => {
    if (typeof value === 'string' && value.trim()) texts.push(value.trim());
  };
  add((manifest as Record<string, unknown> | undefined)?.[field]);
  const translations = (manifest as { translations?: unknown } | undefined)?.translations;
  if (translations && typeof translations === 'object') {
    for (const entry of Object.values(translations)) {
      if (entry && typeof entry === 'object') add((entry as Record<string, unknown>)[field]);
    }
  }
  return texts;
}

/**
 * 读取清单里的更新声明：优先自有命名空间，其次旧约定。
 * 返回 undefined 表示未声明，或声明不合法（后者用 hasInvalidUpdateSource 区分）。
 */
export function readUpdateSource(manifest: unknown): UpdateSourceDecl | undefined {
  const update = asRecord(extensionOf(manifest, NAMESPACE)?.update);
  if (update) {
    const url = stringField(update, 'url');
    const type = stringField(update, 'type') ?? sniffType(url);
    if (!url || (type !== 'github-releases' && type !== 'manifest')) return undefined;
    return { type, url: url.trim(), prerelease: update.prerelease === true, legacy: false };
  }
  const legacyUrl = stringField(extensionOf(manifest, LEGACY_KEY) ?? {}, 'updateUrl');
  if (!legacyUrl) return undefined;
  return { type: sniffType(legacyUrl) as UpdateType, url: legacyUrl.trim(), prerelease: false, legacy: true };
}

/** 声明了 update 但 type/url 不合法；这类插件仍受管，以便在列表里报错而不是静默消失 */
export function hasInvalidUpdateSource(manifest: unknown): boolean {
  return extensionOf(manifest, NAMESPACE)?.update != null && readUpdateSource(manifest) === undefined;
}

const GITHUB_REPO = /^https?:\/\/(?:www\.)?github\.com\/([^/]+)\/([^/?#]+?)(?:\.git)?\/?(?:[?#].*)?$/i;

/** 旧约定与缺省 type 时按地址形态判定来源 */
export function sniffType(url: string | undefined): UpdateType | undefined {
  return url ? (GITHUB_REPO.test(url.trim()) ? 'github-releases' : 'manifest') : undefined;
}

export interface GithubRepo {
  readonly owner: string;
  readonly repo: string;
}

export function parseGithubRepo(url: string): GithubRepo | null {
  const match = GITHUB_REPO.exec(url.trim());
  return match ? { owner: match[1], repo: match[2] } : null;
}

/** 声明仍来自旧约定 extensions['xdb-ai'].updateUrl；设置页据此提示迁移 */
export function isLegacySource(info: PluginInfo): boolean {
  return readUpdateSource(info.manifest)?.legacy === true;
}

/** 外部安装的插件（有包目录）；内置插件没有目录，不可更新也不该出现在管理列表里。 */
export function isExternal(info: PluginInfo): boolean {
  return Boolean(info.path);
}

export function currentVersionOf(info: PluginInfo): string {
  return info.manifest.version?.trim() || '0.0.0';
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : undefined;
}

function extensionOf(manifest: unknown, key: string): Record<string, unknown> | undefined {
  return asRecord(asRecord(asRecord(manifest)?.extensions)?.[key]);
}

function stringField(record: Record<string, unknown>, field: string): string | undefined {
  const value = record[field];
  return typeof value === 'string' && value.trim() ? value : undefined;
}
