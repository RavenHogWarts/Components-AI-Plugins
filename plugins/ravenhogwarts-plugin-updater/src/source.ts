import type { HttpClient, PluginInfo } from '@obsidian-components/ai-api';
import { compareVersions } from './semver';
import { readUpdateUrl } from './manifest';

/** 一个可安装的发布版本：version 为目标版本，url 为分发包（zip）地址。 */
export interface ReleaseCandidate {
  readonly version: string;
  readonly url: string;
  readonly notes?: string;
}

export interface GithubRepo {
  readonly owner: string;
  readonly repo: string;
}

interface GithubRelease {
  readonly tag_name: string;
  readonly draft: boolean;
  readonly prerelease: boolean;
  readonly body?: string | null;
  readonly assets: readonly {
    readonly name: string;
    readonly browser_download_url: string;
  }[];
}

/** 自托管版本清单（updateUrl 直接指向一个 JSON）的契约。name 存在时必须与插件名一致。 */
interface ManifestFile {
  readonly version: string;
  readonly url: string;
  readonly notes?: string;
  readonly name?: string;
}

const GITHUB_REPO = /^https?:\/\/(?:www\.)?github\.com\/([^/]+)\/([^/?#]+?)(?:\.git)?\/?(?:[?#].*)?$/i;
const USER_AGENT = 'RavenHogWarts-plugin-updater';

/** 同一仓库的发布列表在一个检查周期内只请求一次（GitHub 匿名 API 每小时 60 次）。 */
export type ReleaseCache = Map<string, Promise<readonly GithubRelease[]>>;

export function parseGithubRepo(url: string): GithubRepo | null {
  const match = GITHUB_REPO.exec(url.trim());
  return match ? { owner: match[1], repo: match[2] } : null;
}

/** 从发布列表里挑出 `<name>-v<version>.zip` 资产的最高版本；没有则 null。 */
export function pickFromReleases(releases: readonly GithubRelease[], pluginName: string): ReleaseCandidate | null {
  const assetPattern = new RegExp(`^${escapeRegExp(pluginName)}-v(.+)\\.zip$`);
  let best: ReleaseCandidate | null = null;
  for (const release of releases) {
    if (release.draft || release.prerelease) continue;
    for (const asset of release.assets) {
      const match = assetPattern.exec(asset.name);
      if (!match || !asset.browser_download_url) continue;
      const candidate: ReleaseCandidate = {
        version: match[1],
        url: asset.browser_download_url,
        notes: release.body?.trim() || undefined,
      };
      if (!best || compareVersions(candidate.version, best.version) > 0) best = candidate;
    }
  }
  return best;
}

/**
 * 把更新地址解析为最新可安装版本。
 * 两种地址形态：
 *  - GitHub 仓库（https://github.com/<owner>/<repo>）：从 Releases 的资产里取 `<name>-v<version>.zip` 的最高版本；
 *  - 其他 URL：视为自托管版本清单 JSON（{ version, url, notes?, name? }）。
 * 插件未声明地址时使用 fallback（默认更新源，仅支持 GitHub 仓库形态）。
 */
export class UpdateSource {
  constructor(private readonly http: HttpClient) {}

  /** 解析某个插件实际生效的更新地址：清单声明优先，否则回退到默认源。 */
  static resolveSource(info: PluginInfo, fallback?: string): string | undefined {
    return readUpdateUrl(info.manifest) ?? (fallback && parseGithubRepo(fallback) ? fallback.trim() : undefined);
  }

  async latest(
    info: PluginInfo,
    signal: AbortSignal,
    cache?: ReleaseCache,
    fallback?: string,
  ): Promise<ReleaseCandidate | null> {
    const source = UpdateSource.resolveSource(info, fallback);
    if (!source) return null;
    const github = parseGithubRepo(source);
    if (github) return this.fromGithub(info.manifest.name, github, signal, cache);
    return this.fromManifest(info.manifest.name, source, signal);
  }

  /** 读取一个仓库的发布列表；同一 cache 内同仓库只请求一次。 */
  releases(repo: GithubRepo, signal: AbortSignal, cache?: ReleaseCache): Promise<readonly GithubRelease[]> {
    const key = `${repo.owner}/${repo.repo}`;
    let releases = cache?.get(key);
    if (!releases) {
      releases = this.fetchReleases(repo.owner, repo.repo, signal);
      cache?.set(key, releases);
    }
    return releases;
  }

  private async fromGithub(
    pluginName: string,
    repo: GithubRepo,
    signal: AbortSignal,
    cache?: ReleaseCache,
  ): Promise<ReleaseCandidate | null> {
    return pickFromReleases(await this.releases(repo, signal, cache), pluginName);
  }

  private async fetchReleases(owner: string, repo: string, signal: AbortSignal): Promise<readonly GithubRelease[]> {
    const response = await this.http.request({
      url: `https://api.github.com/repos/${owner}/${repo}/releases?per_page=100`,
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': USER_AGENT,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      signal,
    });
    if (response.status === 403 || response.status === 429) {
      throw new Error('GitHub API 请求次数已达上限，请稍后再试');
    }
    if (response.status !== 200) {
      throw new Error(`读取 GitHub Releases 失败（HTTP ${response.status}）`);
    }
    const data = JSON.parse(new TextDecoder().decode(response.body)) as unknown;
    if (!Array.isArray(data)) throw new Error('GitHub Releases 响应格式异常');
    return data as GithubRelease[];
  }

  private async fromManifest(pluginName: string, url: string, signal: AbortSignal): Promise<ReleaseCandidate | null> {
    const response = await this.http.request({ url, method: 'GET', headers: { 'User-Agent': USER_AGENT }, signal });
    if (response.status !== 200) {
      throw new Error(`读取更新清单失败（HTTP ${response.status}）`);
    }
    const data = JSON.parse(new TextDecoder().decode(response.body)) as Partial<ManifestFile>;
    if (typeof data.version !== 'string' || typeof data.url !== 'string') {
      throw new Error('更新清单缺少 version 或 url');
    }
    if (data.name && data.name !== pluginName) {
      throw new Error(`更新清单属于 ${data.name}，与 ${pluginName} 不匹配`);
    }
    return {
      version: data.version,
      url: data.url,
      notes: typeof data.notes === 'string' && data.notes.trim() ? data.notes.trim() : undefined,
    };
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
