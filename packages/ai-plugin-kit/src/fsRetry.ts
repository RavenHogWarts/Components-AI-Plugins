// ===== 文件瞬时错误重试 =====

/**
 * Windows 下 Obsidian 写文件走「临时文件 + rename」；目标被并发句柄占用
 * （杀毒扫描、索引、另一窗口、同一文件的并发保存）时 rename 抛 EPERM/EBUSY。
 * 这类错误是瞬时的，重试即可恢复，不应直接上报为会话错误。
 */
const TRANSIENT_CODES: ReadonlySet<string> = new Set(['EPERM', 'EBUSY', 'EAGAIN', 'ENOTEMPTY']);

/** 可中止的延时；signal 已中止时立即以 abort reason 拒绝 */
export function abortableDelay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new Error('Aborted'));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(signal?.reason ?? new Error('Aborted'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, Math.max(0, ms));
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/** 是否为文件系统瞬时错误（EPERM/EBUSY 等，或消息中带这些代码） */
export function isTransientFsError(error: unknown): boolean {
  if (error == null || typeof error !== 'object') return false;
  const { code, message } = error as { code?: unknown; message?: unknown };
  if (typeof code === 'string' && TRANSIENT_CODES.has(code)) return true;
  return typeof message === 'string' && /\b(EPERM|EBUSY)\b/.test(message);
}

export interface FsRetryOptions {
  /** 总尝试次数（含首次），默认 3 */
  attempts?: number;
  /** 首次重试延迟（毫秒），默认 300；之后指数退避并加入抖动 */
  baseDelayMs?: number;
  /** 中止时停止重试 */
  signal?: AbortSignal;
  /** 每次进入重试前触发（用于重新读取最新状态） */
  onRetry?: (error: unknown, attempt: number) => void | Promise<void>;
}

/**
 * 仅对瞬时文件错误重试；其它错误原样抛出。
 * operation 应是幂等或基于最新状态合并的写操作。
 */
export async function withFsRetry<T>(operation: () => Promise<T>, options: FsRetryOptions = {}): Promise<T> {
  const attempts = Math.max(1, options.attempts ?? 3);
  const base = Math.max(0, options.baseDelayMs ?? 300);
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= attempts || !isTransientFsError(error)) throw error;
      await options.onRetry?.(error, attempt);
      await abortableDelay(base * 2 ** (attempt - 1) + Math.random() * base, options.signal);
    }
  }
}
