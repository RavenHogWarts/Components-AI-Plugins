import { Plugin } from '@obsidian-components/ai-api';
import type { AiApp, PluginContext, PluginManifest } from '@obsidian-components/ai-api';
import { createElement } from 'react';
import {
  SettingsStore,
  abortableDelay,
  createReactView,
  mountSettingsView,
  withFsRetry,
} from 'ai-plugin-kit';
import { loadSettings, type PluginSettings } from './settings';
import { WorkspaceManagementSettingsView } from './settingsView';

/**
 * workspaceManager / WorkspaceFileApi / SessionManager / AppDataManager 未收录于
 * vendor/ai-api 类型快照，按 inspect_docs 与运行时实际契约做最小本地声明。
 */
interface WorkspaceData {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly defaultAgentId?: string;
}

interface WorkspaceFileApi {
  readText(path: string): Promise<string>;
  write(path: string, content: string | Uint8Array): Promise<void>;
  process(path: string, change: (current: string | undefined) => string | undefined): Promise<void>;
  remove(path: string): Promise<void>;
  list(path: string): Promise<readonly unknown[]>;
}

type WorkspaceEventType = 'workspace.added' | 'workspace.removed' | 'workspace.updated' | 'workspaces.changed';

interface WorkspaceManagerApi {
  getWorkspaces(): readonly WorkspaceData[];
  getWorkspaceFileApi(): WorkspaceFileApi;
  on(type: WorkspaceEventType, listener: () => void): () => void;
  /**
   * 新版公开接口：移除注册（官方「删除工作区」入口同一路径；会话不改动，由会话列表自动归入「归档」分组）。
   * 旧版不存在，用前需判空。
   */
  delete?(id: string): Promise<void>;
  /** 非公开但真实存在：重新读取并发布工作区注册（旧版无公开 delete 时使用）。 */
  load(): Promise<unknown>;
}

interface SessionRecord {
  readonly id: string;
  readonly title?: string;
  readonly workspaceId?: string;
}

interface SessionManagerApi {
  list(): Promise<readonly SessionRecord[]>;
  getById(id: string): Promise<SessionRecord | null>;
  delete(id: string): Promise<void>;
}

interface AppDataManagerApi {
  path(...parts: readonly string[]): string;
}

/** 事件总线：用于主动补发 session.removed（应用删除会话时可能未发布，导致列表要重启才刷新）。 */
interface EventBusApi {
  publish(message: { type: string; sessionId?: string }): Promise<void>;
}

/**
 * 会话列表工作区配置文件（相对 Vault 根）。仅旧版（无公开 workspaceManager.delete）兼容路径使用。
 *
 * 为什么写 `.obsidian` 而不是用 app.vault.configDir 解析设置目录：
 * 应用（components 插件）自身对 workspace.json 也硬编码 —— 其 workspaceManager 构造器
 * `SNo = ".obsidian/plugins/components/workspace.json"`，`configPath = Gr(vaultRoot, SNo)`，
 * 即始终取「Vault 根 + .obsidian」，并未走 configDir 解析。
 * 因此这里必须镜像该常量：workspaceFileApi.process() 对相对路径从 Vault 根开始，
 * join 出的结果与应用 configPath 逐字节相同（实测一致）。
 * 若改用 app.vault.configDir 派生，在自定义设置目录（configDir ≠ .obsidian）的库里会
 * 写到应用根本不读取的位置，反而分叉；且此类库里应用自身因 SNo 写死找不到 workspace.json
 * 会直接报配置错误（configError），插件依赖 workspaceManager 也随之不可用。
 * 故保持与应用一致是唯一正确行为。
 */
const CONFIG_PATH = '.obsidian/plugins/components/workspace.json';
/**
 * 启动后延迟再合并无主会话（仅旧版）：应用启动期正批量读取/写入 session.json
 * （sessionManager.load、会话列表、内置标题），此时并发 rename 同一文件在 Windows 下会 EPERM。
 */
const ORPHAN_MIGRATE_DELAY_MS = 3000;
/** 连续改写多个会话文件之间的间隔，避免形成写入风暴 */
const ORPHAN_WRITE_GAP_MS = 200;
/**
 * 旧版被删除工作区会话的归组标识（虚拟分组，不写入 workspace.json）。
 * 新版会话列表自带「归档」分组收纳这些会话，不再改写会话记录。
 */
