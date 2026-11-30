type ToastKind = 'info' | 'success' | 'error';

export interface ConfirmOptions {
  readonly title: string;
  readonly body?: string;
  readonly confirmLabel?: string;
  /** 弹窗底部的来源署名 */
  readonly footer?: string;
}

/** 轻量反馈界面：全部 Portal 到 body 并 fixed 定位，避免被设置面板裁切；destroy 时一并移除。 */
export interface Ui {
  toast(message: string, kind?: ToastKind): void;
  /** 确认对话框：确认返回 true，取消/Esc/点击遮罩返回 false；插件卸载时未决的询问按 false 结算。 */
  confirm(options: ConfirmOptions): Promise<boolean>;
  destroy(): void;
}

const TOAST_MS = 3200;

export function createUi(): Ui {
  const doc = document;
  const overlays = new Set<HTMLElement>();
  const cancelers = new Set<() => void>();

  const create = (className: string): HTMLElement => {
    const element = doc.createElement('div');
    element.className = className;
    overlays.add(element);
    return element;
  };
  const dispose = (element: HTMLElement): void => {
    element.remove();
    overlays.delete(element);
  };
  const makeButton = (label: string, variant: 'ghost' | 'solid'): HTMLButtonElement => {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'xdb--Button';
    button.setAttribute('data-variant', variant);
    button.setAttribute('data-size', 'sm');
    button.textContent = label;
    return button;
  };

  return {
    toast(message, kind = 'info') {
      const element = create('xdb--PUToast');
      element.dataset.kind = kind;
      element.setAttribute('role', 'status');
      element.textContent = message;
      doc.body.appendChild(element);
      setTimeout(() => dispose(element), TOAST_MS);
    },

    confirm(options) {
      return new Promise((resolve) => {
        const backdrop = create('xdb--PUModalBackdrop');
        const modal = doc.createElement('div');
        modal.className = 'xdb--PUModal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        const title = doc.createElement('div');
        title.className = 'xdb--PUModalTitle';
        title.textContent = options.title;
        modal.appendChild(title);
        if (options.body) {
          const body = doc.createElement('div');
          body.className = 'xdb--PUModalBody';
          body.textContent = options.body;
          modal.appendChild(body);
        }
        const actions = doc.createElement('div');
        actions.className = 'xdb--PUModalActions';
        const cancel = makeButton('取消', 'ghost');
        const confirm = makeButton(options.confirmLabel ?? '确定', 'solid');
        actions.append(cancel, confirm);
        modal.appendChild(actions);
        if (options.footer) {
          const footer = doc.createElement('div');
          footer.className = 'xdb--PUModalFooter';
          footer.textContent = options.footer;
          modal.appendChild(footer);
        }
        backdrop.appendChild(modal);

        let settled = false;
        const close = (result: boolean): void => {
          if (settled) return;
          settled = true;
          cancelers.delete(onCancel);
          doc.removeEventListener('keydown', onKey);
          dispose(backdrop);
          resolve(result);
        };
        const onCancel = (): void => close(false);
        const onKey = (event: KeyboardEvent): void => {
          if (event.key === 'Escape') close(false);
        };
        cancelers.add(onCancel);
        cancel.addEventListener('click', onCancel);
        confirm.addEventListener('click', () => close(true));
        backdrop.addEventListener('click', (event) => {
          if (event.target === backdrop) close(false);
        });
        doc.addEventListener('keydown', onKey);
        doc.body.appendChild(backdrop);
        confirm.focus();
      });
    },

    destroy() {
      for (const cancel of [...cancelers]) cancel();
      for (const element of [...overlays]) dispose(element);
    },
  };
}
