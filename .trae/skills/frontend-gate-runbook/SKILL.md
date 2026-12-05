---
name: frontend-gate-runbook
description: 前端改动交付前的标准验证门——build/lint/test:unit/test:coverage/test:e2e 的执行顺序、前提条件与环境陷阱（沙箱、dev 与 build 共享 .next、CI 注入）。用于完成前端改动或准备交付时。不要用于纯后端改动。
---

# 前端交付验证门

前端改动完成后、宣布可交付前，按本手册跑验证门。所有命令在 Trae 中执行都需
`dangerouslyDisableSandbox: true`——沙箱会让 pnpm 命令报 "sandbox backend failed"。

## 前提

1. **停掉运行中的 dev server** 再跑 `build`：`next dev` 与 `next build` 共享 `.next` 目录，
   并发会冲突。用 `StopCommand` 停，`build` 完成后再重启。
2. Redis 与后端（:8210）已起（E2E 与 integration 测试需要）。
3. 前端 `.env.local` 已配 `NEXT_PUBLIC_API_BASE_URL`。

## 顺序

```bash
pnpm lint          # 0 error 才算过
pnpm test:unit     # 排除 integration，不依赖网络，稳定快
pnpm build         # TS 类型检查只在这里暴露（vitest 用 esbuild 不做类型检查）
pnpm test:coverage # 全量 + 覆盖率阈值，不达标即失败
CI= pnpm test:e2e  # 必须先 unset CI（见下），真实后端闭环
```

## 环境陷阱

- **`CI=` 前缀**：Trae 注入 `CI=true` 会让 Playwright 自己起服务器导致端口冲突（详见 `nextjs-e2e-config`）。
- **集成测试波动 ≠ 代码缺陷**：`tests/integration/` 依赖 Bing TTS 网络，间歇性 500 是环境问题，
  重试即可；`test:unit` 不包含它们，是稳定基线。
- **build 是唯一类型检查门**：新增 `.ts/.tsx` 后必须跑 `pnpm build` 确认无 TS 错误，
  单测通过不代表类型正确。

## 完成信号

- `lint` exit 0、`test:unit` 全过、`build` exit 0、`test:coverage` 无 threshold ERROR、
  `test:e2e` 全过 → 可交付。
- 浏览器验证另见 `playwright-console-fallback`（console 0 错误 / 0 hydration 警告）。

## 本次证据

- `pnpm lint` 0 错误；`pnpm test:unit` 247/247 通过（43 文件）；`test:coverage` 阈值达标 exit 0；
  `CI= pnpm test:e2e` 10/10；真实 Chromium console 0 错误。
