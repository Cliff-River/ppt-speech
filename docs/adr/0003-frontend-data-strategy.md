# ADR-0003：前端数据获取策略 —— 直连后端 + 多任务 SSE + 批量快照

- 状态：已采纳
- 日期：2026-12-03
- 决策者：产品需求评审（用户与开发对齐）
- 关联文档：`requirements.md` §8、§9、§13；ADR-0002

## 背景

前端要与 `ppt-speech-python` 后端（FastAPI，默认 `http://127.0.0.1:8000`）通信，存在三个待决策的问题：

1. **连接方式**：`lib/api/api.ts` 用相对路径，依赖 Next.js rewrites 代理，但 `next.config.ts` 未配置 rewrites、也无 `.env`，前端实际无法连后端。且若用 rewrite 代理 SSE，Next.js 可能缓冲响应导致进度不实时。
2. **列表页实时性**：后端 SSE 仅有单任务流 `GET /api/v1/tasks/{task_id}/progress`，没有覆盖多个任务的流。任务列表页要总览 N 个任务进度，原方案退化为对每个 id 每 10s 轮询 `getTask`（N+1 请求、非实时）。
3. **重试回填**：任务详情页「重试 / 再做一份」需要还原原任务的创建参数（语音、语速、翻页等），但后端 `GET /api/v1/tasks/{id}` 快照字段不含这些创建参数。

## 决策

1. **前端直连后端（不用 rewrite 代理）**：
   - 前端通过环境变量 `NEXT_PUBLIC_API_BASE_URL`（默认 `http://127.0.0.1:8000`）拼接后端绝对地址调用，包括 SSE。
   - 新增 `ppt-speech-nextjs/.env.example` 记录该变量；本地用 `.env.local`（已 gitignore）覆盖。
   - 后端开启 CORS，允许前端来源跨域访问（含 SSE 的 `text/event-stream`）。
   - 理由：浏览器直连 SSE 不会被 Next.js 缓冲，进度逐条实时到达；连接配置显式、可移植。

2. **列表页实时性 = 新增后端「多任务 SSE 流」（方案 A）**：
   - 后端新增 `GET /api/v1/tasks/progress?ids=<id1,id2,...>`：一条 SSE 连接，推送 `ids` 指定的所有任务的进度事件（事件体同 `ProgressEvent`，带 `task_id` 区分）。
   - 前端列表页首屏用**批量快照** `GET /api/v1/tasks?ids=<id1,id2,...>` 一次取回全部任务快照（在现有 `GET /api/v1/tasks` 上增加 `ids` 过滤参数），随后订阅多任务 SSE 做增量更新——**彻底去掉列表页轮询**。
   - 客户端传 `ids` 过滤（而非全量广播），流量小、与「历史靠浏览器记忆」（ADR-0002）语义一致：列表只关心本地记录的任务。

3. **重试回填 = 后端快照补创建参数字段**：
   - 后端在任务快照（`GET /api/v1/tasks/{id}` 与 `GET /api/v1/tasks?ids=` 的返回项）中补充创建参数：`voice_name`、`speech_rate`、`auto_advance`、`auto_advance_delay`、`original_filename`。
   - 前端「重试」从快照读这些字段预填创建页，精确还原；不依赖 localStorage（与「任务身份靠 URL、详情可恢复」一致，清缓存后凭 URL 仍可重试）。

## 备选方案与取舍

- **连接方式**：
  - 方案 X（被否）：`next.config.ts` rewrites 代理 `/api/*` → 后端。简单，但 SSE 可能被缓冲、且生产部署需额外配置反向代理。
  - 方案 Y（采纳）：`NEXT_PUBLIC_API_BASE_URL` 直连 + 后端 CORS。SSE 流式可靠、配置显式。

- **列表页实时性**：
  - 方案 A（采纳）：多任务 SSE + 批量快照。列表页也实时、1 条连接、无 N+1。
  - 方案 B（被否）：保留轮询但只轮询非终态任务。不改后端，但非实时（最多 10s 延迟）、请求数随进行中任务增长。

- **重试回填**：
  - 方案 P（采纳）：后端快照返回创建参数。健壮，清缓存 / 换设备凭 URL 仍可还原。
  - 方案 Q（被否）：前端存 `task_id → 配置` 到 localStorage。简单但与 ADR-0002 的「清缓存即丢历史」取舍叠加，重试也会丢，不够健壮。

## 后果

- 正面：
  - 全产品实时性统一（详情页 + 列表页都走 SSE）；列表页去掉 N+1 轮询。
  - SSE 直连不被缓冲，进度逐条实时。
  - 重试可精确还原配置，且不依赖本地缓存。
- 负面 / 代价：
  - 需后端改动（§2.9 已允许）：新增多任务 SSE 端点、给 `GET /api/v1/tasks` 加 `ids` 过滤、快照补创建参数字段、开启 CORS。后端改动须同步 `api.md` + 后端测试。
  - 前端需配置 `NEXT_PUBLIC_API_BASE_URL`（`.env.example` / `.env.local`），部署时需设置该环境变量指向后端地址。
  - 多任务 SSE 的 `ids` 列表变化（创建新任务、移除失效任务）时需重订阅，前端需正确处理连接重建与事件去重。
- 约束：
  - 无登录模型下，多任务 SSE 按客户端传的 `ids` 过滤；后端不做归属校验（与 ADR-0002 一致）。
  - 首屏快照与 SSE 增量可能短暂不一致，前端以「快照为底 + SSE 覆盖更新」合并，终态以 SSE 为准。
