import tseslint from 'typescript-eslint';

// 仅启用注释规范（完整规范见 AGENTS.md「注释规范」）
export default tseslint.config(
  // templates 含 @NAME@ 等脚手架占位符，非合法源码，不参与 lint
  { ignores: ['**/dist/**', '**/node_modules/**', 'templates/**'] },
  {
    files: ['**/*.{ts,tsx,mjs,js}'],
    plugins: { '@typescript-eslint': tseslint.plugin },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    },
    rules: {
      // // 与 /* 之后必须有空格
      'spaced-comment': ['error', 'always', { markers: ['/'] }],
      // 其余警告标记一律禁用；TODO 允许但必须带说明：TODO(领域): 描述
      'no-warning-comments': ['warn', { terms: ['fixme', 'xxx', 'hack'], location: 'anywhere' }],
      // 显式注册 @typescript-eslint 插件规则并置为 off，使 vendor/ai-api/index.d.ts 内由生成器/
      // 上游复制的逐行禁用指令（no-explicit-any / no-empty-object-type）可解析；flat config 默认不注册插件规则
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-empty-object-type': 'off',
    },
  },
);