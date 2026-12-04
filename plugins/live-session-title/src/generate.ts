import type { ModelProviderManagerApi, SessionInfo } from '@obsidian-components/ai-api';
import type { PluginSettings } from './settings';
import type { HistoryEntry } from './text';

/** 清洗模型输出为可用的标题 */
export function sanitizeTitle(raw: string, maxLength: number): string {
  let title = raw
    .replace(/^[\s"'`「『（《【]+/, '')
    .replace(/[\s"'`」』）》】。.!！?？…]+$/, '')
    .split(/\r?\n/)[0]
    .trim()
    .replace(/\s+/g, ' ');
  const chars = [...title];
  if (chars.length > maxLength) {
    title = chars.slice(0, maxLength).join('').trim();
  }
  return title;
}

/** 调用模型生成标题；失败或无效时返回 undefined */
export async function generateTitle(
  modelProviderManager: ModelProviderManagerApi,
  session: SessionInfo,
  history: readonly HistoryEntry[],
  settings: PluginSettings,
  signal: AbortSignal,
): Promise<string | undefined> {
  const ref = settings.model ?? session.model?.ref;
  if (!ref) return undefined;

  const transcriptText = history
    .map((entry) => (entry.role === 'user' ? `用户：${entry.text}` : `助手：${entry.text}`))
    .join('\n');
  const instruction = settings.prompt.replaceAll('{maxLength}', String(settings.maxLength));

  // 新契约：客户端按引用创建、由调用方复用并关闭；输出上限放进请求而不是创建参数
  const client = await modelProviderManager.createModelClient(ref, signal);
  let response;
  try {
    response = await client.generate({
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `${instruction}\n\n当前标题：${session.title ?? '（无）'}\n\n对话记录：\n${transcriptText}`,
            },
          ],
        },
      ],
      maxOutputTokens: 128,
      signal,
    });
  } finally {
    await client.close?.();
  }

  const textParts: string[] = [];
  for (const part of response.message.content) {
    if (part.type === 'text' && typeof part.text === 'string') textParts.push(part.text);
  }
  const text = textParts.join('').trim();
  if (text.length === 0) return undefined;
  const title = sanitizeTitle(text, settings.maxLength);
  return title.length > 0 ? title : undefined;
}
