---
alwaysApply: false
description: Vitest + React Testing Library + Playwright 测试规范与本项目已验证的模式（mock、jsdom polyfill、覆盖率阈值、E2E 运行）。编写或调试测试时应用。
---

# 测试规范

本项目测试分三层：Vitest 单测（`pnpm test:unit`）、覆盖率（`pnpm test:coverage`）、
Playwright E2E（`pnpm test:e2e`）。框架已配置好，**不要重复配置**。

## 测试基建（已配，勿动）

- `vitest.config.mts`：环境 jsdom，`setupFiles: ['./vitest.setup.ts']`，覆盖率分级阈值。
- `vitest.setup.ts`：注册 `@testing-library/jest-dom/vitest` 匹配器 + `afterEach(() => cleanup())` +
  `window.matchMedia` polyfill（HeroUI 依赖）。
- `tests/renderWithProviders.tsx`：`renderWithProviders(ui, { locale?: 'zh'|'en' })`，
  包 `NextIntlClientProvider` 并注入完整 zh/en 文案。**测试不需要 HeroUIProvider**。

## 覆盖率阈值（`vitest.config.mts`，不达标即失败）

- `lib/api` / `lib/utils` / `lib/types` ≥ 90%
- `lib/hooks` ≥ 80%
- `components/**` ≥ 70%

`pnpm test:coverage` 跑**全部**测试（含 integration）后强制校验。

## 已验证的测试模式

### mock `@/i18n/navigation`
组件导入了 locale-aware 的 `Link` / `useRouter` 时，文件顶部 mock：
```ts
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push, replace, prefetch }),
  usePathname: () => '/tasks',
  getPathname, redirect: vi.fn(),
  Link: ({ href, children, ...rest }) => <a href={href} {...rest}>{children}</a>,
}));
```

### mock 数据 hook（容器组件）
```ts
const mocks = vi.hoisted(() => ({ useXxx: vi.fn() }));
vi.mock('@/lib/hooks/useXxx', () => ({ useXxx: () => mocks.useXxx() }));
// 每个测试前重置：beforeEach(() => { mocks.useXxx.mockReset(); ... })
```

### RTL 与水合
- RTL `render` 会 flush effects，`useIsHydrated` 同步变 `true`，可直接断言真实内容；
  短暂 loading 门用 `findByText` 等待。
- 用 `fireEvent`（来自 `@testing-library/react`）；**未安装** `@testing-library/user-event`。

### 常见断言坑
- `getByRole('alert')` 严格模式会匹配到 Next 注入的 `__next-route-announcer__`，
  改用按文本断言（如 `getByText(/仅支持 .pptx/)`）。
- 完成信号用唯一元素（仅终态渲染的按钮），不要用可能多处出现的文案。

## E2E 运行

- 必须 `CI= pnpm test:e2e`（Trae 注入 `CI=true` 会导致端口冲突，详见 `nextjs-e2e-config` skill）。
- fixture：`e2e/fixtures/sample.pptx`（2 页带备注，用后端 python-pptx 生成）。
- E2E 断言真实后端闭环（上传 → 进度 → 下载），不是 mock。

## 已知环境波动

- `tests/integration/useVoiceSource.integration.test.ts` 依赖 Bing TTS 网络，间歇性失败是环境问题，
  不是代码缺陷——重试即可。`pnpm test:unit` 排除了它，是稳定基线。
