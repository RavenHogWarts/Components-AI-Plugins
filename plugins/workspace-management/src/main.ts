import { Plugin } from '@obsidian-components/ai-api';
import type {
  AiApp,
  EventBusApi,
  PluginManifest,
  SessionData,
  SessionManagerApi,
  WorkspaceData,
  WorkspaceManager,
} from '@obsidian-components/ai-api';
import { createElement } from 'react';
import {
  SettingsStore,
  abortableDelay,
  createReactView,
  createSessionRemover,
  mountSettingsView,
  withFsRetry,
  type SessionRemover,
} from 'ai-plugin-kit';
import { loadSettings, type PluginSettings } from './settings';
import { WorkspaceManagementSettingsView } from './settingsView';

const INJECT = ['workspaceManager', 'sessionManager', 'appDataManager', 'eventBus'] as const;

/** 会话记录里 workspaceId 字段的最小视图（扩展字段，SessionData 以索引签名承载） */
interface SessionWorkspaceField {
  readonly workspaceId?: unknown;
}

/** 连续删除多个会话之间的间隔，避免形成写入风暴 */
const SESSION_DELETE_GAP_MS = 200;
const DELETE_BTN_CLASS = 'xdb--WSDeleteBtn';
const DELETE_ATTR = 'data-ws-delete';
/** 本插件给 DOM 打的「已接线 / 已设可拖拽」标记；卸载时连同监听一起清掉，避免重载后重复接线。 */
const DRAG_WIRED_ATTR = 'data-ws-drag-wired';
const DROP_WIRED_ATTR = 'data-ws-drop-wired';
const DRAGGABLE_ATTR = 'data-ws-draggable';
const DROP_TARGET_CLASS = 'xdb--WSDropTarget';
/** 会话列表内置的「归档」分组键：收纳所属工作区已移除的会话，不是真实工作区，不可作为放置目标。 */
const ARCHIVE_KEY = 'workspace-archive';
/** Vault 工作区的固定 ID（WorkspaceManager.getWorkspaces 首项），不可删除 */
const VAULT_ID = 'vault';

