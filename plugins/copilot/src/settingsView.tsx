import { useEffect, useRef, useState } from 'react';
import { Button, SettingItem, SettingNote, SettingsSection } from 'ai-plugin-kit';
import { CopilotAuth, CopilotRecoveryError, type DeviceCode, type PluginData } from './auth';
import type { CopilotText } from './i18n';

export type CopilotSettingsInput = {
  readonly auth: CopilotAuth;
  readonly data: PluginData;
  readonly signal: AbortSignal;
  readonly text: CopilotText;
};

type BusyAction = 'connect' | 'restore' | 'generate';

/** 登录交互状态：连接/断开、设备码、恢复码，与官方插件行为一致（错误文案按语言） */
function useCopilotLogin(input: CopilotSettingsInput) {
  const { auth, data, signal, text } = input;
  const [status, setStatus] = useState(auth.status);
  const [code, setCode] = useState<DeviceCode>();
  const [recoveryCode, setRecoveryCode] = useState<string>();
  const [busy, setBusy] = useState<BusyAction>();
  const [error, setError] = useState<string>();
  const operation = useRef<AbortController | undefined>(undefined);

  useEffect(() => {
    return auth.subscribe(() => {
      setStatus(auth.status);
      setRecoveryCode(undefined);
    });
  }, [auth]);

  useEffect(() => {
    return () => {
      operation.current?.abort();
      operation.current = undefined;
    };
  }, []);

  const run = async (type: BusyAction, action: (signal: AbortSignal) => Promise<void>): Promise<void> => {
    if (operation.current || signal.aborted) {
      return;
    }
    const controller = new AbortController();
    operation.current = controller;
    const actionSignal = AbortSignal.any([signal, controller.signal]);
    setBusy(type);
    setError(undefined);
    try {
      await action(actionSignal);
    } catch (cause) {
      if (!actionSignal.aborted) {
        setError(loginError(cause, text.recovery.errors));
      }
    } finally {
      if (operation.current === controller) {
        operation.current = undefined;
        if (!signal.aborted) {
          setBusy(undefined);
        }
      }
    }
  };

  const connect = () =>
    run('connect', async (actionSignal) => {
      setCode(undefined);
      const deviceCode = await auth.startDeviceCode();
      actionSignal.throwIfAborted();
      setCode(deviceCode);
      await auth.authorize(deviceCode, actionSignal);
      actionSignal.throwIfAborted();
      setCode(undefined);
    });
  const restore = (value: string) =>
    run('restore', async (actionSignal) => {
      setCode(undefined);
      await auth.restoreFromRecoveryCode(data, value, actionSignal);
    });
  const generate = () =>
    run('generate', async (actionSignal) => {
      const generated = await auth.createRecoveryCode(data, actionSignal);
      actionSignal.throwIfAborted();
      setRecoveryCode(generated);
    });
  const cancel = () => {
    operation.current?.abort();
    operation.current = undefined;
    setBusy(undefined);
    setCode(undefined);
  };
  return { status, code, recoveryCode, busy, error, setError, connect, restore, generate, cancel };
}

function loginError(cause: unknown, errors: CopilotText['recovery']['errors']): string {
  if (cause instanceof CopilotRecoveryError) {
    return errors[cause.reason];
  }
  return cause instanceof Error ? cause.message : String(cause);
}

/** GitHub Copilot 授权设置视图（仅登录/恢复；模型在模型服务商配置） */
export function CopilotSettingsView(props: CopilotSettingsInput) {
  const { text } = props;
  const login = useCopilotLogin(props);
  const authenticated = login.status === 'authenticated';
  const connecting = login.busy === 'connect' || login.busy === 'restore';
  const [recoveryInput, setRecoveryInput] = useState('');
  const [copied, setCopied] = useState(false);

  const disconnect = () => {
    login.setError(undefined);
    try {
      props.auth.logout();
    } catch (cause) {
      login.setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  const copy = (value: string) => {
    void navigator.clipboard
      .writeText(value)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      })
      .catch((cause) => login.setError(cause instanceof Error ? cause.message : String(cause)));
  };

  return (
    <SettingsSection>
      <SettingNote label={text.title} description={text.warning} />
      <SettingItem>
        <SettingItem.Label description={authenticated ? text.connected : text.disconnected}>
          {connecting ? text.connecting : authenticated ? text.connected : text.disconnected}
        </SettingItem.Label>
        <SettingItem.Control>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <Button
              variant={authenticated ? 'outline' : 'solid'}
              disabled={Boolean(login.busy)}
              onClick={authenticated ? disconnect : () => void login.connect()}
            >
              {authenticated ? text.disconnect : text.connect}
            </Button>
            {connecting ? (
              <Button variant="ghost" onClick={login.cancel}>
                {text.cancel}
              </Button>
            ) : null}
          </div>
        </SettingItem.Control>
      </SettingItem>
      {login.code ? (
        <SettingItem>
          <SettingItem.Label>{text.deviceCodeHint}</SettingItem.Label>
          <SettingItem.Control>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <code>{login.code.userCode}</code>
              <Button variant="ghost" onClick={() => copy(login.code!.userCode)}>
                {text.copyCode}
              </Button>
              <Button variant="ghost" onClick={() => window.open(login.code!.verificationUri, '_blank', 'noopener,noreferrer')}>
                {text.openGitHub}
              </Button>
            </div>
          </SettingItem.Control>
        </SettingItem>
      ) : null}
      <SettingItem>
        <SettingItem.Label description={authenticated ? text.recovery.shareHint : text.recovery.restoreHint}>
          {text.recovery.title}
        </SettingItem.Label>
        <SettingItem.Control>
          {authenticated ? (
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <Button variant="outline" disabled={Boolean(login.busy)} onClick={() => void login.generate()}>
                {text.recovery.generate}
              </Button>
              {login.recoveryCode ? (
                <Button variant="ghost" disabled={Boolean(login.busy)} onClick={() => copy(login.recoveryCode!)}>
                  {copied ? text.recovery.copied : text.recovery.copy}
                </Button>
              ) : null}
            </div>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (!login.busy && recoveryInput.trim()) {
                  void login.restore(recoveryInput);
                }
              }}
              style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}
            >
              <input
                className="xdb--SettingControl"
                value={recoveryInput}
                onChange={(event) => setRecoveryInput(event.currentTarget.value)}
                placeholder={text.recovery.code}
                aria-label={text.recovery.code}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                disabled={Boolean(login.busy)}
                style={{ minInlineSize: '16rem' }}
              />
              <Button type="submit" variant="outline" disabled={Boolean(login.busy) || !recoveryInput.trim()}>
                {text.recovery.restore}
              </Button>
            </form>
          )}
        </SettingItem.Control>
      </SettingItem>
      {login.recoveryCode ? <SettingNote label={text.recovery.code} description={login.recoveryCode} /> : null}
      {authenticated ? <SettingNote label={text.pluginName} description={text.configureModel} /> : null}
      {login.error ? <SettingNote label={text.title} description={login.error} /> : null}
    </SettingsSection>
  );
}
