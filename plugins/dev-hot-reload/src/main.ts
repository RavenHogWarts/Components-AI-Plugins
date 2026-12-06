import { Plugin } from '@obsidian-components/ai-api';

const INJECT = ['pluginManager', 'files'] as const;

/**
 * 轮询已启用插件的部署文件（xdb-ai/main.js），mtime/size 变化即自动 reload——
 * pnpm deploy 后无需手动切换开关，代码即时生效。
 *
 * 说明：files.on 的监听范围不含 .agents 隐藏目录（实测），
 * 故采用应用内轮询（默认 2 秒，本地 stat 开销极低）。
 */
export default class DevHotReloadPlugin extends Plugin<typeof INJECT> {
  static inject = INJECT;

  private timer?: ReturnType<typeof setInterval>;
  private readonly baseline = new Map<string, string>();
  private primed = false;
  private scanning = false;

  onApplicationReady(): void {
    this.timer = setInterval(() => void this.scan(), 2000);
  }

  private async scan(): Promise<void> {
    if (this.api.signal.aborted || this.scanning) return;
    this.scanning = true;
    try {
      const { pluginManager, files } = this.dependencies;
      const plugins = await pluginManager.list();
      for (const info of plugins) {
        if (this.api.signal.aborted) return;
        if (!info.enabled || info.status !== 'loaded') continue;
        const id = info.manifest.id;
        // 跳过自身：自身部署后无法自举，需手动重载一次；若在 scan 中途重载自身会重启定时器造成竞态
        if (id === this.api.manifest.id || !info.path) continue;
        const entry = this.entryPath(info.path);
        let key: string;
        try {
          const stat = await files.stat(entry);
          key = stat ? `${stat.mtime ?? 0}:${stat.size ?? 0}` : '';
        } catch {
          // stat 瞬时失败（Windows 部署写锁等）：保留基线，避免误重载
          continue;
        }
        const previous = this.baseline.get(id);
        this.baseline.set(id, key);
        // 首轮只建基线；之后文件变化才重载
        if (!this.primed || previous === undefined || key === previous || key === '') continue;
        try {
          // 新契约没有 reload：文件变更后须先 disable 再 enable，且同一插件的控制操作要按顺序 await。
          // disable 之后即使本次加载已被中止（并行部署时自身产物也变了）也必须 enable，否则目标停留在禁用状态
          await pluginManager.disable(id);
          await pluginManager.enable(id);
          console.log(`[dev-hot-reload] 已重载 ${id}`);
        } catch (error) {
          console.warn(`[dev-hot-reload] 重载 ${id} 失败:`, error);
        }
      }
      this.primed = true;
    } finally {
      this.scanning = false;
    }
  }

  /** info.path 为原生路径（Win 用 `\\`，POSIX 用 `/`），按实际分隔符拼 main.js */
  private entryPath(base: string): string {
    const sep = base.includes('\\') ? '\\' : '/';
    return `${base}${sep}xdb-ai${sep}main.js`;
  }

  onDisposing(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    this.baseline.clear();
    this.primed = false;
    this.scanning = false;
  }
}
