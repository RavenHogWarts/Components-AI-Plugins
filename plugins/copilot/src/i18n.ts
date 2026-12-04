/** GitHub Copilot 设置文本（英/简中）。结构满足 i18n.register 的 Texts<T> 契约（字符串叶节点）。 */
export interface CopilotRecoveryText {
  readonly title: string;
  readonly shareHint: string;
  readonly restoreHint: string;
  readonly generate: string;
  readonly copy: string;
  readonly copied: string;
  readonly copyFailed: string;
  readonly code: string;
  readonly restore: string;
  readonly errors: {
    readonly missing: string;
    readonly invalidData: string;
    readonly invalidCode: string;
  };
}

export interface CopilotText {
  readonly pluginName: string;
  readonly pluginDescription: string;
  readonly title: string;
  readonly warning: string;
  readonly connect: string;
  readonly disconnect: string;
  readonly connected: string;
  readonly disconnected: string;
  readonly connecting: string;
  readonly deviceCodeHint: string;
  readonly openGitHub: string;
  readonly copyCode: string;
  readonly copied: string;
  readonly copyFailed: string;
  readonly cancel: string;
  readonly configureModel: string;
  readonly recovery: CopilotRecoveryText;
}

const en: CopilotText = {
  pluginName: 'Copilot',
  pluginDescription: 'Use GitHub Copilot models with device authorization.',
  title: 'GitHub Copilot authorization',
  warning: 'This is an unofficial Copilot integration and may stop working or be restricted.',
  connect: 'Connect',
  disconnect: 'Disconnect',
  connected: 'Connected',
  disconnected: 'Not connected',
  connecting: 'Connecting…',
  deviceCodeHint: 'Open GitHub and enter this device code:',
  openGitHub: 'Open GitHub',
  copyCode: 'Copy code',
  copied: 'Copied',
  copyFailed: 'Could not copy. Select and copy it manually.',
  cancel: 'Cancel',
  configureModel: 'Add GitHub Copilot under model providers, then choose a model from its list.',
  recovery: {
    title: 'Cross-device sign-in',
    shareHint: "Sync this plugin's data and send the recovery code separately. Use the latest code.",
    restoreHint: "After this plugin's data syncs, enter the recovery code from your signed-in device.",
    generate: 'Generate recovery code',
    copy: 'Copy recovery code',
    copied: 'Copied',
    copyFailed: 'Could not copy the recovery code. Select and copy it manually.',
    code: 'Recovery code',
    restore: 'Restore sign-in',
    errors: {
      missing: 'Recovery data is missing. Generate a code on the signed-in device and wait for sync.',
      invalidData: 'Recovery data is unreadable. Generate a new code on the signed-in device and sync again.',
      invalidCode: 'This code could not unlock the recovery data. Check the latest code and try again.',
    },
  },
};

const zhCN: CopilotText = {
  pluginName: 'Copilot',
  pluginDescription: '通过设备授权使用 GitHub Copilot 模型。',
  title: 'GitHub Copilot 授权',
  warning: '这是非官方的 Copilot 接入方式，未来可能失效或受到限制。',
  connect: '连接',
  disconnect: '断开连接',
  connected: '已连接',
  disconnected: '未连接',
  connecting: '正在连接…',
  deviceCodeHint: '打开 GitHub 并输入此设备码：',
  openGitHub: '打开 GitHub',
  copyCode: '复制设备码',
  copied: '已复制',
  copyFailed: '无法复制，请选中文本后手动复制。',
  cancel: '取消',
  configureModel: '在模型服务商中添加 GitHub Copilot，然后从列表中选择模型。',
  recovery: {
    title: '跨设备登录',
    shareHint: '同步本插件的数据，并单独传递恢复码。请使用最新生成的恢复码。',
    restoreHint: '插件数据同步后，输入已登录设备生成的恢复码。',
    generate: '生成恢复码',
    copy: '复制恢复码',
    copied: '已复制',
    copyFailed: '无法复制恢复码，请选中文本后手动复制。',
    code: '恢复码',
    restore: '恢复登录',
    errors: {
      missing: '还没有恢复数据。请在已登录设备生成恢复码并等待同步。',
      invalidData: '恢复数据无法读取。请在已登录设备生成新恢复码并重新同步。',
      invalidCode: '这个恢复码无法解锁数据。请核对最新的恢复码后重试。',
    },
  },
};

/** 语言 → 文本。语言前缀匹配 zh 使用简中，其余回退英文。 */
export function selectCopilotText(language: string): CopilotText {
  return /^zh\b/i.test(language) ? zhCN : en;
}
