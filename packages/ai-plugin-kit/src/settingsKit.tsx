import React, {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { createRoot, type Root } from 'react-dom/client';

/**
 * 官方插件设置 UI 体系（对齐 xdb--Setting* 全局类名与结构）。
 * 样式由应用全局样式表提供；插件无需自带 styles.css。
 */

export type SettingsSize = 'xs' | 'sm' | 'md' | 'lg';

const SettingsSizeContext = createContext<SettingsSize>('md');

export function useSettingsSize(size?: SettingsSize): SettingsSize {
  const inherited = useContext(SettingsSizeContext);
  return size ?? inherited;
}

interface RowContext {
  size: SettingsSize;
  controlId: string;
  labelId: string;
  descriptionId: string;
  errorId: string;
  feedbackId: string;
  describedBy?: string;
  invalid: boolean;
  disabled: boolean;
}

const SettingItemContext = createContext<RowContext | null>(null);

function useSettingItem(): RowContext | null {
  return useContext(SettingItemContext);
}

function mergeDescribedBy(item: RowContext | null, own?: string): string | undefined {
  const values = [item?.describedBy, own].filter((value): value is string => Boolean(value));
  return values.length > 0 ? values.join(' ') : undefined;
}

function useRowContext({
  size,
  controlId,
  error,
  disabled = false,
}: {
  size?: SettingsSize;
  controlId?: string;
  error?: ReactNode;
  disabled?: boolean;
}): RowContext {
  const itemId = useId();
  const resolvedSize = useSettingsSize(size);
  return {
    size: resolvedSize,
    controlId: controlId ?? `${itemId}-control`,
    labelId: `${itemId}-label`,
    descriptionId: `${itemId}-description`,
    errorId: `${itemId}-error`,
    feedbackId: `${itemId}-feedback`,
    describedBy: `${itemId}-description ${itemId}-error ${itemId}-feedback`,
    invalid: error != null && error !== false,
    disabled,
  };
}

/** 设置页分区：标题 + 内容（+可选页脚），对应官方 xdb--SettingsSection 布局 */
export function SettingsSection(props: {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const { header, footer, children, className } = props;
  return (
    <section className={['xdb--SettingsSection', className].filter(Boolean).join(' ')}>
      {header ? <div className="xdb--SettingsSectionHeader">{header}</div> : null}
      <div className="xdb--SettingsSectionBody">{children}</div>
      {footer ? <div className="xdb--SettingsSectionFooter">{footer}</div> : null}
    </section>
  );
}

interface ItemProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: SettingsSize;
  orientation?: 'horizontal' | 'vertical';
  controlId?: string;
  error?: ReactNode;
  disabled?: boolean;
}

const SettingItemLabel = forwardRef<HTMLDivElement, { description?: ReactNode; children: ReactNode; className?: string }>(
  function SettingItemLabel(props, ref) {
    const { description, children, className, ...rest } = props;
    const item = useSettingItem();
    return (
      <div ref={ref} className={['xdb--SettingRowLabel', className].filter(Boolean).join(' ')} {...rest}>
        <span className="xdb--SettingRowTitle" id={item?.labelId}>
          {children}
        </span>
        {description ? (
          <p className="xdb--SettingRowDescription" id={item?.descriptionId}>
            {description}
          </p>
        ) : null}
      </div>
    );
  },
);

const SettingItemControl = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function SettingItemControl(props, ref) {
    const { className, ...rest } = props;
    return <div ref={ref} className={['xdb--SettingRowContent', className].filter(Boolean).join(' ')} {...rest} />;
  },
);

/**
 * 设置行容器（官方 xdb--SettingRow 布局）。
 * 组合用法：SettingItem > Label（标题+描述）+ Control（控件）。
 */
export const SettingItem = Object.assign(
  forwardRef<HTMLDivElement, ItemProps>(function SettingItem(props, ref) {
    const { size, orientation = 'horizontal', controlId, error, disabled = false, className, children, ...rest } = props;
    const value = useRowContext({ size, controlId, error, disabled });
    return (
      <SettingItemContext.Provider value={value}>
        <div
          ref={ref}
          className={['xdb--SettingRow', className].filter(Boolean).join(' ')}
          data-size={value.size}
          data-orientation={orientation}
          {...rest}
        >
          <div className="xdb--SettingRowMain">{children}</div>
          {error != null && error !== false ? (
            <div className="xdb--SettingRowFeedback" data-result="error">
              <p id={value.errorId}>{error}</p>
            </div>
          ) : null}
        </div>
      </SettingItemContext.Provider>
    );
  }),
  { Label: SettingItemLabel, Control: SettingItemControl },
);

interface FieldProps {
  label?: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  disabled?: boolean;
  size?: SettingsSize;
  orientation?: 'horizontal' | 'vertical';
  id?: string;
}

