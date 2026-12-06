import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 用法:
//   node scripts/snapshot-api.mjs            由 docs/api/snapshot.json 重新生成 vendor/ai-api/index.d.ts 与 docs/ 快照文档
//   node scripts/snapshot-api.mjs --crawl    打印在应用 Creator Agent 的 execute_js 里抓取最新契约的脚本
//
// snapshot.json 由 --crawl 打印的脚本在应用内写出：从全部已注册 Service 出发，沿 references 广度优先抓取
// inspect_docs 的全部文档（Service 说明 + 每个类型声明的 TS 源文本）。上游更新导致插件报错时，先重新抓取，
// 再跑本脚本，typecheck 会把所有因契约变更而失效的调用点标出来。

const root = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const snapshotPath = path.join(root, 'docs', 'api', 'snapshot.json');

if (process.argv.includes('--crawl')) {
  process.stdout.write(fs.readFileSync(path.join(root, 'scripts', 'snapshot-api.crawl.js'), 'utf8'));
  process.exit(0);
}

const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
const generatedAt = snapshot.generatedAt.slice(0, 10);

// ===== 分区 =====
const typeDocs = snapshot.docs.filter((doc) => doc.id.includes('#'));
const proseDocs = snapshot.docs.filter((doc) => !doc.id.includes('#'));

// 类型声明的归属包。顺序即生成顺序；未列出的包追加在 ai-api 之前
const PACKAGE_ORDER = [
  ['@atra/skill', '@atra/skill'],
  ['@atra/mcp', '@atra/mcp'],
  ['@atra/extension-todo', '@atra/extension-todo'],
  ['@atra/api', '@atra/api'],
  ['@obsidian-components/summer', '@obsidian-components/summer（Summer 容器）'],
  ['@obsidian-components/ai-ui', '@obsidian-components/ai-ui（对话视图 UI）'],
  ['@obsidian-components/ai-internal-plugins', '@obsidian-components/ai-internal-plugins（内置功能插件）'],
  ['@obsidian-components/xdb-api', '@obsidian-components/xdb-api（.xdb 数据库）'],
  ['@obsidian-components/ai-api', '@obsidian-components/ai-api（插件直接引用的契约）'],
];
const packageLabel = new Map(PACKAGE_ORDER);
const packageOf = (id) => id.slice(0, id.indexOf('#'));
const packages = PACKAGE_ORDER.map(([name]) => name);
for (const doc of typeDocs) {
  const pkg = packageOf(doc.id);
  if (!packages.includes(pkg)) packages.splice(packages.length - 1, 0, pkg);
}

// 扁平模块内的重命名：上游用别名引用其他包的同名类型（如 ai-api 的 Skill extends AtraSkill）
const RENAME = new Map([
  ['@atra/skill#Skill', 'AtraSkill'],
  ['@atra/skill#SkillManager', 'AtraSkillManager'],
  ['@atra/skill#SkillSource', 'AtraSkillSource'],
  // 与 ai-api 的 FileApi 变更事件 FileRemovedEvent（type: 'remove'）同名；这里是文件工具发布的 'file.removed' 事件
  ['@obsidian-components/ai-internal-plugins#FileRemovedEvent', 'FileToolRemovedEvent'],
]);
// 过时的别名：引用了已不存在的泛型，真实定义在 ai-ui
const SKIP = new Set([
  '@obsidian-components/ai-internal-plugins#NodeViewDefinition',
  '@obsidian-components/ai-internal-plugins#NodeViewProps',
  '@obsidian-components/ai-internal-plugins#NodeActionDefinition',
  // ai-ui 同名类型的别名（= GenericCollapsibleNodeViewDefinition<Context>），与上面三条同类
  '@obsidian-components/ai-internal-plugins#CollapsibleNodeViewDefinition',
]);
// 对声明文本的定点修正
const PATCH = new Map([
  ['@obsidian-components/ai-internal-plugins#FileEvent', (text) => text.replace(/\bFileRemovedEvent\b/g, 'FileToolRemovedEvent')],
  ['@atra/api#ModelStreamChunk', (text) => text.replace("import('./modelResponse').FinishReason", 'FinishReason')],
  // .d.ts 里不允许构造函数参数属性：改写为「无修饰的构造签名 + protected readonly 成员」（与上游等价）
  [
    '@obsidian-components/ai-api#Plugin',
    (text) => text.replace(
      /constructor\(protected readonly dependencies: Dependencies<Inject>, protected readonly api: PluginContext\);/,
      'constructor(dependencies: Dependencies<Inject>, api: PluginContext);\n    protected readonly dependencies: Dependencies<Inject>;\n    protected readonly api: PluginContext;',
    ),
  ],
]);

