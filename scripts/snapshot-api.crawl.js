// 在应用的 Creator Agent 里用 execute_js 运行本文件全文（node scripts/snapshot-api.mjs --crawl 可打印）。
// 从全部已注册 Service 出发，沿 references 抓取 inspect_docs 的所有文档，写出 docs/api/snapshot.json。
// 仓库路径按本机修改；应用需处于已连接状态（execute_js 可用）。
const fs = require('fs');
const path = require('path');

const REPO_ROOT = 'E:\\WorkSpace\\Others\\Components-AI-Plugins';

const tool = context.getService('toolManager').get('inspect_docs');
const controller = new AbortController();
const fetchDocs = async (ids) => {
  const result = await tool.execute({ ids }, { signal: controller.signal });
  const text = (result.content || []).filter((part) => part.type === 'text').map((part) => part.text).join('');
  return JSON.parse(text);
};

const seeds = [...context.services.keys()].sort();
const docs = new Map();
const missing = new Set();
const queue = [...seeds];
while (queue.length > 0) {
  const batch = queue.splice(0, 30);
  const result = await fetchDocs(batch);
  for (const id of result.missingIds || []) missing.add(id);
  for (const doc of result.docs || []) {
    if (docs.has(doc.id)) continue;
    docs.set(doc.id, {
      id: doc.id,
      name: doc.name,
      serviceName: doc.serviceName ?? null,
      description: doc.description ?? '',
      content: doc.content ?? '',
      references: doc.references ?? [],
    });
    for (const reference of doc.references || []) {
      if (!docs.has(reference) && !queue.includes(reference)) queue.push(reference);
    }
  }
}

const data = {
  generatedAt: new Date().toISOString(),
  missingIds: [...missing],
  docs: [...docs.values()].sort((a, b) => (a.id < b.id ? -1 : 1)),
};
const target = path.join(REPO_ROOT, 'docs', 'api', 'snapshot.json');
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, JSON.stringify(data));
return `已写出 ${target}：${data.docs.length} 篇文档，缺失 ${data.missingIds.length} 项`;
