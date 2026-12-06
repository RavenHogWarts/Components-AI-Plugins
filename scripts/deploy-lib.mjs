import fs from 'node:fs';
import path from 'node:path';
import { findEnvFile, parseEnv } from './env.mjs';

/**
 * 收集一个插件工程待发布的文件集合（部署与发版 zip 共用，保证两者内容一致）。
 * 约定（与部署产物一一对应）：
 *   - plugin.json（必需）
 *   - dist/xdb-ai/main.js（必需，构建产物）
 *   - xdb-ai/styles.css（可选：优先插件根 styles.css，其次构建产物内的）
 *   - assets/**（可选：整目录递归）
 *   - LICENSE（可选：仓库根 MIT 许可证，分发时附带）
 *   - xdb-ai/THIRD-PARTY-LICENSES.txt（可选：构建时生成，main.js 内打包依赖的许可全文）
 *
 * 返回 { manifest, id, files: [{ rel, abs }] }，rel 统一用 "/" 分隔。
 */

/**
 * 插件的稳定身份（新清单的 id；迁移前的旧清单只有 name = id）。
 * 目录名、部署目录、发布包根目录、tag 与资产名都以它为准，显示名（name）不可用于此。
 */
export function pluginIdOf(manifest) {
  const id = typeof manifest.id === 'string' && manifest.id ? manifest.id : manifest.name;
  if (typeof id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(id)) {
    throw new Error(`plugin.json 缺少合法的 id（小写 kebab-case）：${JSON.stringify(id)}`);
  }
  return id;
}

export function collectPluginFiles(pluginDir) {
  const manifestPath = path.join(pluginDir, 'plugin.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`未找到 plugin.json: ${manifestPath}`);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const id = pluginIdOf(manifest);
  if (id !== path.basename(path.resolve(pluginDir))) {
    throw new Error(`plugin.json 的 id「${id}」与目录名「${path.basename(pluginDir)}」不一致`);
  }

  const files = [];
  const add = (rel, abs) => {
    if (fs.existsSync(abs)) files.push({ rel, abs });
  };

  // 清单
  add('plugin.json', manifestPath);

  // 构建产物（必须存在）
  const entry = path.join(pluginDir, 'dist', 'xdb-ai', 'main.js');
  if (!fs.existsSync(entry)) {
    throw new Error(`构建产物缺失: ${entry}，请先执行 pnpm build`);
  }
  add('xdb-ai/main.js', entry);

  // 样式：优先插件根目录静态 styles.css，其次构建产物内的
  const stylesRoot = path.join(pluginDir, 'styles.css');
  const stylesDist = path.join(pluginDir, 'dist', 'xdb-ai', 'styles.css');
  if (fs.existsSync(stylesRoot)) add('xdb-ai/styles.css', stylesRoot);
  else add('xdb-ai/styles.css', stylesDist);

  // assets：整目录递归
  const assetsDir = path.join(pluginDir, 'assets');
  if (fs.existsSync(assetsDir)) {
    const walk = (dir, prefix) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const abs = path.join(dir, entry.name);
        const rel = `${prefix}/${entry.name}`;
        if (entry.isDirectory()) walk(abs, rel);
        else files.push({ rel, abs });
      }
    };
    walk(assetsDir, 'assets');
  }

  // 许可文件：MIT/ISC 要求随分发附带版权与许可声明，zip 与部署产物都带
  add('LICENSE', path.join(pluginDir, '..', '..', 'LICENSE'));
  add('xdb-ai/THIRD-PARTY-LICENSES.txt', path.join(pluginDir, 'dist', 'xdb-ai', 'THIRD-PARTY-LICENSES.txt'));

  return { manifest, id, files };
}

/**
 * 将一个插件工程的构建产物部署到目标库：
 *   <VAULT_ROOT>/.agents/plugins/<id>/
 *     ├── plugin.json
 *     └── xdb-ai/main.js（可选 styles.css / assets）
 */
export async function deployPlugin(pluginDir, { silent = false } = {}) {
  const { id, files } = collectPluginFiles(pluginDir);

  const env = parseEnv(findEnvFile(pluginDir));
  const vaultRoot = process.env.VAULT_ROOT || env.VAULT_ROOT;
  if (!vaultRoot || !fs.existsSync(vaultRoot)) {
    throw new Error('未配置有效的 VAULT_ROOT，请在工作区 .env 中设置库根目录');
  }

  const target = path.join(vaultRoot, '.agents', 'plugins', id);
  for (const { rel, abs } of files) {
    const to = path.join(target, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(abs, to);
  }

  if (!silent) {
    console.log(`[deploy] ${id} -> ${path.relative(vaultRoot, target)} 完成`);
  }
  return target;
}
