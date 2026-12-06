import type { PluginInfo } from '@obsidian-components/ai-api';
import { BRAND, descriptionCandidatesOf, displayNameOf, idOf, nameCandidatesOf } from './manifest';
import { ICONS } from './icons';
import type { Entry, Snapshot, UpdateStore } from './store';

const BUTTON_ATTR = 'data-xdb-update-button';
const CHIP_ATTR = 'data-xdb-update-chip';
const TOOLBAR_ATTR = 'data-xdb-update-check-all';
const SPIN_CLASS = 'xdb--PUSpin';

interface ButtonSpec {
  readonly icon: string;
  readonly color: 'default' | 'accent' | 'danger';
  readonly busy: boolean;
}

/** 行内按钮只在「有更新」的两个阶段（available / updating）出现；其余状态不占位，统一走工具栏的检查按钮 */
const svgFrom = (markup: string): SVGElement => {
  const template = document.createElement('template');
  template.innerHTML = markup;
  return template.content.firstElementChild as SVGElement;
};

const SPECS: Record<Entry['state'], ButtonSpec> = {
  checking: { icon: ICONS.loader, color: 'default', busy: true },
  'up-to-date': { icon: ICONS.check, color: 'default', busy: false },
  available: { icon: ICONS.upgrade, color: 'accent', busy: false },
  updating: { icon: ICONS.loader, color: 'accent', busy: true },
  error: { icon: ICONS.alert, color: 'danger', busy: false },
};

function labelFor(display: string, current: string, entry: Entry & { state: 'available' | 'updating' }): string {
  return entry.state === 'available'
    ? `${display}：更新到 v${entry.latest}（当前 v${current}） · ${BRAND}`
    : `${display}：正在更新到 v${entry.latest}… · ${BRAND}`;
}

/**
 * 向 AI 设置的插件列表注入两处 DOM（应用未提供扩展点，只能改 DOM，MutationObserver 跟随列表重渲染）：
 * - 工具栏（.xdb--PluginListToolbar）追加「检查更新」按钮，触发一次全量检查；
 * - 有新版本的受管插件行（.xdb--PluginListActions）显示更新按钮与新版本角标，没有更新时不占位。
 * 状态变化不会改动列表 DOM，由 store 订阅驱动重绘；禁用插件时移除全部注入节点。
 */
export class ListButtons {
  private readonly observer: MutationObserver;
  private unsubscribe?: () => void;

  constructor(
    private readonly deps: {
      readonly tracked: () => readonly PluginInfo[];
      readonly store: UpdateStore;
      readonly onClick: (id: string) => void;
      readonly onCheckAll: () => void;
    },
  ) {
    this.observer = new MutationObserver((records) => {
      if (this.isRelevant(records)) this.scan();
    });
  }

  start(): void {
    this.observer.observe(document.body, { childList: true, subtree: true });
    this.unsubscribe = this.deps.store.subscribe(() => this.scan());
    this.scan();
  }

  destroy(): void {
    this.observer.disconnect();
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    document
      .querySelectorAll<HTMLElement>(`[${BUTTON_ATTR}], [${CHIP_ATTR}], [${TOOLBAR_ATTR}]`)
      .forEach((element) => element.remove());
  }

  scan(): void {
    const snapshot = this.deps.store.getSnapshot();
    this.renderToolbars(snapshot);
    const tracked = this.deps.tracked();
    const actions = document.querySelectorAll<HTMLElement>('.xdb--PluginListActions');
    for (const container of actions) {
      const row = container.closest<HTMLElement>('.xdb--SettingRow');
      const info = row ? this.matchRow(row, tracked) : undefined;
      const entry = info ? this.deps.store.get(idOf(info)) : undefined;
      const button = container.querySelector<HTMLButtonElement>(`[${BUTTON_ATTR}]`);
      const chip = container.querySelector<HTMLElement>(`[${CHIP_ATTR}]`);
      if (!info || !entry || (entry.state !== 'available' && entry.state !== 'updating')) {
        button?.remove();
        chip?.remove();
        continue;
      }
      if (!button) container.prepend(this.createRowButton(idOf(info)));
      this.renderRow(container, info, entry);
    }
  }

  private renderRow(
    container: HTMLElement,
    info: PluginInfo,
    entry: Extract<Entry, { state: 'available' | 'updating' }>,
  ): void {
    const button = container.querySelector<HTMLButtonElement>(`[${BUTTON_ATTR}]`);
    if (!button) return;
    const spec = SPECS[entry.state];
    button.innerHTML = spec.icon;
    button.disabled = spec.busy;
    // 只提供无障碍名称：悬停提示与官方图标按钮不一致，且按钮本身带强调色，无需再解释
    button.setAttribute('aria-label', labelFor(displayNameOf(info), info.manifest.version ?? '0.0.0', entry));
    button.setAttribute('data-color', spec.color);
    button.setAttribute('data-state', entry.state);
    button.classList.toggle(SPIN_CLASS, spec.busy);

    let chip = container.querySelector<HTMLElement>(`[${CHIP_ATTR}]`);
    if (!chip) {
      chip = container.ownerDocument.createElement('span');
      chip.className = 'xdb--Chip xdb--PUChip';
      chip.setAttribute(CHIP_ATTR, idOf(info));
      chip.setAttribute('data-variant', 'plain');
      chip.setAttribute('data-color', 'accent');
      container.prepend(chip);
    }
    chip.textContent = `v${entry.latest}`;
  }

