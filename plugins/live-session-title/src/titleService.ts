import type {
  ModelProviderManagerApi,
  SessionManagerApi,
  TranscriptFactory,
} from '@obsidian-components/ai-api';
import { abortableDelay, withFsRetry } from 'ai-plugin-kit';
import { generateTitle } from './generate';
import { isExcluded, type PluginSettings } from './settings';
import { collectHistory } from './text';

export interface TitleServiceDeps {
  sessionManager: SessionManagerApi;
  modelProviderManager: ModelProviderManagerApi;
  transcriptFactory: TranscriptFactory;
  /** 内置 auto-session-title 是否启用；启用时首轮标题由其负责 */
  isBuiltinTitleEnabled: () => boolean;
}

type Timer = ReturnType<typeof setTimeout>;

/** 内置 auto-session-title 监听的回合结束事件：这些时刻应用会集中持久化 session 文件 */
const TURN_END_TYPES = ['turn.completed', 'turn.cancelled', 'turn.error'] as const;

function hasTitle(data: { title?: string }): boolean {
  return (data.title ?? '').trim().length > 0;
}

/**
 * 监听会话记录保存事件（session.data.updated），按会话防抖后：
 * 校验空闲 / 排除规则 / 首轮让位 / 本运行期有回合结束 / 内容游标前进 → 调模型生成标题 → 等静默窗口 → sessionManager.update 写回。
 *
 * 防循环：以转写游标（transcript.cursor）判重——我们自己写入标题虽然也会触发
 * session.data.updated，但游标未前进，直接跳过。判重表不持久化：跨重启后靠「是否观察到回合结束」把关，
 * 打开旧会话不会触发重写。
 *
 * 与内置 auto-session-title 共存：内置只在首轮（标题为空）于 turn.completed 后写一次；
 * 本插件默认跳过无标题会话，只在后续轮次更新，避免首轮两个插件同时 rename 同一 session.json。
 */
export class TitleService {
  private readonly timers = new Map<string, Timer>();
  private readonly inflight = new Set<string>();
  private readonly lastCursor = new Map<string, number>();
  private readonly turnEndedAt = new Map<string, number>();
  private readonly releases: (() => void)[] = [];

  constructor(
    private readonly deps: TitleServiceDeps,
    private readonly getSettings: () => PluginSettings,
    private readonly signal: AbortSignal,
  ) {}

  start(): void {
    const { sessionManager } = this.deps;
    this.releases.push(
      sessionManager.on('session.data.updated', ({ sessionId }) => this.schedule(sessionId)),
    );
    for (const type of TURN_END_TYPES) {
      this.releases.push(
        sessionManager.on(type, ({ sessionId }) => {
          this.turnEndedAt.set(sessionId, Date.now());
        }),
      );
    }
  }

  dispose(): void {
    for (const release of this.releases.splice(0)) release();
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
    this.turnEndedAt.clear();
  }

  private schedule(sessionId: string): void {
    if (this.signal.aborted || !this.getSettings().enabled) return;
    const existing = this.timers.get(sessionId);
    if (existing) clearTimeout(existing);
    this.timers.set(
      sessionId,
      setTimeout(() => {
        this.timers.delete(sessionId);
        void this.refreshTitle(sessionId);
      }, this.getSettings().debounceMs),
    );
  }

  private async refreshTitle(sessionId: string): Promise<void> {
    if (this.signal.aborted || this.inflight.has(sessionId)) return;
    const settings = this.getSettings();
    if (!settings.enabled) return;

    this.inflight.add(sessionId);
    try {
      const session = await this.deps.sessionManager.getById(sessionId);
      if (!session) {
        this.lastCursor.delete(sessionId);
        return;
      }
      // 只在空闲（当前轮次已结束）时更新，避免生成中途反复触发
      if (session.status !== 'idle') return;
      if (isExcluded(session, settings)) return;
      // 只更新本插件运行期内观察到回合结束的会话：打开/切换旧会话同样会保存会话记录，
      // 不区分的话会在打开时凭空重写标题，并与应用的加载读取撞车（EPERM）。新回合结束后自然放行。
      if (!this.turnEndedAt.has(sessionId)) return;
      // 首轮让位：内置标题插件会在 turn.completed 后写入首个标题；内置未启用时仍由本插件兜底
      if (settings.deferFirstTitle && !hasTitle(session) && this.deps.isBuiltinTitleEnabled()) return;

      let transcript;
      try {
        transcript = await this.deps.transcriptFactory.create(sessionId);
      } catch {
        return; // 无法解释事件时跳过，等待下次更新
      }
      const cursor = transcript.cursor;
      const nodes = transcript.nodes;
      transcript.close();

      if ((this.lastCursor.get(sessionId) ?? -1) >= cursor) return;
      this.lastCursor.set(sessionId, cursor);

      const history = collectHistory(nodes, settings.historyMessages * 2);
      if (history.length === 0) return;

      const title = await generateTitle(
        this.deps.modelProviderManager,
        session,
        history,
        settings,
        this.signal,
      );
      if (title == null) return;

      await this.writeTitle(sessionId, title, settings);
    } catch (error) {
      if (!this.signal.aborted) {
        console.warn('[live-session-title] 更新标题失败:', error);
      }
    } finally {
      this.inflight.delete(sessionId);
    }
  }

  /**
   * 写回标题。每次尝试都重读最新记录并仅在空闲时更新，避免把过期状态写回。
   * 回合结束后先等静默窗口：应用的状态持久化与内置标题写入都集中在该时刻，
   * Windows 下并发 rename 同一 session.json 会触发 EPERM；残余的瞬时错误再按退避重试。
   */
  private async writeTitle(sessionId: string, title: string, settings: PluginSettings): Promise<void> {
    await withFsRetry(
      async (): Promise<void> => {
        await this.waitQuiet(sessionId, settings.quietMs);
        const latest = await this.deps.sessionManager.getById(sessionId);
        if (!latest || latest.status !== 'idle') return;
        if (title === latest.title) return;

        this.signal.throwIfAborted();
        // 新契约按字段 patch（由 SessionManager 合并最新记录），不再回写整份会话数据
        await this.deps.sessionManager.update(sessionId, { title });
      },
      { signal: this.signal },
    );
  }

  /** 距最近一次回合结束不足 quietMs 时等待补足；未观察到回合结束则不等待 */
  private async waitQuiet(sessionId: string, quietMs: number): Promise<void> {
    const endedAt = this.turnEndedAt.get(sessionId);
    if (endedAt === undefined) return;
    const remain = quietMs - (Date.now() - endedAt);
    if (remain > 0) await abortableDelay(remain, this.signal);
  }
}