const InputControl = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function InputControl(
    { className, 'aria-describedby': describedBy, 'aria-invalid': ariaInvalid, ...rest },
    ref,
  ) {
    const item = useSettingItem();
    return (
      <input
        ref={ref}
        id={item?.controlId}
        aria-labelledby={rest['aria-label'] ? undefined : item?.labelId}
        className={['xdb--SettingControl', className].filter(Boolean).join(' ')}
        aria-describedby={mergeDescribedBy(item, describedBy)}
        disabled={item?.disabled}
        aria-invalid={ariaInvalid || item?.invalid || undefined}
        {...rest}
      />
    );
  },
);

const SelectControl = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  function SelectControl(
    { className, children, 'aria-describedby': describedBy, 'aria-invalid': ariaInvalid, ...rest },
    ref,
  ) {
    const item = useSettingItem();
    return (
      <select
        ref={ref}
        id={item?.controlId}
        aria-labelledby={rest['aria-label'] ? undefined : item?.labelId}
        className={['dropdown', 'xdb--SettingControl', className].filter(Boolean).join(' ')}
        aria-describedby={mergeDescribedBy(item, describedBy)}
        disabled={item?.disabled}
        aria-invalid={ariaInvalid || item?.invalid || undefined}
        {...rest}
      >
        {children}
      </select>
    );
  },
);

const TextareaControl = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function TextareaControl(
    { className, 'aria-describedby': describedBy, 'aria-invalid': ariaInvalid, ...rest },
    ref,
  ) {
    const item = useSettingItem();
    return (
      <textarea
        ref={ref}
        id={item?.controlId}
        aria-labelledby={rest['aria-label'] ? undefined : item?.labelId}
        className={['xdb--SettingControl', 'xdb--SettingTextarea', className].filter(Boolean).join(' ')}
        aria-describedby={mergeDescribedBy(item, describedBy)}
        disabled={item?.disabled}
        aria-invalid={ariaInvalid || item?.invalid || undefined}
        {...rest}
      />
    );
  },
);

/**
 * 受控输入在未提供 onChange 时的可编辑草稿：
 * 允许键入/选中/删除，失焦由调用方 onBlur 提交；外部 value 变化时同步草稿。
 * 采用「渲染期调整状态」模式，避免受控 value 与草稿不同步的闪烁。
 */
function useDraftInput<T>(value: T | undefined): [T | undefined, (next: T) => void] {
  const [draft, setDraft] = useState<T | undefined>(value);
  const [previous, setPrevious] = useState<T | undefined>(value);
  if (previous !== value) {
    setPrevious(value);
    setDraft(value);
  }
  return [draft, setDraft];
}

/** 单行文本/数字输入行；type="number" 时配合 min/max 使用，值在 onBlur 时提交。
 *  原生 size 与 FieldProps.size 冲突（交集为 never），故剔除原生 size 以支持尺寸档位。 */
export const SettingText = forwardRef<
  HTMLInputElement,
  FieldProps & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'>
>(function SettingText(props, ref) {
    const { label, description, error, disabled, size, orientation, id, value, onChange, ...rest } = props;
    // 受控但未提供 onChange 时内置草稿：React 对「有 value 无 onChange」的输入视为只读，无法编辑
    const editable = value !== undefined && onChange === undefined;
    const [draft, setDraft] = useDraftInput(value);
    return (
      <SettingItem size={size} orientation={orientation} error={error} disabled={disabled} controlId={id}>
        <SettingItem.Label description={description}>{label}</SettingItem.Label>
        <SettingItem.Control style={{ minInlineSize: 0 }}>
          <InputControl
            ref={ref}
            value={editable ? draft : value}
            onChange={editable ? (event) => setDraft(event.currentTarget.value) : onChange}
            {...rest}
          />
        </SettingItem.Control>
      </SettingItem>
    );
  },
);

/** 下拉选择行（select 自动带官方 dropdown 类）；children 为 option 列表 */
export const SettingSelect = forwardRef<HTMLSelectElement, FieldProps & React.SelectHTMLAttributes<HTMLSelectElement>>(
  function SettingSelect(props, ref) {
    const { label, description, error, disabled, size, orientation, id, children, ...rest } = props;
    return (
      <SettingItem size={size} orientation={orientation} error={error} disabled={disabled} controlId={id}>
        <SettingItem.Label description={description}>{label}</SettingItem.Label>
        <SettingItem.Control style={{ minInlineSize: 0 }}>
          <SelectControl ref={ref} {...rest}>
            {children}
          </SelectControl>
        </SettingItem.Control>
      </SettingItem>
    );
  },
);

/** 多行文本行；默认纵向排列（orientation="vertical"），rows 控制高度 */
export const SettingTextarea = forwardRef<HTMLTextAreaElement, FieldProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function SettingTextarea(props, ref) {
    const { label, description, error, disabled, size, orientation = 'vertical', id, value, onChange, ...rest } = props;
    const editable = value !== undefined && onChange === undefined;
    const [draft, setDraft] = useDraftInput(value);
    return (
      <SettingItem size={size} orientation={orientation} error={error} disabled={disabled} controlId={id}>
        <SettingItem.Label description={description}>{label}</SettingItem.Label>
        <SettingItem.Control style={{ minInlineSize: 0 }}>
          <TextareaControl
            ref={ref}
            value={editable ? draft : value}
            onChange={editable ? (event) => setDraft(event.currentTarget.value) : onChange}
            {...rest}
          />
        </SettingItem.Control>
      </SettingItem>
    );
  },
);

