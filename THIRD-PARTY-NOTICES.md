# 第三方声明 / Third-Party Notices

本仓库以 [MIT 许可证](LICENSE) 开源。以下内容**不属于** MIT 授权范围，或附带自身许可证，按各自条款使用。

## 1. 不属于 MIT 授权范围的内容

| 路径                                                     | 来源                                      | 说明                                                                                                      |
| -------------------------------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `vendor/ai-api/`                                         | Obsidian Components（`@obsidian-components/ai-api`） | 应用插件 API 的类型声明快照，版权归上游作者。仅为开发兼容性引用，运行时由应用加载器提供同名模块，不随插件分发 |
| `docs/`                                                  | Obsidian Components 应用文档的离线快照    | 版权归上游作者，仅作开发参考                                                                               |
| `plugins/turn-loading-style/assets/anims/*.json`        | LottieFiles「Wired Outline」动画系列      | 按 [Lottie Simple License](https://lottiefiles.com/page/license) 使用：允许随项目再分发（含商用），再分发时须保持相同条款 |

`plugins/turn-loading-style/assets/anims/Loader cat.svg` 来源待作者确认；在确认前视为第三方素材，不纳入 MIT 授权范围。

## 2. 分发包内打包的运行时依赖

各插件 `main.js` 以打包方式包含以下依赖（构建时 `@obsidian-components/ai-api` 保持 external，不打包）。完整的许可证全文由 `scripts/third-party-notices.mjs` 在构建时根据 esbuild metafile 自动生成，写入 `dist/xdb-ai/THIRD-PARTY-LICENSES.txt`，随部署产物与发版 zip 一并分发：

| 依赖                                                        | 许可证 | 使用插件                                           |
| ----------------------------------------------------------- | ------ | -------------------------------------------------- |
| [`react`](https://github.com/facebook/react)                | MIT    | 全部带设置界面的插件                               |
| [`react-dom`](https://github.com/facebook/react)            | MIT    | 全部带设置界面的插件                               |
| [`scheduler`](https://github.com/facebook/react)            | MIT    | react-dom 的依赖                                   |
| [`lucide-react`](https://github.com/lucide-icons/lucide)   | ISC    | ai-usage                                           |
| [`fflate`](https://github.com/101arrowz/fflate)             | MIT    | ravenhogwarts-plugin-updater                       |
| [`lottie-web`](https://github.com/airbnb/lottie-web)       | MIT    | turn-loading-style                                 |

构建/开发工具链（esbuild、TypeScript、ESLint、adm-zip 等）仅用于开发，不进入分发包，故不在此列出。

## 3. 商标说明

Obsidian 是 [Obsidian](https://obsidian.md/) 的商标；Obsidian Components（xdb）由 vran-dev 开发。本仓库为社区作品，与上述项目无关联，亦未获其背书。