const REMOVED_ID = 'xdb-removed-workspaces';
const REMOVED_LABEL = '已删除工作区';
/** 旧版应用对无主会话分组的默认标签与角标（插件启用时改名为 REMOVED_LABEL 并移除角标）。 */
const ORPHAN_LABEL = '工作区不可用';
const ORPHAN_CHIP_TEXT = '本机不可用';
const DELETE_BTN_CLASS = 'xdb--WSDeleteBtn';
const DELETE_ATTR = 'data-ws-delete';
/** 本插件给 DOM 打的「已接线 / 已设可拖拽」标记；卸载时连同监听一起清掉，避免重载后重复接线。 */
const DRAG_WIRED_ATTR = 'data-ws-drag-wired';
const DROP_WIRED_ATTR = 'data-ws-drop-wired';
const DRAGGABLE_ATTR = 'data-ws-draggable';
const DROP_TARGET_CLASS = 'xdb--WSDropTarget';
/** 新版会话列表内置的「归档」分组键：收纳所属工作区已移除的会话，不是真实工作区，不可作为放置目标。 */
const ARCHIVE_KEY = 'workspace-archive';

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

export default class WorkspaceManagementPlugin extends Plugin {
  static inject = ['workspaceManager', 'sessionManager', 'appDataManager', 'eventBus'] as const;

  private store!: SettingsStore<PluginSettings>;
  private wm!: WorkspaceManagerApi;
  private sm!: SessionManagerApi;
  private fa!: WorkspaceFileApi;
  private appData!: AppDataManagerApi;
  private eventBus?: EventBusApi;
  private observer: MutationObserver | null = null;
  private releaseWorkspace: (() => void) | undefined;
  private releaseSettings: (() => void) | undefined;
  /** 本实例挂载的全部 DOM 监听共用此信号：卸载时一次移除，避免重载后旧实例监听残留 */
  private readonly domAbort = new AbortController();
  /** 删除确认弹窗的关闭函数：卸载时关掉它，避免弹窗与挂起的删除流程残留 */
  private closeModal: (() => void) | null = null;
  private draggedSessionId: string | null = null;
  private removedRelabeled = false;
  private migrateTimer: ReturnType<typeof setTimeout> | null = null;

  /** 当前设置（按需读取，设置页改动即时生效） */
  private get settings(): PluginSettings {
    return this.store?.getSettings() ?? loadSettings(undefined);
  }

  /**
   * 旧版应用：没有公开 workspaceManager.delete，会话列表也没有「归档」分组，
   * 需要插件自己改写注册表、把无主会话归入虚拟分组并改标签。新版全部交给官方语义。
   */
  private get legacy(): boolean {
    return !this.wm || typeof this.wm.delete !== 'function';
  }

  /**
   * 会话目录（相对 Vault 根）。不缓存：每次由 appDataManager 按当前 AI 基础目录配置解析，
   * 用户改动 aiBaseFolder 后无需重载插件即可跟随。
   */
  private get sessionsRel(): string {
    return this.appData.path('sessions');
  }

  async onResolving(): Promise<void> {
    this.store = new SettingsStore(this.api, loadSettings(await this.api.readData()), loadSettings);
    this.mountSettings();

    const wm = this.dependencies['workspaceManager'] as WorkspaceManagerApi | undefined;
    const sm = this.dependencies['sessionManager'] as SessionManagerApi | undefined;
    const appData = this.dependencies['appDataManager'] as AppDataManagerApi | undefined;
    if (!wm || !sm || !appData) return;
    this.wm = wm;
    this.sm = sm;
    this.fa = wm.getWorkspaceFileApi();
    this.appData = appData;
    this.eventBus = this.dependencies['eventBus'] as EventBusApi | undefined;

    this.observer = new MutationObserver((records) => {
      if (this.isRelevant(records)) this.scan();
    });
    this.observer.observe(document.body, { childList: true, subtree: true });

    // workspaces.changed 在每次成功变更（增删改/排序）后发布一次；旧版快照里的 workspace.changed 并不存在。
    this.releaseWorkspace = wm.on('workspaces.changed', () => this.scan());
    // 设置改动即时生效：按当前开关补齐或撤销各功能的 DOM 痕迹
    this.releaseSettings = this.store.subscribe(() => this.scan());

    this.scan();
  }

