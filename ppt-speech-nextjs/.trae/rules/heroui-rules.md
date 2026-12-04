---
alwaysApply: false
description: HeroUI v3 组件使用规范与已验证 API 清单。使用任何 HeroUI 组件前先查 node_modules 的类型定义，禁止凭记忆猜属性。前端用到 HeroUI 时应用。
---

# HeroUI v3 使用规范

本项目用 **HeroUI v3**（`@heroui/react` ^3.2.4），与 v2 API 差异大，**禁止凭记忆写属性**。

## 铁律：先查类型定义再写

新增/修改 HeroUI 组件前，先读对应类型定义确认属性名：

```
node_modules/@heroui/react/dist/components/<component>/index.d.ts
```

`pnpm build` 的 TS 检查会抓出错误属性，所以写完务必跑 build 验证。

## 已验证的 v3 API（本项目实测通过）

### Button
- `variant` ∈ `primary` | `secondary` | `tertiary` | `outline` | `ghost` | `danger` | `danger-soft`
- **没有** `startContent` / `endContent` / `radius` / `asChild`
- loading 态：传 `isPending`，children 用 render-prop：`{({ isPending }) => ... }`
- 支持 `isDisabled` / `size` / `fullWidth` / `className` / `onPress`

### Chip
- `variant` ∈ `primary` | `secondary` | `tertiary` | `soft`
- `color` ∈ `accent` | `default` | `success` | `warning` | `danger`
- 支持 `size="sm"`

### Spinner
- 从根 `@heroui/react` 导出。

### useIsHydrated
- 从根 `@heroui/react` 导出；服务端 + 首次客户端渲染返回 `false`，水合后 `true`。
- 用于门控 localStorage / 时区派生渲染，避免 hydration 警告（见 `nextjs-hydration-safe` skill）。

### toast
- 方法：`success` / `danger` / `info` / `warning`——**没有** `toast.error`。

### 全局 Provider
- **不需要** `HeroUIProvider`：app 和测试里组件都独立渲染，jsdom 中也能正常工作。

## 注意

- v3 是复合组件模式（如 `Select.Trigger`），旧规则里写的 v2 写法（`value` / `onChange` 替代 `selectedKey` / `onSelectionChange`）**不适用**，以 `.d.ts` 为准。
- jsdom 测试需在 `vitest.setup.ts` polyfill `window.matchMedia`（HeroUI 的 `useMediaQuery` / ToastProvider 依赖）。
