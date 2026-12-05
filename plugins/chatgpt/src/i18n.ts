/** ChatGPT 插件界面文本（中/英）。新增键需同时补 en 与 zhCN（Texts<T> 约束所有叶子为字符串） */
export interface ChatGptText {
  readonly pluginName: string;
  readonly pluginDescription: string;
  readonly title: string;
  readonly intro: string;
  readonly statusConnected: string;
  readonly statusPlanUsageDisabled: string;
  readonly statusDisconnected: string;
  readonly statusConnecting: string;
  readonly connect: string;
  readonly enablePlanUsage: string;
  readonly reauthorize: string;
  readonly useAnotherAccount: string;
  readonly signInIdentityOnly: string;
  readonly planType: string;
  readonly planTypeUnknown: string;
  readonly planRequirement: string;
  readonly disconnect: string;
  readonly cancel: string;
  readonly waitingHint: string;
  readonly openBrowser: string;
  readonly copyLink: string;
  readonly copied: string;
  readonly copyFailed: string;
  readonly account: string;
  readonly planUsage: string;
  readonly planUsageOn: string;
  readonly planUsageOff: string;
  readonly accessTokenValidUntil: string;
  readonly refreshTokenValidUntil: string;
  readonly noRefreshToken: string;
  readonly clientId: string;
  readonly hostId: string;
  readonly lastError: string;
  readonly models: string;
  readonly modelsCount: string;
  readonly modelsSignedOut: string;
  readonly modelsUnknown: string;
  readonly addProviderHint: string;
  readonly refresh: string;
  readonly refreshing: string;
  readonly usage: string;
  readonly usageHint: string;
  readonly manageUsage: string;
  /** ChatGPT 设置页的用量入口（SIWC 没有额度 API） */
  readonly usageUrl: string;
  readonly revokeUnconfirmed: string;
  readonly errors: {
    readonly access_denied: string;
    readonly state_mismatch: string;
    readonly registration_incomplete: string;
    readonly client_mismatch: string;
    readonly account_mismatch: string;
    readonly authorization_timeout: string;
    readonly invalid_grant: string;
    readonly loopback_unavailable: string;
    readonly http_403: string;
    readonly sign_in_expired: string;
    readonly invalid_token_response: string;
    readonly not_connected: string;
    readonly plan_usage_disabled: string;
    readonly unexpected_endpoint: string;
    readonly invalid_models_response: string;
    readonly stream_incomplete: string;
  };
}

const en: ChatGptText = {
  pluginName: 'ChatGPT',
  pluginDescription: 'Use models in your ChatGPT plan after signing in with ChatGPT.',
  title: 'ChatGPT plan authorization',
  intro: 'Sign in with ChatGPT uses your ChatGPT plan in this app. This is an unofficial integration; credentials stay on this device.',
  statusConnected: 'Connected',
  statusPlanUsageDisabled: 'Signed in, plan usage not enabled',
  statusDisconnected: 'Not connected',
  statusConnecting: 'Waiting for authorization in the browser…',
  connect: 'Continue with ChatGPT',
  enablePlanUsage: 'Enable plan usage',
  reauthorize: 'Sign in again',
  useAnotherAccount: 'Use another account',
  signInIdentityOnly: 'Sign in only (no plan usage)',
  planType: 'Account plan',
  planTypeUnknown: 'unknown (not included in the sign-in token)',
  planRequirement: 'Using your ChatGPT plan in this app requires a Go, Plus, Pro, or Business plan. The Free plan and the Codex desktop trial do not include usage for other apps. A sign-in without plan usage only confirms the account: it cannot call models, lasts one hour, and is not renewed automatically.',
  disconnect: 'Disconnect',
  cancel: 'Cancel',
  waitingHint: 'Complete the ChatGPT authorization in the browser that just opened. If it did not open, copy the link into a browser.',
  openBrowser: 'Open browser',
  copyLink: 'Copy authorization link',
  copied: 'Copied',
  copyFailed: 'Could not copy. Copy it manually.',
  account: 'Account',
  planUsage: 'Plan usage',
  planUsageOn: 'Enabled',
  planUsageOff: 'Not enabled (ChatGPT plan usage was not allowed during authorization)',
  accessTokenValidUntil: 'Access token valid until',
  refreshTokenValidUntil: 'Refresh token valid until',
  noRefreshToken: 'none (this sign-in is not renewed automatically; sign in again after it expires)',
  clientId: 'Client ID',
  hostId: 'Host ID',
  lastError: 'Last error',
  models: 'Models',
  modelsCount: '{n} available',
  modelsSignedOut: 'Sign in with plan usage to load the model list for this account.',
  modelsUnknown: 'The model list has not been loaded yet.',
  addProviderHint: 'Add ChatGPT under model providers, then pick a model from the list.',
  refresh: 'Refresh',
  refreshing: 'Loading…',
  usage: 'Plan usage',
  usageHint: 'Sign in with ChatGPT exposes no quota API. Limits and usage are shown in your ChatGPT settings and by the AI usage monitor plugin.',
  manageUsage: 'Manage usage',
  usageUrl: 'https://chatgpt.com/settings/usage',
  revokeUnconfirmed: 'Local credentials were removed, but the remote sign-out could not be confirmed. Disconnect this app in ChatGPT Settings if needed.',
  errors: {
    access_denied: 'ChatGPT authorization was declined.',
    state_mismatch: 'This sign-in could not be verified. Please try again.',
    registration_incomplete: 'ChatGPT did not finish registering this app. Please try again.',
    client_mismatch: 'ChatGPT returned a different account registration than the selected one.',
    account_mismatch: 'The signed-in ChatGPT account differs from the connected account.',
    authorization_timeout: 'Timed out waiting for ChatGPT authorization. Please try again.',
    invalid_grant: 'The authorization code is no longer valid. Please sign in again.',
    loopback_unavailable: 'The sign-in callback listener is unavailable on this platform.',
    http_403: 'OpenAI refused the request (region or policy restriction).',
    sign_in_expired: 'This sign-in has expired and cannot be renewed. Please sign in again.',
    invalid_token_response: 'ChatGPT returned an incomplete sign-in response. Please try again.',
    not_connected: 'ChatGPT is not connected. Sign in with plan usage first.',
    plan_usage_disabled: 'This sign-in cannot use your ChatGPT plan, so models cannot be called. Sign in again with plan usage or use another provider.',
    unexpected_endpoint: 'ChatGPT credentials can only be used with the OpenAI API.',
    invalid_models_response: 'ChatGPT returned no usable models for this account.',
    stream_incomplete: 'The ChatGPT response ended without a result. Please try again.',
  },
};