  /** 启动完成后错峰执行无主会话合并（仅旧版，见 ORPHAN_MIGRATE_DELAY_MS） */
  onApplicationReady(): void {
    if (!this.wm || !this.legacy || this.migrateTimer != null) return;
    this.migrateTimer = setTimeout(() => {
      this.migrateTimer = null;
      void this.migrateOrphans();
    }, ORPHAN_MIGRATE_DELAY_MS);
  }

  async onDisposing(): Promise<void> {
    if (this.migrateTimer != null) clearTimeout(this.migrateTimer);
    this.migrateTimer = null;
    this.domAbort.abort();
    this.closeModal?.();
    this.observer?.disconnect();
    this.observer = null;
    this.releaseWorkspace?.();
    this.releaseWorkspace = undefined;
    this.releaseSettings?.();
    this.releaseSettings = undefined;
    this.removeDeleteButtons();
    this.unwireDragDrop();
    document.querySelectorAll(`[${DRAG_WIRED_ATTR}]`).forEach((el) => delete (el as HTMLElement).dataset.wsDragWired);
    document.querySelectorAll(`[${DROP_WIRED_ATTR}]`).forEach((el) => delete (el as HTMLElement).dataset.wsDropWired);
    // 恢复"已删除工作区"分组的默认标签与角标：标签是插件 DOM 改动，禁用后应回到应用默认，避免残留。
    this.restoreRemovedBranch();
  }

  private mountSettings(): void {
    const api: PluginContext = this.api;
    const Form = createReactView((input: { store: SettingsStore<PluginSettings>; app: AiApp; manifest: PluginManifest }) =>
      createElement(WorkspaceManagementSettingsView, input),
    );
    mountSettingsView(api, Form, () => ({ app: api.app, manifest: api.manifest, store: this.store }));
  }

  // ===== 扫描与注入 =====

  /** 按当前设置补齐/撤销各功能：开 → 注入；关 → 立即清掉对应 DOM 痕迹，无需重载 */
  private scan(): void {
    if (!this.wm) return;
    const settings = this.settings;
    if (settings.enableDelete) {
      this.cleanupStaleButtons();
      this.injectDeleteButtons();
    } else {
      this.removeDeleteButtons();
    }
    if (this.legacy) this.relabelRemovedBranch();
    if (settings.enableDragDrop) this.wireDragDrop();
    else this.unwireDragDrop();
  }

  private removeDeleteButtons(): void {
    document.querySelectorAll<HTMLElement>(`[${DELETE_ATTR}]`).forEach((btn) => btn.remove());
  }

  /** 删除已失效工作区的删除按钮（含被删工作区残留的 disabled 按钮）。 */
  private cleanupStaleButtons(): void {
    const deletable = new Set(
      this.wm.getWorkspaces().filter((w) => w.id !== 'vault' && w.id !== REMOVED_ID).map((w) => w.id),
    );
    document.querySelectorAll<HTMLElement>(`[${DELETE_ATTR}]`).forEach((btn) => {
      if (!deletable.has(btn.getAttribute(DELETE_ATTR) ?? '')) btn.remove();
    });
  }

