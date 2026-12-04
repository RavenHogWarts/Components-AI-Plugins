import { Plugin } from '@obsidian-components/ai-api';

/**
 * 必需服务用元组声明：Plugin<typeof INJECT> 让 this.dependencies.xxx 带精确类型，
 * 清单外的名字会直接 typecheck 失败。可选能力改用 this.api.getService(name)，返回 undefined 即跳过该行为。
 */
const INJECT = ['eventBus'] as const;

export default class @PASCAL@Plugin extends Plugin<typeof INJECT> {
  static inject = INJECT;

  async onResolving(): Promise<void> {
    const { eventBus } = this.dependencies;
    console.log('[@NAME@] loaded', typeof eventBus.subscribe);
    // TODO(init): 在此读取 this.api.readData()、注册贡献（工具/Hook/视图）；异步初始化必须 await 完
  }

  async onDisposing(): Promise<void> {
    // TODO(cleanup): 释放本插件直接持有的注册、订阅、定时器等资源；框架代管的设置视图与包 CSS 无需处理
  }
}
