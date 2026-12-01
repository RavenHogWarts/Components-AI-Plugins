# 安全策略 / Security Policy

## 支持范围

安全修复只针对各插件的**最新发布版本**（见 [Releases](https://github.com/RavenHogWarts/Components-AI-Plugins/releases)）。插件会通过「RavenHogWarts 插件更新器」或在设置里重载升级，请保持更新。

## 涉及敏感面的插件

以下插件处理的资产或权限较特殊，欢迎重点 scrutinize：

| 插件                           | 敏感面                                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------------------- |
| `ai-usage`                     | 读取模型连接的 `baseUrl/apiKey`，向第三方供应商（z.ai / DeepSeek / GitHub）发起请求       |
| `ravenhogwarts-plugin-updater` | 从 `updateUrl` 指定的 GitHub Releases 或版本清单下载 zip，**覆盖写入**本地插件目录并重载（等于执行代码） |
| `workspace-management`         | 删除工作区及其会话文件                                                                    |

## 报告漏洞

请**不要**在公开 Issue 中披露漏洞。使用 GitHub 私密漏洞报告：仓库 **Security → Report a vulnerability**（<https://github.com/RavenHogWarts/Components-AI-Plugins/security/advisories/new>）。

报告时请尽量包含：受影响的插件与版本、复现步骤、影响评估、建议修复方式。我们会在 72 小时内确认收到，并在修复发布后致谢（可匿名）。

## 用户侧建议

- `updateUrl` 只指向你信任的仓库；更新器会写入并执行插件代码。
- 插件 `data.json` 与模型连接凭据由应用保管，请勿把含密钥的配置贴到 Issue 中。
