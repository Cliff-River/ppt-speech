---
alwaysApply: true
description: ppt-speech 项目前端开发通用纪律——react-hooks effect setState 模式、SSE 直连不缓冲、i18n 键碰撞、后端契约速查、外部依赖波动认知。前端开发时始终应用。
---

# 前端开发纪律（ppt-speech）

本文件汇总本项目踩过的坑，作为后续开发的硬约束。配套可复用流程见 `.trae/skills/`。

## 1. react-hooks effect 中 setState 的 lint 模式

本项目启用了严格的 `react-hooks/set-state-in-effect` 规则。在 `useEffect` 中触发 `setState`
（包括打开 SSE 连接、fetch 后回填）必须：

```ts
useEffect(() => {
  let alive = true;
  queueMicrotask(() => {
    if (alive) connect();          // connect 内部会 setState
  });
  return () => {
    alive = false;
    closeRef.current?.();
  };
}, [connect]);
```

- 用 `queueMicrotask` 包裹，避免在 effect 同步体里直接 setState。
- `alive` 守卫 + cleanup 置 `false`，防止卸载后微任务仍触发 setState 造成泄漏。
- 现有 `useTaskProgress` / `useVoiceSource` / `useTasksList` 均遵循此模式，**不要破坏**。

## 2. SSE 必须直连后端，不走 Next rewrite 代理

- 前端用 `NEXT_PUBLIC_API_BASE_URL` 拼接后端**绝对地址**调 SSE（含进度流），让浏览器直连。
- **禁止**用 `next.config.ts` rewrites 代理 `/api/*`——Next 可能缓冲 `text/event-stream`，
  导致进度一次性吐出而非逐条实时。
- 后端开 CORS 允许 `text/event-stream`，并同时允许 `localhost:3000` 与 `127.0.0.1:3000`。

## 3. i18n 键：单数 string 与复数 object 不可合并

- `progress.stage`（单数）是一个**字符串** label；对它深合并一个 object 会**静默 no-op**。
- 阶段值的 label 放在 `progress.stages.*`（**复数**）。
- `task.status.*` 是 object，可正常合并。
- 改文案时四个 locale（zh/en/fr/ja）同步，用 node 深合并 + `JSON.parse` 校验，避免破坏 JSON。

## 4. 后端契约速查

- `speech_rate` 必须是 `'+0%'` / `'-10%'` 格式，**不是** `'1.0'`，否则后端 422。
- 错误响应形状：`{"code":"not_found","detail":"..."}`。
- 健康检查：`GET /api/v1/health` → `{"status":"ok","redis":true,"version":"0.1.0"}`。
- 创建任务 multipart 字段：`file`、`voice_name`、`speech_rate`、`auto_advance`、`auto_advance_delay`。
- 快照接口（`GET /api/v1/tasks/{id}` 与 `GET /api/v1/tasks?ids=`）返回 `TaskSnapshot`，
  在 `ProgressEvent` 基础上补 `original_filename` / `voice_name` / `speech_rate` /
  `auto_advance` / `auto_advance_delay`——「重试」从快照读这些字段预填，不依赖 localStorage。
- 完整契约见 `ppt-speech-python/docs/api.md`。

## 5. 外部依赖波动 ≠ 代码缺陷

- 后端 `/api/v1/voices` 与合成需连 `speech.platform.bing.com:443`，**间歇性** 500（`voices_failed`）
  是网络环境问题，不是代码缺陷——重试即可，不要为此改代码。
- `tests/integration/` 依赖该网络，偶发失败属环境波动；`pnpm test:unit` 是稳定基线。

## 6. 运行环境注意

- 所有 `pnpm` 命令在 Trae 沙箱内会 "sandbox backend failed"，必须 `dangerouslyDisableSandbox: true`。
- `pnpm build` 前必须停掉运行中的 `next dev`（共享 `.next` 冲突），build 完再重启。
- 后台常驻服务用工具的 `run_in_background: true`，不要用 shell `&`（会随 shell 退出被杀）。
- Trae 注入 `CI=true`；跑 E2E 复用现有服务器时必须 `CI= pnpm test:e2e`（详见 `nextjs-e2e-config` skill）。

## 7. React 19：禁止在组件树里渲染 `<script>`，水合前脚本用 `useServerInsertedHTML`

- **不要**在 React 组件（含 `next/script` 的 `beforeInteractive`）里渲染 `<script>` 标签。
  React 19 在客户端导航时会重渲染组件树，遇到 `<script>` 即报错
  `Encountered a script tag while rendering React component`（左下角 Next 调试浮层出现
  "N Issue"），且该脚本在客户端不会执行——这是 React 设计行为（react#34008），
  **不是** Next bug，`suppressHydrationWarning` 也压不住。
- **正确做法**：水合前需执行的内联脚本（如主题初始化、防 FOUC）用
  `useServerInsertedHTML`（`next/navigation`）注入——脚本进入 SSR 输出流但在
  React 组件树**之外**，客户端渲染时 React 看不到它，无警告且仍在水合前执行：
  ```tsx
  "use client";
  import { useServerInsertedHTML } from "next/navigation";
  export default function ThemeScript() {
    useServerInsertedHTML(() => (
      <script id="x" dangerouslySetInnerHTML={{ __html: JS }} />
    ));
    return null;   // 组件自身不渲染任何 script
  }
  ```
- 参考实现：`components/providers/ThemeScript.tsx`。

## 8. 关联 Skills

- `.trae/skills/frontend-gate-runbook` — 交付验证门
- `.trae/skills/nextjs-hydration-safe` — hydration 安全渲染
- `.trae/skills/nextjs-e2e-config` — E2E 配置规范
- `.trae/skills/playwright-console-fallback` — 浏览器子代理故障时的 Playwright 兜底验证
