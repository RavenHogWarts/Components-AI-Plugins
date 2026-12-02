# [Bug] `files.trash` 抛 "Failed to create FileOperation instance"，导致 `sessionManager.delete()` 与官方「删除会话」全部失败

> 环境：Obsidian 桌面版（Win32）、Windows 11、Components `3.1.261126`（2026-12 十二月首版）
> 状态：草稿，待通过 Components 反馈渠道提交（插件闭源，无公开 issue 入口）

## 现象

- 会话列表行「更多 → 删除会话」：没有确认弹窗，行内出现红色错误 `Failed to create FileOperation instance`（`.xdb--SessionListError`），会话原样保留。
- `sessionManager.delete(id)` 抛同一错误；`getById` 仍返回记录，会话文件夹（`session.json` / `events.jsonl`）未动。
- 官方「删除工作区」勾选「同时删除会话」推测走同一路径（未单独验证）；「归档会话」路径不受影响。

## 定位

1. `files.trash(path)` 本身即失败，且与路径无关：对 Vault 内普通文件（`vault:/.agents/plugins/…/x.txt`）与系统绝对路径都抛同一错误。不是会话目录或权限问题，而是 trash 的实现（FileOperation 实例化）在此环境不可用。
2. `sessionManager.delete` 依赖 `files.trash`（删除会话 = 移入系统废纸篓），trash 抛错后整条删除流程中止，记录与文件夹均未清理。
3. 错误对象没有 `code`、堆栈和 `cause`，外部无法定位到具体实例化失败点。

## 复现

```js
// 在应用内 Agent 的 execute_js 中运行
const files = context.getService('files');
await files.write('vault:/.trash-probe.txt', 'x');
await files.trash('vault:/.trash-probe.txt'); // Error: Failed to create FileOperation instance
await files.remove('vault:/.trash-probe.txt'); // remove 正常
```

## 建议修复

- a. 排查 FileOperation 的实例化条件（是否要求 Obsidian `TFile`/`TFolder` 实例而非路径；`vault:` 协议路径或 Vault 根以外路径是否被拒），并给出带 `cause` 的错误。
- b. `sessionManager.delete` 在 trash 不可用时退级为永久删除，或提供 `delete(id, { permanently: true })` 之类的显式选项，不要让会话完全无法删除。
- c. 官方「删除会话」失败时给出可操作的提示（如「废纸篓不可用，是否永久删除？」），而不是只显示一行英文错误。

## 对插件侧的影响

插件无法修复 trash。`ai-plugin-kit` 提供 `createSessionRemover`：先走 `sessionManager.delete`，失败则永久删除会话文件夹、以 `getById` 确认记录已消失并补发 `session.removed` 让列表立即刷新。`workspace-management` 的「连同会话一起删除」已改用该删除器；其它插件需要删会话时同样用它，不要各自实现退级。
