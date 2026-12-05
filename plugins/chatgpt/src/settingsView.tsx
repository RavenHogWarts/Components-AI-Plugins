import { useEffect, useRef, useState } from 'react';
import { Button, SettingItem, SettingNote, SettingsSection } from 'ai-plugin-kit';
import { ChatGptAuth } from './auth';
import type { ChatGptText } from './i18n';
import { REFRESH_TOKEN_LIFETIME_MS, SiwcError } from './siwc';

export type ChatGptSettingsInput = {
  readonly auth: ChatGptAuth;
  /** 本次加载的取消信号：视图卸载或插件停用时中断进行中的登录 */
  readonly signal: AbortSignal;
  readonly text: ChatGptText;
  readonly language: string;
};

type BusyAction = 'signin' | 'disconnect';

/** 登录交互状态：连接/重新授权/断开与错误提示；授权状态以 auth 为准，变更时递增 revision 触发重渲染 */
function useChatGptAuth(input: ChatGptSettingsInput) {
  const { auth, signal, text } = input;
  const [, setRevision] = useState(0);
  const [authorizationUrl, setAuthorizationUrl] = useState<string>();
  const [busy, setBusy] = useState<BusyAction>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const operation = useRef<AbortController | undefined>(undefined);

  useEffect(() => auth.subscribe(() => setRevision((value) => value + 1)), [auth]);

  useEffect(() => {
    return () => {
      auth.cancelSignIn();
      operation.current?.abort();
      operation.current = undefined;
    };
  }, [auth]);

  const run = async (type: BusyAction, action: (signal: AbortSignal) => Promise<void>): Promise<void> => {
    if (operation.current || signal.aborted) {
      return;
    }
    const controller = new AbortController();
    operation.current = controller;
    const actionSignal = AbortSignal.any([signal, controller.signal]);
    setBusy(type);
    setError(undefined);
    setNotice(undefined);
    try {
      await action(actionSignal);
    } catch (cause) {
      if (!actionSignal.aborted) {
        setError(authError(cause, text));
      }
    } finally {
      if (operation.current === controller) {
        operation.current = undefined;
        if (!signal.aborted) {
          setBusy(undefined);
          setAuthorizationUrl(undefined);
        }
      }
    }
  };

  const signIn = (mode: 'auto' | 'reregister', open: (url: string) => void, planUsage = true) =>
    run('signin', async (actionSignal) => {
      await auth.signIn({
        signal: actionSignal,
        mode,
        planUsage,
        onAuthorizationUrl: (url) => {
          setAuthorizationUrl(url);
          open(url);
        },
      });
    });
  const disconnect = () =>
    run('disconnect', async () => {
      const { revoked } = await auth.disconnect();
      if (!revoked) {
        setNotice(text.revokeUnconfirmed);
      }
    });
  const cancel = () => {
    auth.cancelSignIn();
  };

  return { authorizationUrl, busy, error, notice, setError, signIn, disconnect, cancel };
}

function authError(cause: unknown, text: ChatGptText): string {
  if (cause instanceof SiwcError && cause.code in text.errors) {
    return text.errors[cause.code as keyof ChatGptText['errors']];
  }
  return cause instanceof Error ? cause.message : String(cause);
}

