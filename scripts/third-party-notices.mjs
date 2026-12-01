import fs from 'node:fs';
import path from 'node:path';

// ===== 第三方许可清单 =====
// 生产构建剥离了许可注释（legalComments: none），而 main.js 打包了 React 等第三方库；
// MIT/ISC 要求随分发附带版权与许可声明，因此在构建时从 metafile 反查实际打包的包，
// 生成 dist/xdb-ai/THIRD-PARTY-LICENSES.txt，由 collectPluginFiles 带入部署产物与发版 zip。

/** 从文件绝对路径定位其所属 npm 包根目录（最近的 node_modules/<pkg>）；非 node_modules 文件返回 undefined。 */
function findPackageRoot(abs) {
  const sep = `${path.sep}node_modules${path.sep}`;
  const index = abs.lastIndexOf(sep);
  if (index === -1) return undefined;
  const rest = abs.slice(index + sep.length).split(path.sep);
  const name = rest[0].startsWith('@') ? `${rest[0]}${path.sep}${rest[1]}` : rest[0];
  return abs.slice(0, index + sep.length) + name;
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return undefined;
  }
}

/** 读取包根目录下的许可证全文（LICENSE / LICENCE / COPYING 及常见扩展名）；找不到返回 undefined。 */
function readLicenseText(dir) {
  const file = fs
    .readdirSync(dir)
    .find((name) => /^(licen[cs]e|copying)(\.|$)/i.test(name) && fs.statSync(path.join(dir, name)).isFile());
  return file ? fs.readFileSync(path.join(dir, file), 'utf8').trim() : undefined;
}

function licenseId(license) {
  if (typeof license === 'string') return license;
  if (license && typeof license.type === 'string') return license.type;
  return '未声明';
}

function homepageOf(pkg) {
  if (typeof pkg.homepage === 'string') return pkg.homepage;
  const url = pkg.repository && (pkg.repository.url || pkg.repository);
  return typeof url === 'string' ? url.replace(/^git\+/, '').replace(/\.git$/, '') : undefined;
}

/**
 * 从 esbuild metafile 的 inputs 解析被打包进产物的第三方 npm 包。
 * 只统计位于 node_modules 下的输入：工作区包（ai-plugin-kit）与本插件源码属本仓库代码，不计入。
 * 返回 [{ name, version, license, homepage, licenseText }]，按包名排序；licenseText 为 undefined 表示包内无许可证文件。
 */
export function collectBundledPackages(pluginDir, metafile) {
  const packages = new Map();
  for (const input of Object.keys(metafile?.inputs || {})) {
    const root = findPackageRoot(path.resolve(pluginDir, input));
    if (!root || packages.has(root)) continue;
    const pkg = readJson(path.join(root, 'package.json'));
    if (!pkg?.name) continue;
    packages.set(root, {
      name: pkg.name,
      version: pkg.version || '',
      license: licenseId(pkg.license),
      homepage: homepageOf(pkg),
      licenseText: readLicenseText(root),
    });
  }
  return [...packages.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** 渲染 THIRD-PARTY-LICENSES.txt 全文；artifact 为产物名（插件名），仅用于说明文字。 */
export function renderThirdPartyLicenses(artifact, packages) {
  const line = '-'.repeat(78);
  const sections = packages.map((pkg) => {
    const title = [`${pkg.name} ${pkg.version}`.trim(), `License: ${pkg.license}`, pkg.homepage]
      .filter(Boolean)
      .join('  |  ');
    const body = pkg.licenseText || `（包内未找到许可证全文；package.json 声明的许可证标识：${pkg.license}）`;
    return `${line}\n${title}\n${line}\n${body}`;
  });
  return [
    'THIRD-PARTY LICENSES',
    '',
    '本文件由 scripts/third-party-notices.mjs 在构建时自动生成，请勿手工修改。',
    `${artifact} 的构建产物打包了以下第三方组件，其版权归各自作者所有，按各自许可证使用：`,
    '',
    packages.map((pkg) => `  - ${pkg.name} ${pkg.version} (${pkg.license})`).join('\n'),
    '',
    ...sections.flatMap((section) => [section, '']),
  ].join('\n');
}

/**
 * 构建后调用：解析 metafile 并写入 dist/xdb-ai/THIRD-PARTY-LICENSES.txt。
 * 返回涉及的包名列表（无第三方包时不写文件）。
 */
export function writeThirdPartyLicenses(pluginDir, metafile) {
  const packages = collectBundledPackages(pluginDir, metafile);
  if (packages.length === 0) return [];
  const name = readJson(path.join(pluginDir, 'plugin.json'))?.name || path.basename(pluginDir);
  const out = path.join(pluginDir, 'dist', 'xdb-ai', 'THIRD-PARTY-LICENSES.txt');
  fs.writeFileSync(out, renderThirdPartyLicenses(name, packages), 'utf8');
  return packages.map((pkg) => pkg.name);
}
