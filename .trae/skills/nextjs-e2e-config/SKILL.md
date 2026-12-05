---
name: nextjs-e2e-config
description: 为单进程 Next.js dev server 配置 Playwright E2E，规避静默配置 bug 与端口冲突。涵盖 expect.timeout 位置、webServer 数组、CI 环境处理、workers=1、CORS 与 allowedDevOrigins。用于搭建或调试 Next.js 项目的 Playwright。不要用于单测配置。
---

# Next.js + Playwright E2E 配置规范

## 1. `expect.timeout` 必须放顶层 config

```ts
// ✅ 正确（顶层）
export default defineConfig({
  expect: { timeout: 15_000 },
  // ...
});
```

放进 `use: { expect: {...} }` 会触发 `TS2769: 'expect' does not exist in type 'UseOptions'`，
且运行时被**静默忽略**（仍用默认 5000ms），导致超时断言莫名失败。

## 2. `webServer` 用数组同时起前后端

```ts
webServer: [
  { command: 'pnpm dev', url: 'http://127.0.0.1:3210', reuseExistingServer: !process.env.CI, env: {...} },
  { command: 'uv --directory ../ppt-speech-python run ppt-speech-server',
    url: `${BACKEND_URL}/api/v1/health`, reuseExistingServer: !process.env.CI, env: {...} },
],
```

## 3. `CI` 注入陷阱（Trae 特有）

Trae shell 会注入 `CI=true`。`reuseExistingServer: !process.env.CI` 在 `CI=true` 时变 `false`，
Playwright 会试图**自己起** :3210，与已运行的 dev server 端口冲突 → 报 "port already used"。

**复用现有服务器时必须**：
```bash
CI= pnpm test:e2e      # 先 unset CI，让 reuseExistingServer 生效
```

## 4. `workers: 1`

单进程 `next dev` 扛不住多 worker 并行的首次编译 / 水合，会超时。设：
```ts
workers: 1,
fullyParallel: true,
```

## 5. 连接与跨域

- 前端 `.env.local` 配 `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8210`，**直连后端**（不走 rewrite 代理，避免 SSE 缓冲）。
- `next.config.ts` 加 `allowedDevOrigins: ['127.0.0.1', 'localhost']`，否则 dev 阻断来自 `127.0.0.1` 的 `/_next/static/chunks/*.js` → 页面不水合。改完必须重启 dev。
- 后端 CORS 同时允许 `http://localhost:3210` 和 `http://127.0.0.1:3210`，否则浏览器跨域失败。

## 6. 完成信号用唯一元素

断言任务完成时，不要用 `getByText(/已完成/)`（徽章 + 文案可能多处匹配，严格模式报错）。
用**仅终态才渲染的唯一元素**（如 `result_ready` 时才出现的「下载结果」按钮）作为完成信号。

## 本次证据

- 修正上述各项后，`CI= pnpm test:e2e` 10/10 通过，含真实下载闭环（`page.waitForEvent('download')`）。