function formatTime(value: number, language: string): string {
  if (!Number.isFinite(value) || value <= 0) {
    return '—';
  }
  return new Intl.DateTimeFormat(/^zh\b/i.test(language) ? 'zh-CN' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

/** 标识只露后 6 位，足够排障又不把完整登记信息贴进截图/日志 */
function tail(value: string | undefined): string {
  return value ? `…${value.slice(-6)}` : '—';
}

const rowStyle = { display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' as const };

/** ChatGPT 授权设置视图：账号/连接状态/凭据有效期/断开连接；用量归 AI 用量监控插件 */
export function ChatGptSettingsView(props: ChatGptSettingsInput) {
  const { auth, text, language } = props;
  const login = useChatGptAuth(props);
  const [copied, setCopied] = useState(false);
  const status = auth.status;
  const account = auth.account;
  const signingIn = login.busy === 'signin';
  const disabled = Boolean(login.busy);

  const open = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };
  const copy = (value: string) => {
    void navigator.clipboard
      .writeText(value)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => login.setError(text.copyFailed));
  };

  const statusTitle =
    status === 'connected'
      ? text.statusConnected
      : status === 'planUsageDisabled'
        ? text.statusPlanUsageDisabled
        : text.statusDisconnected;
  const lastError = auth.lastError;

  return (
    <SettingsSection>
      <SettingNote label={`${text.title} · ${text.pluginName}`} description={text.intro} />
      <SettingItem>
        <SettingItem.Label
          description={signingIn ? text.statusConnecting : status === 'planUsageDisabled' ? text.planRequirement : account ? describeAccount(account) : undefined}
        >
          {statusTitle}
        </SettingItem.Label>
        <SettingItem.Control>
          <div style={rowStyle}>
            {signingIn ? (
              <Button variant="outline" onClick={login.cancel}>
                {text.cancel}
              </Button>
            ) : (
              <>
                {status === 'disconnected' ? (
                  <>
                    <Button variant="solid" disabled={disabled} onClick={() => void login.signIn('auto', open)}>
                      {text.connect}
                    </Button>
                    <Button variant="ghost" disabled={disabled} onClick={() => void login.signIn('auto', open, false)}>
                      {text.signInIdentityOnly}
                    </Button>
                    {auth.registration ? (
                      <Button variant="ghost" disabled={disabled} onClick={() => void login.signIn('reregister', open)}>
                        {text.useAnotherAccount}
                      </Button>
                    ) : null}
                  </>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      disabled={disabled}
                      onClick={() => void login.signIn('auto', open)}
                      title={status === 'planUsageDisabled' ? text.planUsageOff : undefined}
                    >
                      {status === 'planUsageDisabled' ? text.enablePlanUsage : text.reauthorize}
                    </Button>
                    <Button variant="ghost" disabled={disabled} onClick={() => void login.disconnect()}>
                      {text.disconnect}
                    </Button>
                  </>
                )}
              </>
            )}
          </div>
        </SettingItem.Control>
      </SettingItem>
      {signingIn && login.authorizationUrl ? (
        <SettingItem>
          <SettingItem.Label description={text.waitingHint}>{text.statusConnecting}</SettingItem.Label>
          <SettingItem.Control>
            <div style={rowStyle}>
              <Button variant="outline" onClick={() => open(login.authorizationUrl as string)}>
                {text.openBrowser}
              </Button>
              <Button variant="ghost" onClick={() => copy(login.authorizationUrl as string)}>
                {copied ? text.copied : text.copyLink}
              </Button>
            </div>
          </SettingItem.Control>
        </SettingItem>
      ) : null}
      {account ? (
        <SettingNote
          label={text.account}
          description={[
            `${text.planType}：${account.planType ?? text.planTypeUnknown}`,
            `${text.planUsage}：${account.planUsageEnabled ? text.planUsageOn : text.planUsageOff}`,
            `${text.accessTokenValidUntil} ${formatTime(account.accessTokenExpiresAt, language)}`,
            `${text.refreshTokenValidUntil} ${account.renewable ? formatTime(account.savedAt + REFRESH_TOKEN_LIFETIME_MS, language) : text.noRefreshToken}`,
            `${text.clientId} ${tail(account.clientId)} · ${text.hostId} ${tail(auth.hostId)}`,
          ].join('\n')}
        />
      ) : null}
      {login.error ? <SettingNote label={text.title} description={login.error} /> : null}
      {login.notice ? <SettingNote label={text.disconnect} description={login.notice} /> : null}
      {!login.error && lastError ? (
        <SettingNote
          label={text.lastError}
          description={`${formatTime(lastError.at, language)} · ${lastError.code}${lastError.message ? ` · ${lastError.message}` : ''}`}
        />
      ) : null}
      <SettingNote label={text.models} description={text.modelsHint} />
    </SettingsSection>
  );
}

function describeAccount(account: NonNullable<ChatGptAuth['account']>): string {
  return [account.email, account.name].filter(Boolean).join(' · ');
}