const zhCN: ChatGptText = {
  pluginName: 'ChatGPT',
  pluginDescription: '通过 Sign in with ChatGPT 授权使用 ChatGPT 套餐内的模型。',
  title: 'ChatGPT 订阅授权',
  intro: '通过 Sign in with ChatGPT 在本应用使用你的 ChatGPT 套餐。本插件为非官方集成，凭据只保存在本机。',
  statusConnected: '已连接',
  statusPlanUsageDisabled: '已登录，但未启用套餐使用',
  statusDisconnected: '未连接',
  statusConnecting: '等待浏览器授权…',
  connect: 'Continue with ChatGPT',
  enablePlanUsage: '启用套餐使用',
  reauthorize: '重新授权',
  useAnotherAccount: '使用其他账号',
  signInIdentityOnly: '仅登录（不使用套餐）',
  planType: '账号套餐',
  planTypeUnknown: '未知（登录令牌中未下发套餐类型）',
  planRequirement: '在本应用使用 ChatGPT 套餐需要 Go / Plus / Pro / Business；Free 套餐与 Codex 桌面端试用不包含第三方应用额度。不含套餐使用的登录只用于确认登录的账号：不能调用模型，有效期 1 小时且不自动续期。',
  disconnect: '断开连接',
  cancel: '取消',
  waitingHint: '请在新打开的浏览器页面完成 ChatGPT 授权；若浏览器没有自动打开，请复制链接到浏览器打开。',
  openBrowser: '打开浏览器',
  copyLink: '复制授权链接',
  copied: '已复制',
  copyFailed: '无法复制，请手动复制。',
  account: '账号',
  planUsage: '套餐使用',
  planUsageOn: '已启用',
  planUsageOff: '未启用（授权时未允许使用 ChatGPT 套餐）',
  accessTokenValidUntil: '访问令牌有效至',
  refreshTokenValidUntil: '刷新令牌有效至',
  noRefreshToken: '无（该登录不自动续期，到期后需重新登录）',
  clientId: '客户端 ID',
  hostId: '主机 ID',
  lastError: '最近一次错误',
  models: '模型',
  modelsCount: '可用模型 {n} 个',
  modelsSignedOut: '以启用套餐使用的方式登录后，才会加载该账号的模型列表。',
  modelsUnknown: '尚未加载模型列表。',
  addProviderHint: '在模型服务商中添加 ChatGPT，然后从列表中选择模型。',
  refresh: '刷新',
  refreshing: '加载中…',
  usage: '套餐用量',
  usageHint: 'Sign in with ChatGPT 没有额度查询接口；额度与用量请在 ChatGPT 设置页查看，「AI 用量监控」插件只显示连接状态与最近错误。',
  manageUsage: '管理用量',
  usageUrl: 'https://chatgpt.com/settings/usage',
  revokeUnconfirmed: '本地凭据已清除，但未能确认远端已撤销登录；如需可到 ChatGPT 设置中断开本应用。',
  errors: {
    access_denied: '已取消 ChatGPT 授权。',
    state_mismatch: '无法验证这次登录（state 不匹配），请重试。',
    registration_incomplete: 'ChatGPT 未完成本应用的注册，请重试。',
    client_mismatch: 'ChatGPT 返回的客户端登记与当前所选账号不一致。',
    account_mismatch: '登录的 ChatGPT 账号与当前已连接的账号不一致。',
    authorization_timeout: '等待浏览器授权超时，请重试。',
    invalid_grant: '授权码已失效，请重新登录。',
    loopback_unavailable: '当前环境不支持登录回调监听（需要桌面端）。',
    http_403: 'OpenAI 拒绝了请求（地区或策略限制）。',
    sign_in_expired: '本次登录已过期且无法续期，请重新登录。',
    invalid_token_response: 'ChatGPT 返回的登录响应不完整，请重试。',
    not_connected: '尚未连接 ChatGPT，请先以启用套餐使用的方式登录。',
    plan_usage_disabled: '本次登录未启用套餐使用，无法调用模型；请重新登录并允许使用套餐，或改用其他模型服务商。',
    unexpected_endpoint: 'ChatGPT 凭据只能用于 OpenAI API。',
    invalid_models_response: 'ChatGPT 没有返回该账号可用的模型。',
    stream_incomplete: 'ChatGPT 响应在完成前中断，请重试。',
  },
};

/** 按应用语言选文本：以 zh 开头用简体，其余英文 */
export function selectChatGptText(language: string): ChatGptText {
  return /^zh\b/i.test(language) ? zhCN : en;
}
