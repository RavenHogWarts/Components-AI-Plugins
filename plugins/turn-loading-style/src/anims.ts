import type { FileApi } from '@obsidian-components/ai-api';

/** 动画素材通道：.json→Lottie 注入、.svg→运行时 data URI、.gif/.webp→base64 背景 */
export type AnimKind = 'lottie' | 'svg' | 'img';

export interface AnimEntry {
  /** 预设 ID：anim:<slug> */
  readonly id: string;
  /** 展示名（文件名清洗后） */
  readonly label: string;
  readonly kind: AnimKind;
  /** 素材文件路径 */
  readonly file: string;
}

export interface AnimRuntime {
  entries: readonly AnimEntry[];
  /** lottie 原始 JSON 文本（按需解析） */
  readonly lottieText: ReadonlyMap<string, string>;
  dispose(): void;
}

const STYLE_ID = 'ai-turn-anims';

/**
 * FileApi 直接接受的绝对地址：Vault 绝对路径（`vault:/…`）、Windows 盘符路径、POSIX 根路径。
 * 这些地址不能再拼接库根——否则会得到 `<库根>\vault:\...` 这类不存在的路径。
 */
function isAbsolute(path: string): boolean {
  return path.startsWith('vault:/') || /^[A-Za-z]:[\\/]/.test(path) || path.startsWith('/');
}

/**
 * 列出素材目录。FileApi 未绑定工作区时拒绝相对路径，因此包相对地址依次尝试
 * 原样（已绑定工作区的安装）与 `vault:/` 前缀（Obsidian 库根布局）两种写法。
 */
async function listAnimsDir(files: FileApi, dir: string): Promise<readonly { readonly path: string }[]> {
  const candidates = isAbsolute(dir) ? [dir] : [dir, `vault:/${dir.replace(/^\/+/, '')}`];
  for (const candidate of candidates) {
    try {
      return await files.list(candidate);
    } catch {
      // 尝试下一种地址写法
    }
  }
  return [];
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/\.svg$|\.json$|\.gif$|\.webp$/, '')
    .replace(/\s+/g, '-')
    .replace(/[^\w-]/g, '');
}

function prettyLabel(name: string): string {
  return name
    .replace(/\.svg$|\.json$|\.gif$|\.webp$/, '')
    .replace(/^wired-outline-\d+-/, '')
    .replace(/-hover-pinch$|-crawl$/, '');
}

/** data URI 安全转义：`%` 必须最先编码，否则后续 `%3C/%3E/%23` 会被二次转义。 */
function encodeSvg(source: string): string {
  return source
    .replace(/\r?\n\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/"/g, "'")
    .replace(/%/g, '%25')
    .replace(/</g, '%3C')
    .replace(/>/g, '%3E')
    .replace(/#/g, '%23');
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function kindOf(file: string): AnimKind | undefined {
  if (file.endsWith('.json')) return 'lottie';
  if (file.endsWith('.svg')) return 'svg';
  if (file.endsWith('.gif') || file.endsWith('.webp')) return 'img';
  return undefined;
}

/**
 * 扫描部署包 assets/anims/ 并注入运行时样式（选择器与生成器 CSS 同构）。
 * json 不入样式，仅登记供 Lottie 引擎按需加载。
 *
 * @param packageDir 插件包目录；绝对地址直接使用，相对地址按 FileApi 的绑定规则解析
 */
export async function loadAnims(files: FileApi, packageDir: string): Promise<AnimRuntime> {
  const entries: AnimEntry[] = [];
  const lottieText = new Map<string, string>();
  const rules: string[] = [];
  const hideSelectors: string[] = [];

  const dir = `${packageDir.replace(/[\\/]+$/, '')}/assets/anims`;
  const list = await listAnimsDir(files, dir);

  const seen = new Set<string>();
  for (const item of list) {
    // FileApi.list 返回的 path 已是绝对地址（Obsidian 下为 vault:/…），直接回传给读取操作
    const file = isAbsolute(item.path) ? item.path : `${dir}/${item.path}`;
    const kind = kindOf(file);
    if (!kind) continue;
    const fileName = file.split(/[\\/]/).pop() ?? file;
    const label = prettyLabel(fileName);
    let slug = slugify(label);
    if (slug.length === 0) slug = slugify(fileName);
    // 同名去重：后续文件追加 -2/-3 序号
    let id = `anim:${slug}`;
    for (let n = 2; seen.has(id); n += 1) id = `anim:${slug}-${n}`;
    seen.add(id);
    entries.push({ id, label: label || slug, kind, file });
    hideSelectors.push(`body[data-ai-turn-loading="${id}"] .xdb--TurnLoading .xdb--WaveBars`);
    if (kind === 'svg') {
      const source = await files.readText(file);
      const encoded = encodeSvg(source);
      // 外部 SVG 普遍带留白（填充率 ~55-70%），乘 1.4 补偿；基准值由设置经 CSS 变量提供
      rules.push(`body[data-ai-turn-loading="${id}"] .xdb--TurnLoading::before {
  content: '';
  flex: none;
  width: calc(var(--ai-turn-anim-size, 1.3em) * 1.4);
  height: calc(var(--ai-turn-anim-size, 1.3em) * 1.4);
  margin-right: 6px;
  background: url("data:image/svg+xml,${encoded}") center / contain no-repeat;
}`);
    } else if (kind === 'img') {
      const mime = file.endsWith('.gif') ? 'image/gif' : 'image/webp';
      const base64 = toBase64(await files.read(file));
      rules.push(`body[data-ai-turn-loading="${id}"] .xdb--TurnLoading::before {
  content: '';
  flex: none;
  width: calc(var(--ai-turn-anim-size, 1.3em) * 1.4);
  height: calc(var(--ai-turn-anim-size, 1.3em) * 1.4);
  margin-right: 6px;
  background: url("data:${mime};base64,${base64}") center / contain no-repeat;
}`);
    } else {
      lottieText.set(id, await files.readText(file));
      // wired 系 Lottie 内容铺满画布，与旧版贴边宠物同构：基准尺寸即可
      rules.push(`body[data-ai-turn-loading="${id}"] .xdb--TurnLoading .ai-lottie-host {
  flex: none;
  width: var(--ai-turn-anim-size, 1.3em);
  height: var(--ai-turn-anim-size, 1.3em);
  margin-right: 6px;
}`);
    }
  }

  let styleEl = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = STYLE_ID;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent =
    hideSelectors.length > 0 ? `${hideSelectors.join(',\n')} { display: none; }\n\n${rules.join('\n\n')}` : '';

  return {
    entries,
    lottieText,
    dispose: (): void => {
      styleEl?.remove();
    },
  };
}
