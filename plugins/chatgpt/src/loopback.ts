import { AUTHORIZATION_TIMEOUT_MS, PREFERRED_CALLBACK_PORT, SiwcError } from './siwc';

/**
 * 127.0.0.1 loopback 回调监听（SIWC 要求 scheme/host/path 固定，只有端口可变，且不能用 localhost）。
 * node:http 在调用时才 require：移动端没有 require，加载期不得触碰。
 */
export interface CallbackListener {
  readonly redirectUri: string;
  /** 收到回调路径请求时以完整请求 URL resolve；超时/取消/关闭时 reject */
  readonly callback: Promise<string>;
  close(): void;
}

type NodeHttp = typeof import('node:http');

function loadNodeHttp(): NodeHttp {
  if (typeof require !== 'function') {
    throw new SiwcError('loopback_unavailable', 'The sign-in callback listener needs the desktop app.');
  }
  return require('node:http') as NodeHttp;
}

export async function openCallbackListener(options: { path: string; signal: AbortSignal; timeoutMs?: number }): Promise<CallbackListener> {
  const http = loadNodeHttp();
  const { path, signal, timeoutMs = AUTHORIZATION_TIMEOUT_MS } = options;
  signal.throwIfAborted();

  let resolveCallback!: (url: string) => void;
  let rejectCallback!: (reason: unknown) => void;
  const callback = new Promise<string>((resolve, reject) => {
    resolveCallback = resolve;
    rejectCallback = reject;
  });
  callback.catch(() => undefined);

  const server = http.createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    if (request.method !== 'GET' || url.pathname !== path) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', Connection: 'close' });
      response.end('Not found');
      return;
    }
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close', 'Cache-Control': 'no-store' });
    response.end(
      '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>ChatGPT</title></head>' +
        '<body style="font-family:system-ui;padding:3rem;text-align:center">' +
        '<h1>Authorization received</h1><p>You can close this window and return to the app.</p>' +
        '<p style="color:#888">已收到授权，可以关闭此页面并返回应用。</p></body></html>',
    );
    settle(() => resolveCallback(url.toString()));
  });

  let settled = false;
  let port = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const close = () => {
    if (timer) {
      clearTimeout(timer);
      timer = undefined;
    }
    signal.removeEventListener('abort', onAbort);
    server.close();
    // 已建立的 keep-alive 连接会拖住 close，逐个销毁
    server.closeAllConnections?.();
  };

  const settle = (finish: () => void) => {
    if (settled) {
      return;
    }
    settled = true;
    close();
    finish();
  };

  const onAbort = () => settle(() => rejectCallback(signal.reason));

  try {
    port = await new Promise<number>((resolve, reject) => {
      const onError = (error: NodeJS.ErrnoException) => {
        if (error.code === 'EADDRINUSE') {
          // 首选端口被占用（如另一实例在登录）时改用任意空闲端口
          server.removeListener('error', onError);
          server.once('error', reject);
          server.listen(0, '127.0.0.1', () => resolve(readPort(server)));
          return;
        }
        reject(error);
      };
      server.once('error', onError);
      server.listen(PREFERRED_CALLBACK_PORT, '127.0.0.1', () => resolve(readPort(server)));
    });
    signal.throwIfAborted();
  } catch (error) {
    close();
    signal.throwIfAborted();
    throw error;
  }

  signal.addEventListener('abort', onAbort, { once: true });
  if (signal.aborted) {
    onAbort();
  } else {
    timer = setTimeout(() => settle(() => rejectCallback(new SiwcError('authorization_timeout', 'ChatGPT authorization timed out.'))), timeoutMs);
  }

  return { redirectUri: `http://127.0.0.1:${port}${path}`, callback, close: () => settle(() => rejectCallback(new SiwcError('aborted', 'The sign-in attempt was closed.'))) };
}

function readPort(server: import('node:http').Server): number {
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new SiwcError('loopback_unavailable', 'The sign-in callback listener did not bind.');
  }
  return address.port;
}