  private createRowButton(id: string): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'xdb--Button xdb--IconButton xdb--PUButton';
    button.setAttribute(BUTTON_ATTR, id);
    button.setAttribute('data-shape', 'default');
    button.setAttribute('data-size', 'xs');
    button.setAttribute('data-slot', 'icon-button');
    button.setAttribute('data-variant', 'ghost');
    button.addEventListener('click', (event) => {
      // 列表行自身可能绑定点击（展开设置），阻止冒泡，且每次按 id 重新解析以免闭包持有过期清单
      event.preventDefault();
      event.stopPropagation();
      this.deps.onClick(id);
    });
    return button;
  }

  /** 工具栏按钮沿用官方「安装/刷新」的外观（outline、md、图标 + 文字），有更新时转为强调色并带数量 */
  private renderToolbars(snapshot: Snapshot): void {
    const available = [...snapshot.entries.values()].filter((entry) => entry.state === 'available').length;
    const busy = snapshot.busy;
    for (const toolbar of document.querySelectorAll<HTMLElement>('.xdb--PluginListToolbar')) {
      const group = toolbar.querySelector<HTMLElement>('.xdb--ButtonGroup');
      if (!group) continue;
      let button = group.querySelector<HTMLButtonElement>(`[${TOOLBAR_ATTR}]`);
      if (!button) {
        button = this.createToolbarButton();
        group.append(button);
      }
      button.disabled = busy;
      const wasBusy = button.getAttribute('data-busy') === 'true';
      let svg = button.querySelector<SVGElement>('svg');
      // 仅在图标确实要变时才替换节点，避免每次重绘都改动 DOM 再触发观察者
      if (!svg || wasBusy !== busy) {
        const next = svgFrom(busy ? ICONS.loader : ICONS.cloudDownload);
        svg?.replaceWith(next);
        svg = next;
        button.prepend(next);
      }
      svg.classList.toggle(SPIN_CLASS, busy);
      button.setAttribute('data-color', available > 0 ? 'accent' : 'default');
      button.setAttribute('data-busy', String(busy));
      button.setAttribute('data-available', String(available));
      const text = busy ? '检查中…' : available > 0 ? `检查更新（${available}）` : '检查更新';
      const label = busy
        ? '正在检查全部插件的更新'
        : available > 0
          ? `检查更新：${available} 个插件有新版本`
          : '检查全部插件的更新';
      // 只提供无障碍名称，不设 title
      button.setAttribute('aria-label', `${label} · ${BRAND}`);
      const textNode = [...button.childNodes].find((node) => node.nodeType === Node.TEXT_NODE);
      if (textNode) textNode.textContent = text;
      else button.append(text);
    }
  }

  private createToolbarButton(): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'xdb--Button xdb--PUCheckAll';
    button.setAttribute(TOOLBAR_ATTR, '');
    button.setAttribute('data-color', 'default');
    button.setAttribute('data-shape', 'default');
    button.setAttribute('data-size', 'md');
    button.setAttribute('data-slot', 'button');
    button.setAttribute('data-variant', 'outline');
    button.append(document.createTextNode('检查更新'));
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.deps.onCheckAll();
    });
    return button;
  }

  /**
   * 行标题显示的是按界面语言选出的名称（顶层 name 或某个翻译），与清单原文字未必相同，
   * 因此按「全部候选名」匹配；行上显示同名但描述对不上的（如与官方插件重名）不属于受管插件。
   */
  private matchRow(row: HTMLElement, tracked: readonly PluginInfo[]): PluginInfo | undefined {
    const title = row.querySelector<HTMLElement>('.xdb--SettingRowTitle');
    if (!title) return undefined;
    let text = '';
    for (const node of title.childNodes) {
      if (node instanceof Element && node.classList.contains('xdb--PluginVersion')) continue;
      text += node.textContent ?? '';
    }
    const candidates = tracked.filter((info) => nameCandidatesOf(info).has(text.trim()));
    if (candidates.length === 0) return undefined;
    const description = row.querySelector('.xdb--SettingRowDescription')?.textContent?.trim() ?? '';
    if (!description) return candidates[0];
    const matched = candidates.filter((info) => descriptionCandidatesOf(info).has(description));
    return matched.length > 0 ? matched[0] : undefined;
  }

  private isRelevant(records: MutationRecord[]): boolean {
    return records.some((record) => {
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue;
        if (
          node.hasAttribute(BUTTON_ATTR) ||
          node.hasAttribute(CHIP_ATTR) ||
          node.hasAttribute(TOOLBAR_ATTR) ||
          node.querySelector(`[${TOOLBAR_ATTR}]`) != null
        ) {
          continue;
        }
        if (
          node.matches('.xdb--PluginListActions') ||
          node.matches('.xdb--PluginListToolbar') ||
          node.querySelector('.xdb--PluginListActions, .xdb--PluginListToolbar')
        ) {
          return true;
        }
      }
      return false;
    });
  }
}