  private injectDeleteButtons(): void {
    const branches = document.querySelectorAll<HTMLElement>('.xdb--SessionWorkspaceBranch');
    for (const branch of branches) {
      const name = branch.getAttribute('aria-label');
      if (!name || name === REMOVED_LABEL) continue;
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
      .find((w) => w.id !== 'vault' && w.id !== REMOVED_ID && (byId !== null ? w.id === byId : w.name === name));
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

  /** 把虚拟"已删除工作区"分组的标签改名并去掉"本机不可用"标记（仅旧版）。 */
  private relabelRemovedBranch(): void {
    const branch = document.querySelector<HTMLElement>(
      `[data-session-id="workspace:${REMOVED_ID}"]`,
    );
    if (!branch) return;
    const label = branch.querySelector('.xdb--SessionListLabel');
    const chip = branch.querySelector('.xdb--Chip');
    if ((label && label.textContent !== REMOVED_LABEL) || chip) this.removedRelabeled = true;
    if (label && label.textContent !== REMOVED_LABEL) label.textContent = REMOVED_LABEL;
    chip?.remove();
  }

  /** 插件禁用时恢复"已删除工作区"分组的默认标签与"本机不可用"角标，避免 DOM 改动残留（仅旧版）。 */
  private restoreRemovedBranch(): void {
    if (!this.removedRelabeled) return;
    this.removedRelabeled = false;
    const branch = document.querySelector<HTMLElement>(
      `[data-session-id="workspace:${REMOVED_ID}"]`,
    );
    if (!branch) return;
    const label = branch.querySelector('.xdb--SessionListLabel');
    if (label && label.textContent === REMOVED_LABEL) label.textContent = ORPHAN_LABEL;
    if (label && !branch.querySelector('.xdb--Chip')) {
      const chip = label.ownerDocument.createElement('span');
      chip.setAttribute('data-variant', 'plain');
      chip.setAttribute('data-color', 'warning');
      chip.className = 'xdb--Chip';
      chip.textContent = ORPHAN_CHIP_TEXT;
      label.after(chip);
    }
  }

  // ===== 删除工作区（设置项 enableDelete，默认关闭） =====

  private async handleDelete(ws: WorkspaceData, btn: HTMLButtonElement): Promise<void> {
    if (!this.settings.enableDelete) return;
    const decision = await this.confirmWorkspaceDelete(ws);
    if (!decision || this.api.signal.aborted) return;
    btn.disabled = true;
    const failures: string[] = [];
    try {
      if (!(await this.unregisterWorkspace(ws))) {
        btn.disabled = false;
        return;
      }
      // 新版「仅删除工作区」与官方一致：会话不动，由会话列表自动归入「归档」分组。
      if (decision === 'workspace' && !this.legacy) return;
      const sessions = await this.sm.list();
      const affected = sessions.filter((session) => session.workspaceId === ws.id);
      for (const session of affected) {
        if (this.api.signal.aborted) break;
        try {
          if (decision === 'withSessions') {
            // 连同会话一起删除：删除会话记录；无论记录删除是否抛错，都清理其文件夹残留，
            // 确保 inbox.json/日志等连同文件夹一起删除。
            try {
              await this.sm.delete(session.id);
            } finally {
              await this.removeSessionFolder(session.id);
            }
          } else {
            // 旧版仅删除工作区：会话归入虚拟"已删除工作区"分组。
            await this.setSessionWorkspace(session.id, REMOVED_ID);
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          if (decision === 'withSessions') {
            // sm.delete 可能在记录删除后因文件夹清理失败而抛错（或新版底层 trash 不可用时整条抛错，
            // 由上面的文件夹兜底删除）；记录已不存在即视为成功，仅记录警告，不要误报为用户可见的失败。
            const stillExists = await this.sm
              .getById(session.id)
              .then((s) => s !== null)
              .catch(() => false);
            if (stillExists) {
              failures.push(`${session.title || session.id}: ${message}`);
              continue;
            }
            console.warn(`[workspace-management] 会话 ${session.id} 已删除，但文件夹清理失败`, error);
          } else {
            failures.push(`${session.title || session.id}: ${message}`);
            continue;
          }
        }
        if (decision === 'withSessions') await this.publishSessionRemoved(session.id);
      }
    } catch (error) {
      console.error('[workspace-management] 删除工作区失败', error);
      btn.disabled = false;
      window.alert(`删除工作区失败：${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    if (failures.length) {
      console.warn('[workspace-management] 部分会话处理失败', failures);
      window.alert(`工作区已删除，但部分会话处理失败：\n${failures.slice(0, 5).join('\n')}`);
    }
  }

  /**
   * 移除工作区注册。新版 workspaceManager 提供公开 delete（官方「删除工作区」入口同一路径），
   * 优先使用；旧版无此接口时退回「直接改写应用配置文件 + 让其重新加载」。
   * @returns 是否确实移除了注册（旧版路径下注册本就不存在时为 false）
   */
  private async unregisterWorkspace(ws: WorkspaceData): Promise<boolean> {
    if (!this.legacy) {
      await this.wm.delete!(ws.id);
      return true;
    }
    let changed = false;
    await this.fa.process(CONFIG_PATH, (current) => {
      const list = current ? (JSON.parse(current) as WorkspaceData[]) : [];
      const updated = list.filter((item) => item.id !== ws.id);
      if (updated.length === list.length) return undefined;
      changed = true;
      return JSON.stringify(updated, null, 2);
    });
    // 始终刷新工作区注册，即使后续会话处理失败，避免工作区残留在状态里。
    if (changed) await this.wm.load();
    return changed;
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
      actions.appendChild(
        makeButton(
          'workspace',
          this.legacy ? '仅删除工作区（会话归入已删除工作区）' : '仅删除工作区（会话移到「归档」）',
          '',
          'soft',
        ),
      );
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

  // ===== 无主会话合并（仅旧版） =====

  /** 合并所有无主会话（workspaceId 已不在注册中）到虚拟分组。 */
  private async migrateOrphans(): Promise<void> {
    try {
      const registered = new Set(this.wm.getWorkspaces().map((w) => w.id));
      const sessions = await this.sm.list();
      const orphans = sessions.filter((s) => {
        const wid = s.workspaceId;
        return !!wid && wid !== 'vault' && wid !== REMOVED_ID && !registered.has(wid);
      });
      for (const session of orphans) {
        if (this.api.signal.aborted) break;
        await this.setSessionWorkspace(session.id, REMOVED_ID);
        await abortableDelay(ORPHAN_WRITE_GAP_MS, this.api.signal);
      }
    } catch (error) {
      if (!this.api.signal.aborted) {
        console.error('[workspace-management] 合并无主会话失败', error);
      }
    }
  }

  /**
   * 直接改写会话记录里的 workspaceId（应用禁止通过 Session.update 修改，但会侦测本文件的变更并重新分组）。
   * 用 process 在同一把路径锁内完成「读-改-写」：应用随时可能保存 title/status 到同一文件，
   * 分开的 readText + write 会把中间的应用写入覆盖掉。记录缺失时静默跳过。
   * 瞬时文件错误（Windows 并发 rename 的 EPERM/EBUSY）按退避重试。
   */
  private async setSessionWorkspace(sessionId: string, workspaceId: string): Promise<void> {
    const file = `${this.sessionsRel}/${sessionId}/session.json`;
    await withFsRetry(
      () =>
        this.fa.process(file, (current) => {
          if (current === undefined) return undefined;
          const data = JSON.parse(current) as { workspaceId?: string; [key: string]: unknown };
          if (data.workspaceId === workspaceId) return undefined;
          data.workspaceId = workspaceId;
          return JSON.stringify(data, null, 2);
        }),
      { signal: this.api.signal },
    );
  }

  /**
   * 强制删除会话文件夹（含 session.json、inbox.json、日志等）。
   * sm.delete 依赖 files.trash，可能在记录删除后仍留下文件夹残留；此处用 remove 永久删除兜底。
   * 已不存在（如 sm.delete 成功移入废纸篓）时静默返回；remove 偶发未生效时重试一次。
   */
  private async removeSessionFolder(sessionId: string): Promise<void> {
    const target = `${this.sessionsRel}/${sessionId}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!await this.sessionFolderExists(target)) return;
      try {
        await this.fa.remove(target);
      } catch (error) {
        console.warn(`[workspace-management] 清理会话文件夹失败: ${sessionId}`, error);
      }
    }
  }

  /** 会话文件夹是否存在。用 list 判定：fa.stat 对已删除文件夹会假阳性。 */
  private async sessionFolderExists(target: string): Promise<boolean> {
    try {
      await this.fa.list(target);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 补发 session.removed，确保会话列表立即刷新。
   * 会话列表仅在该事件（经 eventBus 单 type 订阅）触发时重新读取并移除行；
   * 若应用自身未发布（如删除前抛错），不发此事件则列表要等重启才消失。
   * 会话仍存在时发布无害：列表重读会保留该行。
   */
  private async publishSessionRemoved(sessionId: string): Promise<void> {
    try {
      await this.eventBus?.publish({ type: 'session.removed', sessionId });
    } catch (error) {
      console.warn('[workspace-management] 补发 session.removed 失败', error);
    }
  }

  // ===== 拖拽改归属（设置项 enableDragDrop） =====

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
      window.alert(`移动会话失败：${error instanceof Error ? error.message : String(error)}`);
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
