<!-- 感谢贡献！请先阅读 CONTRIBUTING.md，并尽量填写以下信息。 -->

## 变更说明

<!-- 做了什么、为什么做。关联 Issue：Fixes #123 -->

## 涉及范围

- [ ] 新插件
- [ ] 现有插件（名称：）
- [ ] 共享包 `ai-plugin-kit`
- [ ] 构建 / 脚本 / CI
- [ ] 文档

## 自查清单

- [ ] `pnpm lint` 与相关包的 `pnpm --filter <name> typecheck` 零错误
- [ ] `pnpm --filter <name> deploy` 成功，应用内已实际触发核心功能
- [ ] 禁用插件后自有订阅 / 定时器 / footer 注册已释放；重新启用后功能恢复
- [ ] 设置修改立即生效（UI 与运行行为）
- [ ] 新增依赖或第三方素材已在 THIRD-PARTY-NOTICES.md 登记（如有）
- [ ] 新插件 / 版本变更已运行 `pnpm docs:readme`（如有）