// 上游源码里 import 自第三方包、且插件拿不到的类型：给出结构等价的桩，保证声明文件可独立编译
const EXTERNAL_STUBS = `// ===== 第三方类型桩（上游从 @modelcontextprotocol/sdk 与 @codemirror 引用）=====
// 需要精确类型时自行安装对应包并 import；此处只保证 vendor 声明可独立编译
export interface CallToolResult {
  readonly _meta?: Readonly<Record<string, unknown>>;
}
export type ContentBlock = { readonly type: string; readonly [key: string]: unknown };
// CodeMirror 类型由插件加载器在运行时提供
export type EditorView = any;
// 同上；register(extension: Extension) 接受任意 CM6 扩展
export type Extension = any;
// Obsidian App（来自 'obsidian' 包，插件工程一般不安装）：官方插件还会用到 secretStorage 等非索引成员，统一按 unknown 读取
export interface App {
  readonly [key: string]: unknown;
}
`;

const declaredName = (doc) => {
  const match = doc.content.match(/^export\s+(?:(?:declare|abstract)\s+)*(?:class|interface|type|const|function|enum)\s+([A-Za-z_$][\w$]*)/m);
  if (!match) throw new Error(`无法识别声明名称: ${doc.id}`);
  return match[1];
};
const firstSentence = (text) => (text || '').split(/\r?\n/)[0].trim().replace(/[。.]\s*$/, '');
const bySort = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// ===== vendor/ai-api/index.d.ts =====
function renderDts() {
  const sections = [];
  const seen = new Map();
  for (const pkg of packages) {
    const docs = typeDocs.filter((doc) => packageOf(doc.id) === pkg);
    if (docs.length === 0) continue;
    const body = [];
    for (const doc of docs) {
      if (SKIP.has(doc.id)) continue;
      let name = declaredName(doc);
      let text = doc.content.trim();
      const patch = PATCH.get(doc.id);
      if (patch) text = patch(text);
      // 文档锚点类型（如 XdbExpressionReference）的声明后面附着整篇 Markdown 说明：声明保留，说明转成块注释
      const lines = text.split('\n');
      const exported = lines.findIndex((line) => /^export\s/.test(line));
      const prose = lines.findIndex((line, index) => index > exported && exported >= 0 && /^#{1,6}\s/.test(line));
      if (prose >= 0) {
        text = `${lines.slice(0, prose).join('\n').trimEnd()}\n\n/* 附带说明（原文为 Markdown）：\n${lines.slice(prose).join('\n').replace(/\*\//g, '* /').trimEnd()}\n*/`;
      }
      if (RENAME.has(doc.id)) {
        name = RENAME.get(doc.id);
        // 只改声明行里的名字（注释里的同名文字不动）
        text = text.replace(new RegExp(`^(export\\s+(?:(?:declare|abstract)\\s+)*(?:class|interface|type|const|function|enum)\\s+)${declaredName(doc)}\\b`, 'm'), `$1${name}`);
      }
      const previous = seen.get(name);
      if (previous) {
        if (previous.text === text) continue;
        throw new Error(`符号 ${name} 在 ${previous.id} 与 ${doc.id} 重复且内容不同，请在 RENAME/SKIP 中处理`);
      }
      seen.set(name, { id: doc.id, text });
      body.push(doc.content !== text ? `// 生成器修正：源自 ${doc.id}\n${text}` : text);
    }
    sections.push(`// ==================== ${packageLabel.get(pkg) ?? pkg} ====================\n${body.join('\n\n')}`);
  }
  return stripTypeDirectives(`/**
 * @obsidian-components/ai-api 本地类型声明（仅类型，无运行时代码）。
 *
 * 由 scripts/snapshot-api.mjs 从 docs/api/snapshot.json（${generatedAt} 抓取）生成，请勿手改；
 * 上游契约变化时重新抓取并生成。各包的声明按原样扁平收纳到一个模块里，便于插件直接
 * import type { X } from '@obsidian-components/ai-api'；运行时该模块由应用插件加载器提供，
 * 构建时必须保持 external。完整说明（含 @example）用 grep 搜索符号名即可。
 */

${EXTERNAL_STUBS}
${sections.join('\n\n')}
`);
}

// 剥离 vendor 声明里的 @typescript-eslint 逐行禁用指令（flat config 未启用这些规则，指令只会报
// "unused eslint-disable directive"）；保留 -- 之后的原因文字作为普通注释，spaced-comment 不受影响
function stripTypeDirectives(text) {
  return text.replace(
    /^[ \t]*\/\/\s*eslint-disable-next-line\s+@typescript-eslint\/(?:no-explicit-any|no-empty-object-type)\b(?:\s*--\s*)?(.*)$/gm,
    (line, reason) => {
      const reasonText = (reason ?? '').trim();
      return reasonText ? `// ${reasonText}` : '';
    },
  );
}

// ===== docs/services-overview.md =====
function renderOverview() {
  const services = [];
  for (const doc of snapshot.docs) {
    const name = doc.serviceName ?? (doc.id.includes('#') ? undefined : doc.id);
    if (name) services.push({ name, description: firstSentence(doc.description), docId: doc.id });
  }
  services.sort((a, b) => bySort(a.name, b.name));
  const groups = [
    ['核心容器与应用能力', (name) => !name.includes('.')],
    ['系统内置功能（system.*）', (name) => name.startsWith('system.')],
    ['官方与外部插件（plugin.*）', (name) => name.startsWith('plugin.')],
  ];
  const rows = (pick) => services.filter((service) => pick(service.name)).map((service) => `| ${service.name} | ${service.description} | \`${service.docId}\` |`);
  const parts = [
    `# 应用服务总览（${services.length} 项 · ${generatedAt} 抓取）`,
    '',
    '> 由 `scripts/snapshot-api.mjs` 从 `docs/api/snapshot.json` 生成，请勿手改。方法签名见 `api/services.md`，',
    '> 类型索引见 `api/symbols.md`，完整声明见 `vendor/ai-api/index.d.ts`；重新抓取步骤见 AGENTS.md §4。',
    '',
  ];
  for (const [title, pick] of groups) {
    parts.push(`## ${title}`, '', '| 服务 | 说明 | 文档 ID |', '| --- | --- | --- |', ...rows(pick), '');
  }
  return parts.join('\n');
}

// ===== docs/api/symbols.md =====
function renderSymbols() {
  const parts = [
    '# 类型契约索引',
    '',
    `> 由 \`scripts/snapshot-api.mjs\` 生成（${generatedAt} 抓取），请勿手改。按文档 ID 在 \`vendor/ai-api/index.d.ts\` 里 grep 符号名即可看到完整声明与注释。`,
    '',
  ];
  for (const pkg of packages) {
    const docs = typeDocs.filter((doc) => packageOf(doc.id) === pkg);
    if (docs.length === 0) continue;
    parts.push(`## ${packageLabel.get(pkg) ?? pkg}（${docs.length}）`, '', '| 符号 | 说明 | 文档 ID |', '| --- | --- | --- |');
    for (const doc of docs) parts.push(`| ${declaredName(doc)} | ${firstSentence(doc.description)} | \`${doc.id}\` |`);
    parts.push('');
  }
  return parts.join('\n');
}

// ===== docs/api/services.md =====
// 把接口声明拆成「成员签名 + 注释摘要」：注释块归属其后的首个成员；成员以分号结尾且括号配平为界
function members(content) {
  const lines = content.split(/\r?\n/);
  const start = lines.findIndex((line) => /^export\s/.test(line) && /\{\s*$/.test(line));
  if (start < 0) return [];
  const out = [];
  let comment = [];
  let code = [];
  let depth = 0;
  let inComment = false;
  const count = (text) => {
    for (const char of text) {
      if (char === '(' || char === '{' || char === '[') depth += 1;
      if (char === ')' || char === '}' || char === ']') depth -= 1;
    }
  };
  const flush = () => {
    if (code.length === 0) return;
    const signature = code.join(' ').replace(/\s+/g, ' ').replace(/;\s*$/, ';').trim();
    out.push({ signature, summary: comment.join(' ').replace(/\s+/g, ' ').trim() });
    comment = [];
    code = [];
  };
  for (const raw of lines.slice(start + 1)) {
    let line = raw.trim();
    if (depth === 0 && /^\}\s*;?$/.test(line)) break;
    while (line.length > 0) {
      if (inComment) {
        const end = line.indexOf('*/');
        if (end < 0) {
          comment.push(line);
          line = '';
        } else {
          comment.push(line.slice(0, end));
          inComment = false;
          line = line.slice(end + 2).trim();
        }
        continue;
      }
      const begin = line.indexOf('/*');
      if (begin < 0) {
        const stop = line.indexOf('//');
        if (stop === 0) break;
        const head = stop < 0 ? line : line.slice(0, stop);
        if (head.trim()) {
          code.push(head.trim());
          count(head);
        }
        break;
      }
      const head = line.slice(0, begin).trim();
      if (head) {
        code.push(head);
        count(head);
      }
      const rest = line.slice(begin + 2);
      const end = rest.indexOf('*/');
      if (end < 0) {
        comment.push(rest.trim());
        inComment = true;
        line = '';
      } else {
        comment.push(rest.slice(0, end).trim());
        line = rest.slice(end + 2).trim();
      }
    }
    if (depth === 0 && code.length > 0 && code[code.length - 1].endsWith(';')) flush();
  }
  flush();
  return out.filter((item) => !item.signature.startsWith('@'));
}

function renderServices() {
  const serviceIfaces = new Map();
  for (const doc of typeDocs) if (doc.serviceName) serviceIfaces.set(doc.serviceName, doc);
  const covered = new Set([...serviceIfaces.values()].map((doc) => doc.id));
  const parts = [
    '# 服务方法速查',
    '',
    `> 由 \`scripts/snapshot-api.mjs\` 生成（${generatedAt} 抓取），请勿手改。每个 Service 的接口成员签名与注释摘要；`,
    '> 完整注释、示例与关联类型见 `vendor/ai-api/index.d.ts`（按文档 ID 或符号名 grep）。',
    '',
  ];
  for (const [name, doc] of [...serviceIfaces.entries()].sort((a, b) => bySort(a[0], b[0]))) {
    parts.push(`## ${name} → ${declaredName(doc)}`, '', `> \`${doc.id}\` · ${firstSentence(doc.description)}`, '', '```ts');
    const list = members(doc.content);
    if (list.length === 0) parts.push('(非接口声明，见 vendor 类型文件)');
    for (const item of list) parts.push(item.summary ? `${item.signature}   // ${item.summary}` : item.signature);
    parts.push('```', '');
  }
  parts.push('---', '', '## 内置插件与系统模块（Service 文档原文）', '', '以下为不带类型声明的 Service 文档：官方插件的设置格式、系统模块的职责说明。', '');
  for (const doc of [...proseDocs].sort((a, b) => bySort(a.id, b.id))) {
    parts.push(`### ${doc.id}`, '', `> ${firstSentence(doc.description)}`, '', doc.content.trim(), '');
  }
  parts.push('---', '', '## 其他契约（按包）', '', '不属于任何 Service 的类型（View/Tool/Hook/Message/Job 等）。', '');
  for (const pkg of packages) {
    const docs = typeDocs.filter((doc) => packageOf(doc.id) === pkg && !covered.has(doc.id));
    if (docs.length === 0) continue;
    parts.push(`### ${packageLabel.get(pkg) ?? pkg}`, '', '| 符号 | 说明 | 文档 ID |', '| --- | --- | --- |');
    for (const doc of docs) parts.push(`| ${declaredName(doc)} | ${firstSentence(doc.description)} | \`${doc.id}\` |`);
    parts.push('');
  }
  return parts.join('\n');
}

const write = (rel, text) => {
  const target = path.join(root, rel);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, text);
  console.log(`[snapshot-api] ${rel}  ${text.length} 字符`);
};

write('vendor/ai-api/index.d.ts', renderDts());
write('docs/services-overview.md', renderOverview());
write('docs/api/symbols.md', renderSymbols());
write('docs/api/services.md', renderServices());
