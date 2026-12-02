import type { FileApi, MessageTransformer, MessageTransform, TurnExecutionContext } from '@obsidian-components/ai-api';

/** 注册目录的最小快照（`workspaceManager.getWorkspaces()` 的元素）；首项为 Vault。 */
export interface WorkspaceEntry {
  readonly id: string;
  readonly path: string;
}

/**
 * 工作区文件访问的最小契约。
 *
 * 与 `workspaceManager` 服务对齐：新契约通过 `getWorkspaces()` 快照按 ID 找目录，
 * `getWorkspacePath` 仅作旧契约/自定义实现的回退。
 */
export interface WorkspaceFileAccess {
  /** 全部注册目录（含离线目录）；首项为 Vault。 */
  getWorkspaces?(): readonly WorkspaceEntry[];
  /** 返回注册目录；省略 ID 返回 Vault。未知或失效 ID 会抛错，调用方需回退。 */
  getWorkspacePath?(workspaceId?: string): string;
  /** 工作区文件 API（支持 Vault 相对路径与平台绝对路径）；省略 ID 为 Vault。 */
  getWorkspaceFileApi(workspaceId?: string): FileApi;
}

/** readMoreHint 回调的输入：用于生成“按需读取更多”的提示。 */
export interface WorkspaceGuideReadMoreInfo {
  /** 传给文件读取 Agent 工具的路径（Vault 相对或系统绝对）。 */
  readonly path: string;
  /** 指南文件名（如 AGENTS.md）。 */
  readonly filename: string;
  /** 文件总行数。 */
  readonly totalLines: number;
  /** 本次注入的行数。 */
  readonly shownLines: number;
  /** 尚未注入的剩余行数。 */
  readonly remainingLines: number;
}

/** createWorkspaceGuideTransformer 的配置。 */
export interface WorkspaceGuideTransformerOptions {
  /** 转换器唯一标识（区分不同来源的注入）。 */
  readonly id: string;
  /** 注入意图说明（用于消息变换来源）。 */
  readonly intent: string;
  /** 工作区访问（通常是注入的 workspaceManager）。 */
  readonly workspace: WorkspaceFileAccess;
  /** 当前是否启用；每次变换读取，设置改动即时生效。 */
  readonly isEnabled?: () => boolean;
  /**
   * 指南文件名（位于工作区根目录，如 AGENTS.md / CLAUDE.md）。
   * 可传静态值，或返回当前值的 getter 以便随设置变化。
   */
  readonly filename: string | (() => string);
  /**
   * 注入内容最大字符数（防撑爆模型上下文）。与 maxLines 二选一；两者都传时 maxLines 优先。
   * 可传静态值，或返回当前值的 getter 以便随设置变化。
   */
  readonly maxChars?: number | (() => number);
  /**
   * 注入内容最大行数（按行截断，用于“只读前 N 行，其余用读取工具按需读取”）。
   * 与 maxChars 二选一；两者都传时 maxLines 优先。
   * 可传静态值，或返回当前值的 getter 以便随设置变化。
   */
  readonly maxLines?: number | (() => number);
  /**
   * 内容被截断（仍有未注入的剩余行）时，生成附加在指南末尾的“按需读取更多”提示；
   * 返回 undefined 则不附加。常用于提示模型调用文件读取工具读取后续内容。
   */
  readonly readMoreHint?: (info: WorkspaceGuideReadMoreInfo) => string | undefined;
  /** 包裹标签标题；默认 `${filename} 项目工作指南`。可传静态值或按文件名生成的函数。 */
  readonly tag?: string | ((filename: string) => string);
  /** 匹配的消息角色（默认 'user'）。 */
  readonly matchRole?: 'user' | 'system';
  /** 注入位置（默认 'prepend'，置于目标内容之前）。 */
  readonly position?: 'prepend' | 'append';
}

/** 解析静态值或 getter，返回当前值。 */
function resolveValue<T>(value: T | (() => T)): T {
  return typeof value === 'function' ? (value as () => T)() : value;
}

/** 解析包裹标签：函数按文件名生成，静态直接用，缺省为 `${filename} 项目工作指南`。 */
function resolveTag(tag: WorkspaceGuideTransformerOptions['tag'], filename: string): string {
  if (typeof tag === 'function') return tag(filename);
  if (typeof tag === 'string') return tag;
  return `${filename} 项目工作指南`;
}

/** 判断是否 Vault 根目录：相对写法（''/'.'）或 Vault 绝对地址（`vault:/`）。 */
function isVaultPath(workspacePath: string): boolean {
  return workspacePath === '' || workspacePath === '.' || /^vault:\/?$/i.test(workspacePath);
}

/**
 * 解析会话所在工作区目录。
 *
 * 优先用 `getWorkspaces()` 快照按 ID 匹配（首项为 Vault，`vault:/`）；
 * 旧契约/自定义实现退回 `getWorkspacePath`；ID 未注册时回退 Vault，保证指南读取不会因工作区失效而中断。
 */
function resolveWorkspacePath(workspace: WorkspaceFileAccess, workspaceId: string | undefined): string {
  const entries = workspace.getWorkspaces?.() ?? [];
  const matched = workspaceId === undefined ? entries[0] : entries.find((entry) => entry.id === workspaceId);
  if (matched) return matched.path;
  try {
    return workspace.getWorkspacePath?.(workspaceId) ?? '';
  } catch {
    return workspace.getWorkspacePath?.() ?? '';
  }
}

