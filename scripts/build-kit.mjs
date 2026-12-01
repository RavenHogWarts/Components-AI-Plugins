import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, context } from 'esbuild';
import { deployPlugin } from './deploy-lib.mjs';
import { writeThirdPartyLicenses } from './third-party-notices.mjs';

/**
 * 写出第三方许可清单。它是合规附带物而非构建目标：失败只告警不阻塞，
 * 缺失会在 release 产物里体现为 zip 内无 THIRD-PARTY-LICENSES.txt。
 */
function writeLicenses(pluginDir, metafile) {
  try {
    const names = writeThirdPartyLicenses(pluginDir, metafile);
    if (names.length) console.log(`[build] 第三方许可清单: ${names.join(', ')}`);
    else console.warn('[build] metafile 未解析到任何第三方包，已跳过 THIRD-PARTY-LICENSES.txt');
  } catch (error) {
    console.warn(`[build] 第三方许可清单生成失败: ${error.message}`);
  }
}

/**
 * 插件统一构建入口。插件目录下的 build.mjs 只需：
 *   import { runPluginBuild } from '../../scripts/build-kit.mjs';
 *   await runPluginBuild(import.meta.url);
 *
 * 约定：入口 src/main.ts → 产物 dist/xdb-ai/main.js（CJS，ai-api external）。
 * 需要差异化时传入 overrides 覆盖任意 esbuild 选项。
 */
export async function runPluginBuild(metaUrl, overrides = {}) {
  const pluginDir = path.dirname(fileURLToPath(metaUrl));
  const watch = process.argv.includes('--watch');
  const dev = process.argv.includes('--dev');

  const options = {
    entryPoints: ['src/main.ts'],
    outfile: 'dist/xdb-ai/main.js',
    bundle: true,
    format: 'cjs',
    platform: 'node',
    target: 'node18',
    jsx: 'automatic',
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
    // 运行时由插件加载器提供，必须保持 external
    external: ['@obsidian-components/ai-api'],
    // 优先 ESM 入口，保证 lucide-react 等库可被树摇（默认 main 先命中 CJS 全量包）
    mainFields: ['module', 'main'],
    sourcemap: dev ? 'inline' : false,
    legalComments: dev ? 'eof' : 'none',
    // 生产构建剥离了许可注释，需用 metafile 反查实际打包的包以生成 THIRD-PARTY-LICENSES.txt
    metafile: true,
    logLevel: 'info',
    absWorkingDir: pluginDir,
    ...overrides,
  };

  if (!watch) {
    const result = await build(options);
    writeLicenses(pluginDir, result.metafile);
    return;
  }

  const ctx = await context({
    ...options,
    plugins: [
      {
        name: 'deploy-on-rebuild',
        setup(builder) {
          builder.onEnd(async (result) => {
            if (result.errors.length === 0) {
              writeLicenses(pluginDir, result.metafile);
              try {
                await deployPlugin(pluginDir);
              } catch (error) {
                console.error(`[watch] 部署失败: ${error.message}`);
              }
            }
          });
        },
      },
    ],
  });
  await ctx.watch();
  console.log('[watch] 已启动：源码变更将自动构建并部署到目标库');
}