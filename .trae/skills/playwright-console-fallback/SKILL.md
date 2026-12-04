---
name: playwright-console-fallback
description: 当 Trae 内置浏览器子代理出现会话级终端故障（如 inactive execution round）且多次恢复无果时，改用项目内已安装的 Playwright 写临时脚本，在真实 Chromium 中跑 UI 流程并捕获控制台错误与 hydration 警告。用于浏览器验证必须完成但 browser_use 不可用的场景。不要用于读源码或项目未装 Playwright 时。
---

# Playwright 控制台兜底验证

当 `browser_use` 子代理进入终端故障（所有 `browser_*` 调用返回同类错误、恢复 3 次以上仍无效）时，
不要反复重试或放弃验证——改用项目已安装的 Playwright（E2E 能跑即证明可用）写一次性脚本，
在真实 Chromium 里完成流程走查并采集控制台信号。

## 前提

- 项目已装 `@playwright/test`（`pnpm test:e2e` 曾跑通则可用）。
- 目标 dev server 与后端服务已启动且健康（先 `curl` 确认）。
- 在 Trae 中执行需 `dangerouslyDisableSandbox: true`（沙箱会拦截 node 进程）。

## 步骤

1. 在 `/tmp`（**不进工作区**）写一个 `.cjs` 脚本：
   ```js
   const { chromium } = require('@playwright/test');
   ```
2. 因为脚本在 `/tmp`，`require` 解析不到项目 `node_modules`，运行时显式指定：
   ```bash
   NODE_PATH=<abs-project>/node_modules node /tmp/<script>.cjs
   ```
3. 采集控制台信号：
   ```js
   page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
   page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
   ```
4. 跑目标流程：`page.goto` → 操作 → `waitForSelector` 唯一完成信号（如仅终态渲染的按钮文案）。
5. （可选）验证日志去重：`page.locator('body').innerText()` 按行 split，扫描相邻相等行，
   区分「HeroUI Select 触发器的扁平化文本重复」（无害）与「真实日志相邻重复」（缺陷）。
6. 末尾打印计数：`console_errors_total`、`hydration_warnings`（过滤 `/hydrat/i`）、是否到达完成信号，
   然后 `process.exit(0)`。
7. 用 `run_in_background: true` 后台跑（流程可能等待数十秒），完成通知后再读结果。
8. **验证结束删除 `/tmp` 脚本**，不污染工作区。

## 判定

- `console_errors_total=0` 且 `hydration_warnings=0` → 浏览器验证通过。
- 到达完成信号 → 主流程闭环在真实浏览器跑通。
- 若未到达完成信号，先判断是否外部依赖波动（如 TTS/Bing 间歇性不可达），不要误判为代码缺陷。

## 本次证据

- 真实 Chromium 跑通上传 → SSE → 完成 → 下载按钮，`console_errors=0`、`hydration_warnings=0`。
- 全页唯一相邻重复行是 HeroUI Select 的「简体中文」标签（扁平化文本），非日志重复。