const TRASH_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"',
  ' fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"',
  ' class="lucide lucide-trash-2" aria-hidden="true">',
  '<path d="M3 6h18"></path>',
  '<path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>',
  '<path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>',
  '<line x1="10" x2="10" y1="11" y2="17"></line>',
  '<line x1="14" x2="14" y1="11" y2="17"></line>',
  '</svg>',
].join('');

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function workspaceIdOf(session: SessionData): string | undefined {
  const value = (session as SessionWorkspaceField).workspaceId;
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export default class WorkspaceManagementPlugin extends Plugin<typeof INJECT> {
  static inject = INJECT;

  private store!: SettingsStore<PluginSettings>;
  /** 带退级的会话删除（sessionManager.delete 失败时永久删文件夹并补发 session.data.removed），见 kit createSessionRemover */
  private removeSession!: SessionRemover;
  private observer: MutationObserver | null = null;
  private readonly releases: Array<() => void> = [];
  /** 本实例挂载的全部 DOM 监听共用此信号：卸载时一次移除，避免重载后旧实例监听残留 */
  private readonly domAbort = new AbortController();
  /** 删除确认弹窗的关闭函数：卸载时关掉它，避免弹窗与挂起的删除流程残留 */
  private closeModal: (() => void) | null = null;
  private draggedSessionId: string | null = null;

  /** 当前设置（按需读取，设置页改动即时生效） */
  private get settings(): PluginSettings {
    return this.store?.getSettings() ?? loadSettings(undefined);
  }

  private get wm(): WorkspaceManager {
    return this.dependencies.workspaceManager;
  }

  private get sm(): SessionManagerApi {
    return this.dependencies.sessionManager;
  }

  /** Vault 工作区的文件 API（会话目录位于 Vault 内，由 appDataManager 解析） */
  private get vaultFiles() {
    return this.wm.getWorkspaceFileApi(undefined);
  }

  /**
   * 会话目录（vault:/ 绝对路径）。不缓存：每次由 appDataManager 按当前 AI 基础目录配置解析，
   * 用户改动数据目录后无需重载插件即可跟随。
   */
  private get sessionsDir(): string {
    return this.dependencies.appDataManager.path('sessions');
  }

  async onResolving(): Promise<void> {
    this.store = new SettingsStore(this.api, loadSettings(await this.api.readData()), loadSettings);
    this.mountSettings();
    this.removeSession = createSessionRemover({
      sessionManager: this.sm,
      fileApi: this.vaultFiles,
      sessionsDir: () => this.sessionsDir,
      eventBus: this.dependencies.eventBus as EventBusApi,
      signal: this.api.signal,
      warn: (message, error) => console.warn(`[workspace-management] ${message}`, error),
    });

    this.observer = new MutationObserver((records) => {
      if (this.isRelevant(records)) this.scan();
    });
    this.observer.observe(document.body, { childList: true, subtree: true });

    // workspaces.changed 在每次成功变更（增删改/排序）后发布一次
    this.releases.push(this.wm.on('workspaces.changed', () => this.scan()));
    // 设置改动即时生效：按当前开关补齐或撤销各功能的 DOM 痕迹
    this.releases.push(this.store.subscribe(() => this.scan()));

    this.scan();
  }

  async onDisposing(): Promise<void> {
    this.domAbort.abort();
    this.closeModal?.();
    this.observer?.disconnect();
    this.observer = null;
    for (const release of this.releases.splice(0)) release();
    this.removeDeleteButtons();
    this.unwireDragDrop();
    document.querySelectorAll(`[${DRAG_WIRED_ATTR}]`).forEach((el) => delete (el as HTMLElement).dataset.wsDragWired);
    document.querySelectorAll(`[${DROP_WIRED_ATTR}]`).forEach((el) => delete (el as HTMLElement).dataset.wsDropWired);
  }

  private mountSettings(): void {
    const api = this.api;
    const Form = createReactView((input: { store: SettingsStore<PluginSettings>; app: AiApp; manifest: PluginManifest }) =>
      createElement(WorkspaceManagementSettingsView, input),
    );
    mountSettingsView(api, Form, () => ({ app: api.app, manifest: api.manifest, store: this.store }));
  }

  // ===== 扫描与注入 =====

  /** 按当前设置补齐/撤销各功能：开 → 注入；关 → 立即清掉对应 DOM 痕迹，无需重载 */
  private scan(): void {
    const settings = this.settings;
    if (settings.enableDelete) {
      this.cleanupStaleButtons();
      this.injectDeleteButtons();
    } else {
      this.removeDeleteButtons();
    }
    if (settings.enableDragDrop) this.wireDragDrop();
    else this.unwireDragDrop();
  }

  private removeDeleteButtons(): void {
    document.querySelectorAll<HTMLElement>(`[${DELETE_ATTR}]`).forEach((btn) => btn.remove());
  }

  /** 删除已失效工作区的删除按钮（含被删工作区残留的 disabled 按钮）。 */
  private cleanupStaleButtons(): void {
    const deletable = new Set(
      this.wm.getWorkspaces().filter((w) => w.id !== VAULT_ID).map((w) => w.id),
    );
    document.querySelectorAll<HTMLElement>(`[${DELETE_ATTR}]`).forEach((btn) => {
      if (!deletable.has(btn.getAttribute(DELETE_ATTR) ?? '')) btn.remove();
    });
  }

  private injectDeleteButtons(): void {
    const branches = document.querySelectorAll<HTMLElement>('.xdb--SessionWorkspaceBranch');
    for (const branch of branches) {
      const name = branch.getAttribute('aria-label');
      if (!name) continue;
      const actions = branch.querySelector<HTMLElement>('.xdb--SessionWorkspaceActions');
      if (!actions || actions.querySelector(`[${DELETE_ATTR}]`)) continue;
      const ws = this.findDeletable(branch, name);
      if (ws) this.appendDeleteButton(actions, ws);
    }
  }

  /** 优先用分支祖先的 workspace:<id> 定位（名称可重复/可改），拿不到时退回按名称匹配。 */
  private findDeletable(branch: HTMLElement, name: string): WorkspaceData | undefined {
    const key = branch.closest<HTMLElement>('[data-session-id]')?.getAttribute('data-session-id') ?? '';
    const byId = key.startsWith('workspace:') ? key.slice('workspace:'.length) : null;
    return this.wm
      .getWorkspaces()
      .find((w) => w.id !== VAULT_ID && (byId !== null ? w.id === byId : w.name === name));
  }

  private appendDeleteButton(actions: HTMLElement, ws: WorkspaceData): void {
    const doc = actions.ownerDocument;
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = `xdb--Button xdb--IconButton ${DELETE_BTN_CLASS}`;
    btn.setAttribute('data-color', 'default');
    btn.setAttribute('data-shape', 'default');
    btn.setAttribute('data-size', 'sm');
    btn.setAttribute('data-slot', 'icon-button');
    btn.setAttribute('data-variant', 'ghost');
    btn.setAttribute(DELETE_ATTR, ws.id);
    btn.title = '删除工作区';
    btn.setAttribute('aria-label', `删除工作区 · ${ws.name}`);
    btn.innerHTML = TRASH_SVG;
    btn.addEventListener(
      'click',
      (event) => {
        event.preventDefault();
        event.stopPropagation();
        void this.handleDelete(ws, btn);
      },
      { signal: this.domAbort.signal },
    );
    actions.appendChild(btn);
  }

  // ===== 删除工作区（设置项 enableDelete，默认关闭） =====

  private async handleDelete(ws: WorkspaceData, btn: HTMLButtonElement): Promise<void> {
    if (!this.settings.enableDelete) return;
    const decision = await this.confirmWorkspaceDelete(ws);
    if (!decision || this.api.signal.aborted) return;
    btn.disabled = true;
    const failures: string[] = [];
    try {
      await this.wm.delete(ws.id);
      // 「仅删除工作区」与官方一致：会话不动，由会话列表自动归入「归档」分组。
      if (decision === 'workspace') return;
      const sessions = await this.sm.list();
      const affected = sessions.filter((session) => workspaceIdOf(session) === ws.id);
      for (const [index, session] of affected.entries()) {
        if (this.api.signal.aborted) break;
        if (index > 0) await abortableDelay(SESSION_DELETE_GAP_MS, this.api.signal);
        const label = session.title || session.id;
        // kit 删除器负责退级（trash 不可用时永久删文件夹）与补发 session.data.removed
        const result = await this.removeSession(session.id);
        if (!result.ok) failures.push(`${label}: ${describeError(result.error)}`);
      }
    } catch (error) {
      console.error('[workspace-management] 删除工作区失败', error);
      btn.disabled = false;
      window.alert(`删除工作区失败：${describeError(error)}`);
      return;
    }
    if (failures.length) {
      console.warn('[workspace-management] 部分会话删除失败', failures);
      window.alert(`工作区已删除，但部分会话删除失败：\n${failures.slice(0, 5).join('\n')}`);
    }
  }

  /**
   * 自绘删除确认弹窗（Portal 到 body + fixed），提供两种处理方式与取消。
   * 应用无现成可用的选择对话框（window.confirm 只能返回布尔），故用应用按钮样式自绘。
   * @returns 'workspace' 仅删工作区 | 'withSessions' 连同会话删除 | null 取消。
   */
  private confirmWorkspaceDelete(ws: WorkspaceData): Promise<'workspace' | 'withSessions' | null> {
    return new Promise((resolve) => {
      const doc = document;
      const signal = this.domAbort.signal;
      const backdrop = doc.createElement('div');
      backdrop.className = 'xdb--WSModalBackdrop';
      const modal = doc.createElement('div');
      modal.className = 'xdb--WSModal';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      const title = doc.createElement('div');
      title.className = 'xdb--WSModalTitle';
      title.textContent = `删除工作区「${ws.name}」`;
      const body = doc.createElement('div');
      body.className = 'xdb--WSModalBody';
      body.textContent = '工作区将从列表中移除。请选择其会话的处理方式：';
      const actions = doc.createElement('div');
      actions.className = 'xdb--WSModalActions';
      let settled = false;
      const close = (result: 'workspace' | 'withSessions' | null): void => {
        if (settled) return;
        settled = true;
        this.closeModal = null;
        backdrop.remove();
        resolve(result);
      };
      this.closeModal = () => close(null);
      const makeButton = (
        act: 'cancel' | 'workspace' | 'withSessions',
        label: string,
        extraClass = '',
        variant = 'ghost',
        color = 'default',
      ): HTMLButtonElement => {
        const button = doc.createElement('button');
        button.type = 'button';
        button.className = `xdb--Button ${extraClass}`.trim();
        button.setAttribute('data-act', act);
        button.setAttribute('data-variant', variant);
        button.setAttribute('data-color', color);
        button.setAttribute('data-size', 'sm');
        button.textContent = label;
        button.addEventListener(
          'click',
          () => close(act === 'cancel' ? null : act === 'withSessions' ? 'withSessions' : 'workspace'),
          { signal },
        );
        return button;
      };
      actions.appendChild(makeButton('cancel', '取消'));
      actions.appendChild(makeButton('workspace', '仅删除工作区（会话移到「归档」）', '', 'soft'));
      actions.appendChild(makeButton('withSessions', '连同会话一起删除', 'xdb--WSDeleteConfirm', 'solid', 'danger'));
      modal.append(title, body, actions);
      backdrop.appendChild(modal);
      doc.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') close(null);
      }, { signal });
      backdrop.addEventListener('click', (event) => {
        if (event.target === backdrop) close(null);
      }, { signal });
      doc.body.appendChild(backdrop);
    });
  }

  // ===== 拖拽改归属（设置项 enableDragDrop） =====

  /**
   * 修改会话所属工作区。优先走 sessionManager.update（workspaceId 是扩展字段，由 SessionManager 合并持久化），
   * 写后回读确认；未被接受时退回直接改写会话记录文件（应用会侦测该文件变更并重新分组）。
   * 文件路径用 process 在同一把路径锁内完成「读-改-写」：应用随时可能保存 title/status 到同一文件，
   * 分开的 readText + write 会把中间的应用写入覆盖掉。瞬时文件错误（Windows 并发 rename 的 EPERM/EBUSY）按退避重试。
   */
  private async setSessionWorkspace(sessionId: string, workspaceId: string): Promise<void> {
    await this.sm.update(sessionId, { workspaceId });
    const latest = await this.sm.getById(sessionId).catch(() => null);
    if (latest && workspaceIdOf(latest) === workspaceId) return;
    const file = `${this.sessionsDir}/${sessionId}/session.json`;
    await withFsRetry(
      () =>
        this.vaultFiles.process(file, (current) => {
          if (current === undefined) return undefined;
          const data = JSON.parse(current) as { workspaceId?: string; [key: string]: unknown };
          if (data.workspaceId === workspaceId) return undefined;
          data.workspaceId = workspaceId;
          return JSON.stringify(data, null, 2);
        }),
      { signal: this.api.signal },
    );
  }

  private wireDragDrop(): void {
    const signal = this.domAbort.signal;
    // 会话行可拖拽。跳过分组标题行：真实工作区为 workspace:<id>，内置「归档」分组为 workspace-archive。
    const sessionItems = document.querySelectorAll<HTMLElement>(
      `[data-slot="session-list-virtual-item"][data-session-id]:not([data-session-id^="workspace:"]):not([data-session-id="${ARCHIVE_KEY}"])`,
    );
    for (const item of sessionItems) {
      if (item.querySelector('.xdb--SessionWorkspaceBranch')) continue;
      const row = item.querySelector<HTMLElement>('.xdb--SessionListRow') ?? item;
      // 监听只挂一次（用独立标记，与 draggable 属性解耦：开关来回切换只改 draggable，不重复挂监听）
      if (!row.hasAttribute(DRAG_WIRED_ATTR)) {
        row.setAttribute(DRAG_WIRED_ATTR, '1');
        // 从 currentTarget 读取当前会话 ID，避免虚拟列表复用节点后闭包读到过期 ID。
        row.addEventListener('dragstart', (event) => this.onDragStart(event), { signal });
        row.addEventListener('dragend', () => this.onDragEnd(), { signal });
      }
      if (row.getAttribute('draggable') !== 'true') {
        row.setAttribute(DRAGGABLE_ATTR, '1');
        row.setAttribute('draggable', 'true');
      }
    }
    // 工作区分支作为放置目标（内置「归档」分组除外）。
    const branches = document.querySelectorAll<HTMLElement>('.xdb--SessionWorkspaceBranch');
    for (const branch of branches) {
      if (branch.closest(`[data-session-id="${ARCHIVE_KEY}"]`)) continue;
      if (branch.hasAttribute(DROP_WIRED_ATTR)) continue;
      branch.setAttribute(DROP_WIRED_ATTR, '1');
      branch.addEventListener('dragover', (event) => this.onDragOver(event), { signal });
      branch.addEventListener('dragleave', () => this.onDragLeave(), { signal });
      branch.addEventListener('drop', (event) => void this.onDrop(event), { signal });
    }
  }

  /** 关闭开关/卸载时撤销可拖拽标记；监听保留在节点上但无 dragstart 来源，等同停用 */
  private unwireDragDrop(): void {
    document
      .querySelectorAll<HTMLElement>(`[${DRAGGABLE_ATTR}]`)
      .forEach((row) => {
        row.removeAttribute('draggable');
        row.removeAttribute(DRAGGABLE_ATTR);
      });
    this.onDragEnd();
  }

  private onDragStart(event: DragEvent): void {
    const row = event.currentTarget as HTMLElement | null;
    const sessionId = row?.closest<HTMLElement>('[data-session-id]')?.getAttribute('data-session-id') ?? '';
    if (!sessionId) {
      event.preventDefault();
      return;
    }
    this.draggedSessionId = sessionId;
    if (event.dataTransfer) {
      event.dataTransfer.setData('text/plain', sessionId);
      event.dataTransfer.effectAllowed = 'move';
    }
  }

  private onDragEnd(): void {
    this.draggedSessionId = null;
    document.querySelectorAll(`.${DROP_TARGET_CLASS}`).forEach((el) => el.classList.remove(DROP_TARGET_CLASS));
  }

  private onDragOver(event: DragEvent): void {
    if (!event.dataTransfer || !this.draggedSessionId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    (event.currentTarget as HTMLElement).classList.add(DROP_TARGET_CLASS);
  }

  private onDragLeave(): void {
    document.querySelectorAll(`.${DROP_TARGET_CLASS}`).forEach((el) => el.classList.remove(DROP_TARGET_CLASS));
  }

  private async onDrop(event: DragEvent): Promise<void> {
    const branch = event.currentTarget as HTMLElement;
    branch.classList.remove(DROP_TARGET_CLASS);
    event.preventDefault();
    const sessionId =
      this.draggedSessionId ?? event.dataTransfer?.getData('text/plain') ?? '';
    const target = branch.closest<HTMLElement>('[data-session-id]');
    const targetKey = target?.getAttribute('data-session-id') ?? '';
    if (!sessionId || !targetKey.startsWith('workspace:') || targetKey === ARCHIVE_KEY) return;
    const workspaceId = targetKey.slice('workspace:'.length);
    try {
      await this.setSessionWorkspace(sessionId, workspaceId);
    } catch (error) {
      console.error('[workspace-management] 移动会话失败', error);
      window.alert(`移动会话失败：${describeError(error)}`);
    } finally {
      this.draggedSessionId = null;
    }
  }

  // ===== 观察器过滤 =====

  private isRelevant(records: MutationRecord[]): boolean {
    return records.some((record) => {
      const target = record.target;
      if (target instanceof Element && target.closest('.xdb--SessionListContainer')) return true;
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue;
        if (
          node.matches('.xdb--SessionWorkspaceBranch, .xdb--SessionListRow') ||
          node.querySelector('.xdb--SessionWorkspaceBranch, .xdb--SessionListRow') ||
          node.closest('.xdb--SessionListContainer')
        ) {
          return true;
        }
      }
      return false;
    });
  }
}
