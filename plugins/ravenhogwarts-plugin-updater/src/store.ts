/** 单个插件的检查/更新状态。条目一经写入不再修改，替换时生成新对象以保证快照引用变化。 */
export type Entry =
  | { readonly state: 'checking' }
  | { readonly state: 'up-to-date'; readonly latest: string; readonly checkedAt: number }
  | {
      readonly state: 'available';
      readonly latest: string;
      readonly url: string;
      readonly notes?: string;
      /** 实际生效的更新地址（清单声明或默认源），更新时写回包内清单以固定来源 */
      readonly updateUrl?: string;
      readonly checkedAt: number;
    }
  | { readonly state: 'updating'; readonly latest: string }
  | { readonly state: 'error'; readonly message: string };

export interface Snapshot {
  readonly entries: ReadonlyMap<string, Entry>;
  /** 正在执行一次全量检查 */
  readonly busy: boolean;
  /** 最近一次完成检查的时间戳；从未检查为 0 */
  readonly checkedAt: number;
}

/**
 * 更新状态存储：供注入的列表按钮与 React 设置视图（useSyncExternalStore）共用。
 * 快照仅在状态变化时重建，引用不变即表示无需重渲染。
 */
export class UpdateStore {
  private entries = new Map<string, Entry>();
  private readonly listeners = new Set<() => void>();
  private busy = false;
  private checkedAt = 0;
  private snapshot: Snapshot = { entries: this.entries, busy: false, checkedAt: 0 };

  get = (name: string): Entry | undefined => this.entries.get(name);

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): Snapshot => this.snapshot;

  set(name: string, entry: Entry): void {
    this.entries.set(name, entry);
    if (entry.state === 'available' || entry.state === 'up-to-date') {
      this.checkedAt = Math.max(this.checkedAt, entry.checkedAt);
    }
    this.emit();
  }

  beginAll(): void {
    this.busy = true;
    this.emit();
  }

  endAll(): void {
    this.busy = false;
    this.emit();
  }

  private emit(): void {
    this.snapshot = { entries: new Map(this.entries), busy: this.busy, checkedAt: this.checkedAt };
    for (const listener of [...this.listeners]) listener();
  }
}
