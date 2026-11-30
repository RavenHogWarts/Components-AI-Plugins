# [Bug] Windows 下 `files.process` 原子写在并发读取时抛 EPERM，回合结束时随机报错

> 环境：Obsidian 桌面版（Electron 43 / Node 24）、Windows 11、Components `3.1.261126`
> 状态：草稿，待通过 Components 反馈渠道提交（插件闭源，无公开 issue 入口）

## 现象

一轮对话结束后，会话里随机出现：

```
EPERM: operation not permitted, rename
  '…\_global\_Components-AI\sessions\<id>\session.json.ca-<uuid>' -> '…\sessions\<id>\session.json'
```

出错后 `session.json` 里的 `status` 停留在 `"running"`，说明失败的正是应用在回合结束时保存 `status=idle` 的那次写入（`syncStatus → record.save → fileApi.process`）。频率很高，基本每天都能遇到。

## 定位

1. 临时文件名 `session.json.ca-<uuid>` 来自应用自带的 Node 文件 API（`files` 服务）：`process()` = 读原文 → 写 `path + ".ca-" + uuid`（`wx`）→ `fs.rename` 覆盖目标，**rename 无任何重试**。
2. 应用内对照实验（同一条 `files.process` 代码路径，各 200 次，探针文件与真实会话同目录树）：

   | 场景 | EPERM 次数 |
   | --- | --- |
   | 独自写入，无并发读取 | 0 |
   | 写入期间另有 `fs.promises.readFile` 读同一文件（同进程） | **152** |

   结论：rename 瞬间只要任何句柄正在读目标文件，Windows 就拒绝覆盖。
3. 回合结束恰好是读取高峰：`turn.completed` / `session.updated` 一广播，内置 `auto-session-title`（每个 turn.completed 先 `getById` 读一次）、会话列表、`next-suggestion`、`agent-group-chat`、`context-usage` 以及各第三方插件都会 `sessionManager.getById` → `readText(session.json)`，全部与 `syncStatus` 的保存撞在同一刻。这些读取走 `files.readText`，**不经过 `serialize()` 的路径锁**，因此锁形同虚设。

与杀毒软件、与写入方是谁无关：即使只有应用自己在写，只要有读者并发也会失败。

## 复现

```js
// 在应用内 Agent 的 execute_js 中运行（需能访问 files 服务与 Node fs）
const fs = require('fs');
const files = app.applicationContext.getService('files');
const target = '<绝对路径>/probe/session.json';
let stop = false;
(async () => { while (!stop) { await fs.promises.readFile(target, 'utf8').catch(() => {}); } })();
for (let i = 0; i < 200; i++) {
  try { await files.process(target, () => JSON.stringify({ i })); }
  catch (e) { if (e.code === 'EPERM') console.error(e.message); }
  await new Promise(r => setTimeout(r, 15));
}
stop = true;
```

## 建议修复（任选其一，推荐 a + c）

- a. `process()` 里的 `fs.rename(u, r)`（以及 `move` / `copy` 的 rename）对 `EPERM` / `EBUSY` 做有限次退避重试（例如 5 次，20ms 起指数退避 + 抖动）。实测读取句柄只持有微秒级，一次短重试即可恢复。
- b. 让 `readText` / `read` 也进入同一路径的 `serialize()` 链，读写互斥后不会再撞车；但会把所有读者串行化，需评估对 UI 读取延迟的影响。
- c. `syncStatus` 保存失败时不要直接 `reportError` 弹到会话里：状态写失败可按 a 重试，仍失败再降级为 console.warn，避免把瞬时文件错误暴露给用户。

## 对插件侧的影响

第三方插件通过 `session.update()` 写入时同样受影响；我们已在 `live-session-title` / `workspace-management` 内对 `EPERM`/`EBUSY` 做了退避重试并避开回合结束的写入高峰，但应用自身的 `syncStatus` 保存无法由插件兜底，仍会随机报错。
