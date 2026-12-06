import type { PluginInfo } from '@obsidian-components/ai-api';
import { BRAND, descriptionCandidatesOf, displayNameOf, idOf, nameCandidatesOf } from './manifest';
import { ICONS } from './icons';
import type { Entry, UpdateStore } from './store';

const BUTTON_ATTR = 'data-xdb-update-button';
const CHIP_ATTR = 'data-xdb-update-chip';
const SPIN_CLASS = 'xdb--PUSpin';

interface ButtonSpec {
  readonly icon: string;
  readonly color: 'default' | 'accent' | 'danger';
  readonly busy: boolean;
}

const SPECS: Record<Entry['state'] | 'idle', ButtonSpec> = {
  idle: { icon: ICONS.refresh, color: 'default', busy: false },
  checking: { icon: ICONS.loader, color: 'default', busy: true },
  'up-to-date': { icon: ICONS.check, color: 'default', busy: false },
  available: { icon: ICONS.upgrade, color: 'accent', busy: false },
  updating: { icon: ICONS.loader, color: 'accent', busy: true },
  error: { icon: ICONS.alert, color: 'danger', busy: false },
};

function labelFor(display: string, current: string, entry: Entry | undefined): string {
  switch (entry?.state) {
    case 'checking':
      return `${display}：正在检查更新`;
    case 'up-to-date':
      return `${display}：已是最新版本（v${entry.latest}）`;
    case 'available':
      return `${display}：更新到 v${entry.latest}（当前 v${current}）`;
    case 'updating':
      return `${display}：正在更新到 v${entry.latest}…`;
    case 'error':
      return `${display}：${entry.message}`;
    default:
      return `${display}：检查更新`;
  }
}

/**
 * 向 AI 设置的插件列表行（.xdb--PluginListActions）注入「检查/更新」按钮。
 * 应用未提供该处的扩展点，只能改 DOM：按行标题匹配到插件，MutationObserver 跟随列表重渲染，
 * 并在状态变化时刷新按钮外观。禁用插件时移除全部注入节点。
 */
export class ListButtons {
  private readonly observer: MutationObserver;
  private unsubscribe?: () => void;

  constructor(
    private readonly deps: {
      readonly tracked: () => readonly PluginInfo[];
      readonly store: UpdateStore;
      readonly onClick: (id: string) => void;
    },
  ) {
    this.observer = new MutationObserver((records) => {
      if (this.isRelevant(records)) this.scan();
    });
  }

  start(): void {
    this.observer.observe(document.body, { childList: true, subtree: true });
    // 状态变化（检查结果、更新进度）不会改动列表 DOM，必须由 store 驱动重绘
    this.unsubscribe = this.deps.store.subscribe(() => this.scan());
    this.scan();
  }

  destroy(): void {
    this.observer.disconnect();
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    document
      .querySelectorAll<HTMLElement>(`[${BUTTON_ATTR}], [${CHIP_ATTR}]`)
      .forEach((element) => element.remove());
  }

  scan(): void {
    const tracked = this.deps.tracked();
    const actions = document.querySelectorAll<HTMLElement>('.xdb--PluginListActions');
    for (const container of actions) {
      const row = container.closest<HTMLElement>('.xdb--SettingRow');
      const info = row ? this.matchRow(row, tracked) : undefined;
      const button = container.querySelector<HTMLButtonElement>(`[${BUTTON_ATTR}]`);
      const chip = container.querySelector<HTMLElement>(`[${CHIP_ATTR}]`);
      if (!info) {
        button?.remove();
        chip?.remove();
        continue;
      }
      const id = idOf(info);
      const entry = this.deps.store.get(id);
      if (!button) container.prepend(this.createButton(id));
      this.render(container, info, entry);
    }
  }

  private render(container: HTMLElement, info: PluginInfo, entry: Entry | undefined): void {
    const button = container.querySelector<HTMLButtonElement>(`[${BUTTON_ATTR}]`);
    if (!button) return;
    const state = entry?.state ?? 'idle';
    const spec = SPECS[state];
    const label = `${labelFor(displayNameOf(info), info.manifest.version ?? '0.0.0', entry)} · ${BRAND}`;
    button.innerHTML = spec.icon;
    button.disabled = spec.busy;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('data-color', spec.color);
    button.setAttribute('data-state', state);
    button.classList.toggle(SPIN_CLASS, spec.busy);

    let chip = container.querySelector<HTMLElement>(`[${CHIP_ATTR}]`);
    const version = entry?.state === 'available' || entry?.state === 'updating' ? entry.latest : undefined;
    if (!version) {
      chip?.remove();
      return;
    }
    if (!chip) {
      chip = container.ownerDocument.createElement('span');
      chip.className = 'xdb--Chip xdb--PUChip';
      chip.setAttribute(CHIP_ATTR, idOf(info));
      chip.setAttribute('data-variant', 'plain');
      chip.setAttribute('data-color', 'accent');
      container.prepend(chip);
    }
    chip.textContent = `v${version}`;
  }

  private createButton(id: string): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'xdb--Button xdb--IconButton xdb--PUButton';
    button.setAttribute(BUTTON_ATTR, id);
    button.setAttribute('data-shape', 'default');
    button.setAttribute('data-size', 'xs');
    button.setAttribute('data-slot', 'icon-button');
    button.setAttribute('data-variant', 'ghost');
    // 列表里只有图标，署名放进提示，与其他按钮区分开
    button.title = `${BRAND}（非官方）`;
    button.addEventListener('click', (event) => {
      // 列表行自身可能绑定点击（展开设置），阻止冒泡，且每次按 id 重新解析以免闭包持有过期清单
      event.preventDefault();
      event.stopPropagation();
      this.deps.onClick(id);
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
        if (node.hasAttribute(BUTTON_ATTR) || node.hasAttribute(CHIP_ATTR)) continue;
        if (node.matches('.xdb--PluginListActions') || node.querySelector('.xdb--PluginListActions')) return true;
      }
      return false;
    });
  }
}