/**
 * 说明块：以官方设置行样式展示静态说明（标题 + 正文），替代用禁用下拉/文本框占位的做法。
 * 非表单控件（无 controlId 关联），默认纵向排列（标题在上、正文在下）。
 * 正文为字符串且提供 render 时，经 render（如 markdownRenderer.render）渲染为 MD/HTML；
 * 否则按纯文本显示并保留换行（white-space: pre-wrap）。
 */
export const SettingNote = forwardRef<
  HTMLDivElement,
  FieldProps &
    React.HTMLAttributes<HTMLDivElement> & {
      /** 正文渲染器（如 markdownRenderer.render 的绑定）；字符串正文经其渲染为 MD/HTML，信号由组件管理 */
      render?: (content: string, container: HTMLElement, signal: AbortSignal) => Promise<void> | void;
    }
>(function SettingNote(props, ref) {
  const { label, description, error, disabled, size, orientation = 'vertical', id, className, render, ...rest } = props;
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const body = typeof description === 'string' ? description : null;
  useEffect(() => {
    const el = bodyRef.current;
    if (!render || body == null || !el) return;
    const controller = new AbortController();
    void Promise.resolve(render(body, el, controller.signal)).catch(() => {});
    return () => controller.abort();
  }, [render, body]);
  return (
    <SettingItem
      ref={ref}
      size={size}
      orientation={orientation}
      error={error}
      disabled={disabled}
      className={className}
      {...rest}
    >
      <SettingItem.Label>{label}</SettingItem.Label>
      {render && body != null ? (
        <div className="xdb--SettingNoteBody" ref={bodyRef} />
      ) : description != null ? (
        <p className="xdb--SettingRowDescription" style={{ whiteSpace: 'pre-wrap' }}>
          {description}
        </p>
      ) : null}
    </SettingItem>
  );
});

/**
 * 按钮（官方 xdb--Button 皮肤）。variant：solid/outline/ghost；
 * data-color/data-shape/data-slot/data-state 与原生按钮属性一致。
 */
export const Button = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'solid' | 'outline' | 'ghost';
    size?: SettingsSize;
    /** 与应用原生按钮一致的 data 属性 */
    'data-color'?: string;
    'data-shape'?: string;
    'data-slot'?: string;
    'data-state'?: string;
  }
>(function Button(props, ref) {
  const { variant = 'solid', size, className, type = 'button', ...rest } = props;
  return (
    <button
      ref={ref}
      type={type}
      className={['xdb--Button', className].filter(Boolean).join(' ')}
      data-variant={variant}
      data-size={size ?? 'md'}
      {...rest}
    />
  );
});

class ViewErrorBoundary extends React.Component<{ children: ReactNode }, { error?: unknown }> {
  state: { error?: unknown } = {};

  static getDerivedStateFromError(error: unknown): { error: unknown } {
    return { error };
  }

  render(): ReactNode {
    if (this.state.error != null) {
      return <p>设置视图加载失败：{String(this.state.error)}</p>;
    }
    return this.props.children;
  }
}

class ReactViewRenderer<Input extends Record<string, unknown>> {
  private root?: Root;

  constructor(private readonly component: ComponentType<Input>) {}

  mount(container: HTMLElement, props: { size: SettingsSize; input: Input }): void {
    this.root = createRoot(container, { identifierPrefix: `xdb-${crypto.randomUUID()}-` });
    this.update(props);
  }

  update({ size, input }: { size: SettingsSize; input: Input }): void {
    const Component = this.component;
    this.root?.render(
      <ViewErrorBoundary>
        <SettingsSizeContext.Provider value={size}>
          <Component {...input} />
        </SettingsSizeContext.Provider>
      </ViewErrorBoundary>,
    );
  }

  unmount(): void {
    const pending = this.root?.unmount();
    this.root = undefined;
    void pending;
  }
}

/** 创建与官方插件一致的 React 视图类（零参构造），供 setSettingsView 使用 */
export function createReactView<Input extends Record<string, unknown>>(
  component: ComponentType<Input>,
): new () => {
  mount(container: HTMLElement, props: { size: SettingsSize; input: Input }): void;
  unmount(): void;
} {
  const Renderer = class extends ReactViewRenderer<Input> {};
  return class {
    private readonly renderer = new Renderer(component);
    mount(container: HTMLElement, props: { size: SettingsSize; input: Input }): void {
      this.renderer.mount(container, props);
    }
    unmount(): void {
      this.renderer.unmount();
    }
  };
}