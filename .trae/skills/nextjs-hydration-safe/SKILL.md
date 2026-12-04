---
name: nextjs-hydration-safe
description: 在 Next.js App Router 中避免 hydration 不匹配。当首屏渲染依赖浏览器端状态（localStorage、时区、Intl 格式化值）时，把所有派生渲染用 useIsHydrated 门控并先渲染 loading 壳。用于页面读 localStorage 或格式化日期时间、或出现 hydration 警告时。不要用于纯服务端渲染内容。
---

# Next.js Hydration 安全渲染

## 根因

`useState` 初始化器里**同步**读 `localStorage`（或时区 / 浏览器探测值）时：
- 服务端首渲染 → 空 / 默认值
- 客户端首渲染 → 有值

两者不一致 → React hydration mismatch 警告，严重时交互失效。

同理，`Intl` / 时区相关的 `formatEta`、`formatDateTime` 在服务端与客户端可能产生不同字符串。

## 修复模式（HeroUI v3 导出 `useIsHydrated`）

在渲染任何**浏览器端派生内容**之前，先门控并返回 loading 壳：

```tsx
const isHydrated = useIsHydrated();
if (!isHydrated) return <LoadingShell />;   // 服务端 + 首次客户端都渲染这个，一致
// 之后才访问 localStorage / 格式化日期时间
```

- `useIsHydrated` 在服务端和首次客户端渲染返回 `false`，水合完成后变 `true`。
- 需要门控的典型内容：localStorage 派生的任务列表 / 近期语音、主题初始值、`formatEta` / `formatDateTime`。

## 验证

- 真实浏览器（或本仓库的 `playwright-console-fallback` 脚本）console 无含 `Hydration` 的错误。
- RTL 测试中 `render` 会 flush effects，`useIsHydrated` 同步变 `true`，可直接断言真实内容；
  若有短暂 loading 门，用 `findByText` 等待。

## 反模式

- 在 `useState(() => localStorage.getItem(...))` 后直接渲染派生内容而不门控。
- 用 `typeof window !== 'undefined'` 做条件渲染（仍会首屏不一致）。

## 本次证据

- 修复前：任务列表 / 详情页因 localStorage 与时间格式化出现 hydration 警告。
- 修复后：`TasksListPage/index` 与 `TaskDetailPage/index` 在 `!isHydrated` 时返回 loading 壳，
  真实 Chromium `hydration_warnings=0`。
