import { abortableDelay, withFsRetry } from './fsRetry';

// ===== 会话删除退级 =====

/** sessionManager 的最小结构类型：按运行时契约声明，插件无需自带接口即可传入 */
export interface SessionManagerLike {
  delete(id: string): Promise<void>;
  getById(id: string): Promise<unknown | null>;
}

/** 文件 API 的最小结构类型：files 服务与 WorkspaceFileApi 均满足 */
export interface FileApiLike {
  remove(path: string): Promise<void>;
  list(path: string): Promise<readonly unknown[]>;
}

export interface SessionRemoverOptions {
  sessionManager: SessionManagerLike;
  fileApi: FileApiLike;
  /** 会话根目录（fileApi 可识别的路径）。每次删除时重新解析，跟随 aiBaseFolder 等设置变化 */
  sessionsDir: () => string;
  /** 用于补发 session.data.removed 让会话列表立即刷新；缺省则不补发，列表可能要等重启才消失 */
  eventBus?: { publish(message: { type: string; sessionId?: string }): Promise<void> };
  /** 插件卸载信号：中止后停止文件夹删除的重试 */
  signal?: AbortSignal;
  /** 诊断输出，默认 console.warn */
  warn?: (message: string, error: unknown) => void;
}

export interface SessionRemovalResult {
  /** 会话记录与文件夹均已不存在 */
  ok: boolean;
  /** 'api' 由 sessionManager.delete 完成；'fallback' 退级为永久删除会话文件夹 */
  via: 'api' | 'fallback';
  /** 未成功时的原因；via='fallback' 时为 sessionManager.delete 抛出的原始错误 */
  error?: unknown;
}

/** 由 createSessionRemover 返回的删除函数 */
export type SessionRemover = (sessionId: string) => Promise<SessionRemovalResult>;

/** 文件夹被移除后 sessionManager 可能要等目录监听回调才更新记录，故短暂轮询再判定 */
const RECORD_GONE_ATTEMPTS = 3;
const RECORD_GONE_DELAY_MS = 150;

/**
 * 创建带退级的会话删除器。
 *
 * 为什么需要：sessionManager.delete 依赖 files.trash；Obsidian 桌面版（Windows，Components 3.1.261126 实测）
 * 的 trash 对任意路径都抛 "Failed to create FileOperation instance"，记录与文件夹原样保留，删除整体失败
 * （上游问题，见 docs/upstream/issue-session-delete-file-operation.md）。
 *
 * 策略：先走官方 delete；抛错也不直接上报，而是清理会话文件夹（session.json / events.jsonl / inbox.json 等）
 * 并以 getById 确认记录已消失，最后补发 session.data.removed。文件夹删除只对 EPERM/EBUSY 等瞬时错误退避重试；
 * 记录最终仍存在才返回 ok=false，由调用方提示用户。
 */
export function createSessionRemover(options: SessionRemoverOptions): SessionRemover {
  const { sessionManager, fileApi, sessionsDir, eventBus, signal } = options;
  const warn = options.warn ?? ((message: string, error: unknown) => console.warn(`[ai-plugin-kit] ${message}`, error));
  return async function removeSession(sessionId: string): Promise<SessionRemovalResult> {
    let via: SessionRemovalResult['via'] = 'api';
    let deleteError: unknown;
    try {
      await sessionManager.delete(sessionId);
    } catch (caught) {
      via = 'fallback';
      deleteError = caught;
    }
    // 两条路径都清理文件夹残留：delete 成功时文件已进废纸篓，这里直接跳过。
    const dir = `${sessionsDir()}/${sessionId}`;
    try {
      if (await pathExists(fileApi, dir)) {
        await withFsRetry(() => fileApi.remove(dir), { signal });
      }
    } catch (error) {
      warn(`清理会话文件夹失败: ${sessionId}`, error);
    }
    if (!(await recordGone(sessionManager, sessionId, signal))) {
      return { ok: false, via, error: deleteError ?? new Error('会话记录仍然存在') };
    }
    if (via === 'fallback') warn(`sessionManager.delete 失败，已退级为永久删除会话文件夹: ${sessionId}`, deleteError);
    await publishRemoved(eventBus, sessionId, warn);
    return { ok: true, via, error: deleteError };
  };
}

/** 路径是否存在。用 list 判定：stat 对已删除文件夹会假阳性。 */
async function pathExists(fileApi: FileApiLike, path: string): Promise<boolean> {
  try {
    await fileApi.list(path);
    return true;
  } catch {
    return false;
  }
}

/** 轮询记录是否已删除；查询本身抛错按「已删除」处理（文件夹已不在，记录无从读取） */
async function recordGone(sessionManager: SessionManagerLike, sessionId: string, signal?: AbortSignal): Promise<boolean> {
  for (let attempt = 1; ; attempt += 1) {
    const exists = await sessionManager.getById(sessionId).then((session) => session != null).catch(() => false);
    if (!exists || attempt >= RECORD_GONE_ATTEMPTS || signal?.aborted) return !exists;
    await abortableDelay(RECORD_GONE_DELAY_MS, signal).catch(() => {});
  }
}

/** 会话列表在该事件触发时重新读取并移除行（SessionDataRemovedEvent.type）；会话仍存在时发布无害 */
async function publishRemoved(
  eventBus: SessionRemoverOptions['eventBus'],
  sessionId: string,
  warn: (message: string, error: unknown) => void,
): Promise<void> {
  if (!eventBus) return;
  try {
    await eventBus.publish({ type: 'session.data.removed', sessionId });
  } catch (error) {
    warn(`补发 session.data.removed 失败: ${sessionId}`, error);
  }
}
