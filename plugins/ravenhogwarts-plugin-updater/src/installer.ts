import type { FileApi, HttpClient, PluginInfo } from '@obsidian-components/ai-api';
import { unzipSync } from 'fflate';
import { idOf } from './manifest';

interface PackageFile {
  readonly rel: string;
  readonly data: Uint8Array;
}

/** 插件自身保存的数据，任何安装包都不得覆盖。 */
const PROTECTED_FILES = new Set(['data.json']);

/**
 * 下载分发包并覆盖写入目标插件目录。
 * 只覆盖包内包含的文件，不删除目录中的其他内容（data.json、skills 等保持原样）；
 * 因此中途失败会留下新旧混合的目录，重载后由加载器报错定位，需重新更新。
 * 包内 plugin.json 原样落盘：更新来源以包内声明为准，不改写任何插件的清单。
 */
export class PackageInstaller {
  constructor(
    private readonly http: HttpClient,
    private readonly files: FileApi,
  ) {}

  async install(info: PluginInfo, url: string, signal: AbortSignal): Promise<readonly string[]> {
    if (!info.path) throw new Error('内置插件没有包目录，无法更新');
    const bytes = await this.download(url, signal);
    const entries = extractPackage(bytes, idOf(info));
    const separator = info.path.includes('\\') ? '\\' : '/';
    const base = info.path.replace(/[\\/]+$/, '');
    // plugin.json 最后写入：中途失败时旧清单仍在，重载后报错可定位
    const ordered = [...entries].sort(
      (a, b) => Number(a.rel === 'plugin.json') - Number(b.rel === 'plugin.json'),
    );
    const written: string[] = [];
    for (const entry of ordered) {
      signal.throwIfAborted();
      await this.files.write(`${base}${separator}${entry.rel.split('/').join(separator)}`, entry.data);
      written.push(entry.rel);
    }
    return written;
  }

  private async download(url: string, signal: AbortSignal): Promise<Uint8Array> {
    const response = await this.http.request({
      url,
      method: 'GET',
      headers: { 'User-Agent': 'RavenHogWarts-plugin-updater' },
      signal,
    });
    if (response.status !== 200) throw new Error(`下载失败（HTTP ${response.status}）`);
    return new Uint8Array(response.body);
  }
}

/**
 * 解包并以 plugin.json 所在目录为包根，返回根下的相对路径集合。
 * 校验：包内清单身份必须与目标插件一致（新清单看 id，旧清单只有 name = id）；
 * 拒绝越界路径；跳过 data.json。
 */
export function extractPackage(bytes: Uint8Array, pluginId: string): PackageFile[] {
  let unzipped: Record<string, Uint8Array>;
  try {
    unzipped = unzipSync(bytes);
  } catch (error) {
    throw new Error(`安装包无法解压：${error instanceof Error ? error.message : String(error)}`);
  }
  const names = new Map<string, string>();
  for (const raw of Object.keys(unzipped)) names.set(raw.replace(/\\/g, '/'), raw);

  let root = '';
  let manifestRaw: string | undefined;
  for (const [name, raw] of names) {
    if (name.endsWith('/')) continue;
    const parent = name.slice(0, name.lastIndexOf('/') + 1);
    if (name.slice(name.lastIndexOf('/') + 1) === 'plugin.json' && (!manifestRaw || parent.length < root.length)) {
      root = parent;
      manifestRaw = raw;
    }
  }
  if (!manifestRaw) throw new Error('安装包缺少 plugin.json');
  const manifestText = new TextDecoder().decode(unzipped[manifestRaw]);
  const manifest = JSON.parse(manifestText) as { id?: unknown; name?: unknown };
  const packageId = typeof manifest.id === 'string' ? manifest.id : manifest.name;
  if (packageId !== pluginId) {
    throw new Error(`安装包属于「${typeof packageId === 'string' ? packageId : '未知插件'}」，与「${pluginId}」不匹配`);
  }

  const encoder = new TextEncoder();
  const result: PackageFile[] = [];
  for (const [name, raw] of names) {
    if (name.endsWith('/') || !name.startsWith(root)) continue;
    const rel = name.slice(root.length);
    const segments = rel.split('/');
    // 越界路径（..、绝对路径、空段）直接丢弃，绝不写入包目录之外
    if (!rel || PROTECTED_FILES.has(rel) || segments.some((segment) => segment === '..' || segment === '')) continue;
    result.push({ rel, data: rel === 'plugin.json' ? encoder.encode(manifestText) : unzipped[raw] });
  }
  return result;
}