/**
 * 把 base 与 name 拼接成平台路径；复用 base 中已有的分隔符（兼容 Windows `\` 与 POSIX `/`），
 * 避免分隔符混用导致读取失败。
 */
export function joinWorkspacePath(base: string, name: string): string {
  const sep = base.includes('\\') ? '\\' : '/';
  return base.endsWith(sep) ? base + name : base + sep + name;
}

/** 按 maxLines/maxChars 截断文本，返回展示内容与剩余行数。 */
function truncate(
  text: string,
  maxLines: number | undefined,
  maxChars: number | undefined,
): { shown: string; shownLines: number; remainingLines: number; totalLines: number } {
  const allLines = text.split('\n');
  const totalLines = allLines.length;
  if (maxLines != null) {
    const n = Math.max(1, Math.floor(maxLines));
    return { shown: allLines.slice(0, n).join('\n'), shownLines: n, remainingLines: Math.max(0, totalLines - n), totalLines };
  }
  if (maxChars != null) {
    const shown = text.slice(0, Math.max(1, Math.floor(maxChars)));
    const shownLines = shown.split('\n').length;
    return { shown, shownLines, remainingLines: Math.max(0, totalLines - shownLines), totalLines };
  }
  return { shown: text, shownLines: totalLines, remainingLines: 0, totalLines };
}

/** 读取工作区根目录指南文件并包装为 `<system_reminder>` 块；文件缺失、不可读或为空时返回 undefined。 */
async function readWorkspaceGuide(
  fileApi: FileApi,
  toolPath: string,
  filename: string,
  maxLines: number | undefined,
  maxChars: number | undefined,
  tag: string,
  readMoreHint: WorkspaceGuideTransformerOptions['readMoreHint'],
): Promise<string | undefined> {
  let text: string;
  try {
    text = await fileApi.readText(toolPath);
  } catch {
    return undefined;
  }
  if (!text.trim()) return undefined;
  const { shown, shownLines, remainingLines, totalLines } = truncate(text, maxLines, maxChars);
  const lines = ['<system_reminder>', `<${tag}>`, shown, `</${tag}>`];
  if (remainingLines > 0 && readMoreHint) {
    const hint = readMoreHint({ path: toolPath, filename, totalLines, shownLines, remainingLines });
    if (hint) lines.push(hint);
  }
  lines.push('</system_reminder>');
  return lines.join('\n');
}

/**
 * 会话配置快照的新旧来源：
 * 新版 TurnExecutionContext 直接提供 `sessionData`；旧版经 `session.data` 暴露同构数据。
 */
interface SessionConfigSource {
  readonly sessionData?: { readonly workspaceId?: string };
  readonly session?: { readonly data?: { readonly workspaceId?: string } };
}

/** 读取会话的 workspaceId；两版契约都没有时返回 undefined（按 Vault 处理）。 */
function sessionWorkspaceId(context: unknown): string | undefined {
  const source = context as SessionConfigSource;
  return source.sessionData?.workspaceId ?? source.session?.data?.workspaceId;
}

/**
 * 创建“把工作区根目录的指南文件注入模型上下文”的消息转换器。
 *
 * 命中匹配角色消息时：解析会话工作区路径（未知/失效 ID 回退到 Vault 根目录），
 * 读取工作区根目录的指南文件，按 position 注入一个 `<system_reminder>` 包裹块。
 * 可选按行数/字符数截断，并在截断时用 readMoreHint 生成“按需读取更多”提示。
 * 未启用、信号已中止、文件缺失/不可读/为空时不注入。用 messageTransformerManager.register 注册，
 * 卸载时用同一实例 unregister。
 *
 * 转换器抛错会终止整条消息创建，因此读取失败只告警并跳过本次注入。
 */
export function createWorkspaceGuideTransformer(options: WorkspaceGuideTransformerOptions): MessageTransformer {
  const matchRole = options.matchRole ?? 'user';
  const position = options.position ?? 'prepend';
  return {
    id: options.id,
    intent: options.intent,
    match: (event) => event.payload.message.role === matchRole,
    transform: async (_event: unknown, context: TurnExecutionContext): Promise<MessageTransform | undefined> => {
      try {
        if (options.isEnabled?.() === false || context.signal.aborted) return undefined;
        const filename = resolveValue(options.filename);
        const maxChars = options.maxChars != null ? resolveValue(options.maxChars) : undefined;
        const maxLines = options.maxLines != null ? resolveValue(options.maxLines) : undefined;
        const workspacePath = resolveWorkspacePath(options.workspace, sessionWorkspaceId(context));
        // 读取与“读取更多提示”共用同一路径：Vault 用相对路径，注册工作区用绝对路径
        const toolPath = isVaultPath(workspacePath) ? filename : joinWorkspacePath(workspacePath, filename);
        const content = await readWorkspaceGuide(
          options.workspace.getWorkspaceFileApi(),
          toolPath,
          filename,
          maxLines,
          maxChars,
          resolveTag(options.tag, filename),
          options.readMoreHint,
        );
        if (!content || context.signal.aborted) return undefined;
        return { type: position, intent: options.intent, content: [{ type: 'text', text: content }] };
      } catch (error) {
        console.warn(`[workspace-guide:${options.id}] 读取指南失败，跳过注入:`, error);
        return undefined;
      }
    },
  };
}
