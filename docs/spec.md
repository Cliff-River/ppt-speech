# ppt-speech 项目设计与规范（Spec）

- 版本：1.1
- 状态：已实施（首页、语音筛选与关于页改造已落地）
- 适用代码：`ppt-speech-python/`（后端）、`ppt-speech-nextjs/`（前端）

本文是项目的**设计与规范总纲**：产品范围、系统架构、接口契约摘要、前端信息架构与实现约定、
设计系统、国际化、工程纪律、测试与质量门、运行部署、验收标准。

## 0. 文档定位与权威性

| 文档 | 权威范围 | 说明 |
| --- | --- | --- |
| **`docs/spec.md`（本文）** | 设计总纲、跨端规范、工程纪律、验收标准 | 取代原 `requirements.md` 的方案性内容 |
| [`docs/adr/`](./adr/README.md) | 架构决策及其取舍、变更历史 | 决策的「为什么」，不可被本文覆盖 |
| [`ppt-speech-python/docs/api.md`](../ppt-speech-python/docs/api.md) | **API 契约唯一权威** | 字段、状态码、事件格式以它为准 |
| [`ppt-speech-python/docs/architecture.md`](../ppt-speech-python/docs/architecture.md) | 后端实现架构细节 | 数据流、并发、进度算法 |
| [`ppt-speech-python/docs/deployment.md`](../ppt-speech-python/docs/deployment.md) | 后端部署与运维 | 环境变量、Nginx、systemd |
| [`ppt-speech-python/README.md`](../ppt-speech-python/README.md) | 后端能力、CLI/库用法 | 面向使用者 |
| [`ppt-speech-nextjs/README.md`](../ppt-speech-nextjs/README.md) | 前端上手、目录、测试 | 面向开发者 |
| `.trae/rules/*.md`、`.trae/skills/*` | 开发纪律与可复用流程 | 编码时必须遵守 |

冲突处理顺序：`api.md`（契约）> ADR（已决架构）> 本文 > README。发现不一致应当修正文档，
而不是在代码里「各自为政」。

---

## 1. 产品定义

### 1.1 一句话描述

上传一份 `.pptx`，系统读取每页「备注」文字，用 Microsoft Edge TTS 合成语音并嵌入幻灯片，
按「音频时长 + 缓冲秒数」设置自动翻页，最终输出一份**自带旁白、自动推进**的演示文稿；
全过程通过 SSE 实时回传阶段、百分比与 ETA。

### 1.2 目标用户与场景

- 教师 / 讲师：批量生成网课讲解音频。
- 产品 / 运营：为演示稿快速配多语言旁白。
- 无障碍场景：为幻灯片提供语音讲解。
- 集成方：通过 REST + SSE 将配音能力接入自有系统。

### 1.3 范围

**做**：

- `.pptx` 上传、语音选择、语速调节、自动翻页开关与延迟。
- 后台异步处理 + SSE 实时进度（单任务流 / 多任务流）。
- 结果文件下载与过期清理。
- 四语言界面（zh / en / fr / ja）、明暗主题、响应式布局。
- 「我的任务」历史（浏览器本地记忆）。

**明确不做（当前阶段）**：

- 登录 / 鉴权 / 用户体系 / 多租户隔离（见 ADR-0002）。
- 语音在线试听（后端无试听接口，不做误导性 UI）。
- 在线编辑 PPT 或逐页重录。
- TTS 音频或结果文件的 Redis 缓存（Redis 只存状态）。
- 列表轮询、N+1 请求（ADR-0003 已用多任务 SSE 取代）。
- 全局状态库（Redux / Zustand）与 axios。

### 1.4 核心用户流程

```
进入应用 → /（首页：项目简介、指标与快捷入口）
        → 点「快速开始」→ /new
        → 选 .pptx + 语音 + 高级选项 → 提交
        → 自动跳转 /tasks/[id]（SSE 实时进度）
        → 完成：下载结果 / 再做一份
        → 失败：重试（用快照参数预填 /new）
        → 随时回 /tasks 查看所有本地任务
```

任务身份**由 URL 承载**（`/tasks/[id]`），刷新、重进、分享链接均可恢复。

### 1.5 术语

| 术语 | 含义 |
| --- | --- |
| 任务（Task） | 一次 `pptx` 配音处理，标识为 UUID `task_id` |
| 快照（TaskSnapshot） | 任务当前状态的完整 JSON，含创建参数 |
| 进度事件（ProgressEvent） | SSE 推送的一条进度数据 |
| 阶段（Stage） | `VALIDATING → READING_NOTES → SYNTHESIZING → EMBEDDING → SETTING_TRANSITION → SAVING → COMPLETED`（异常 `FAILED`） |
| 终态 | `COMPLETED` 或 `FAILED` |
| 本地历史 | `localStorage.ppt_speech_my_task_ids` 记录的 task_id 列表 |

---

## 2. 系统架构

### 2.1 拓扑

```
┌──────────────────────────────┐        HTTP / SSE（浏览器直连）        ┌──────────────────────────────────┐
│  浏览器                       │ ───────────────────────────────────▶ │  FastAPI 服务（默认 :8210）        │
│  Next.js 16 App Router        │ ◀─────────────────────────────────── │  server/app.py 路由 + lifespan    │
│  React 19 + Tailwind v4       │         JSON / text/event-stream      │  ├─ TaskManager（asyncio worker） │
│  HeroUI v3 + next-intl 4      │                                       │  ├─ ProgressReporter              │
└──────────────┬───────────────┘                                       │  ├─ sse.event_stream / multi      │
               │ SSR（服务端组件）                                      │  └─ cleanup_loop                 │
               │                                                       └───────────┬──────────────┬───────┘
               │                                                                   │              │
               │  浏览器本地记忆（localStorage）                                     │ HSET/PUBLISH │ 文件落盘
               │  ppt_speech_my_task_ids                                         ▼              ▼
               │  ppt_speech_create_draft                                  ┌──────────┐   ┌────────────────────┐
               │  ppt_speech_recent_voices                                 │  Redis   │   │ work_dir/{task_id}/│
               │  heroui-theme                                             │ 状态+pub │   │ input/output.pptx  │
               └───────────────────────────────────────────────────────────└──────────┘   └────────────────────┘
```

关键点：

- 前端**直连**后端（`NEXT_PUBLIC_API_BASE_URL`），**不使用** Next rewrite 代理——避免 SSE 被缓冲（ADR-0003）。
- 后端开启 CORS，默认允许 `http://localhost:3210` 与 `http://127.0.0.1:3210`，可用
  `CORS_ALLOWED_ORIGINS` 覆盖。
- Redis 存任务状态（Hash）与事件通道（pub/sub）；大文件只在磁盘，按 TTL 清理。

### 2.2 技术栈与版本

| 层 | 技术 |
| --- | --- |
| 前端框架 | Next.js 16.3.1（App Router）、React 19.2.8、TypeScript 5 |
| 样式 / 组件 | Tailwind CSS v4、HeroUI v3（`@heroui/react`、`@heroui/styles`） |
| 国际化 | next-intl 4（`zh` / `en` / `fr` / `ja`，默认 `zh`） |
| 图标 | lucide-react |
| 前端测试 | Vitest 4 + React Testing Library + `@vitest/coverage-v8` + Playwright |
| 包管理 | pnpm（仅此一种，提交 `pnpm-lock.yaml`） |
| 后端框架 | Python 3.13、FastAPI、uvicorn、redis.asyncio |
| 后端处理 | edge-tts、python-pptx、lxml、tinytag |
| 后端测试 | 标准库 `unittest` + coverage + fakeredis |
| 包管理 | uv（`uv.lock`） |

### 2.3 运行时数据流

1. **上传**：`POST /api/v1/tasks`（multipart）→ 文件落盘 `work_dir/{task_id}/` → 校验 →
   Redis 写 `task:{id}`（PENDING）与 `tasks:index` → 启动 worker → 返回 `202` + `task_id`。
2. **处理**：worker 置 PROCESSING → `process_slides(prs, config, on_progress=reporter)`，
   逐页「读备注 → TTS → 嵌入 → 设自动翻页」。
3. **进度**：`ProgressReporter` 每阶段 `HSET` 快照 + `PUBLISH` 到 `events:{id}`；
   SSE 流先回放快照，再转发实时事件。
4. **完成**：置 COMPLETED（`result_ready=true`）、设置结果 TTL、删除输入文件。
5. **下载**：`GET /api/v1/tasks/{id}/result` 返回 pptx 二进制。
6. **清理**：`cleanup_loop` 按 `RESULT_TTL_SECONDS` 与 `CLEANUP_INTERVAL_SECONDS` 删除过期文件与 Redis 键。

### 2.4 仓库目录

```
ppt-speech/
├── docs/
│   ├── spec.md                 # 本文（设计总纲）
│   └── adr/                    # 0001 信息架构 / 0002 无鉴权 / 0003 数据获取
├── ppt-speech-python/          # 后端
│   ├── docs/                   # api / architecture / deployment / testing ...
│   ├── src/ppt_speech/
│   │   ├── core/               # 零服务端依赖的核心库（config/notes/tts/embed/pipeline）
│   │   ├── cli/                # 命令行：create / voices
│   │   ├── server/             # FastAPI + Redis + SSE
│   │   └── *.py                # 兼容层（re-export）
│   └── tests/                  # unittest
├── ppt-speech-nextjs/          # 前端
│   ├── app/[locale]/           # 路由；页面专用组件在同段 _components/
│   ├── components/             # 跨页面共用组件（layout / NavigationBar / providers / ui）
│   ├── lib/                    # api / hooks / utils / types / constants
│   ├── i18n/                   # routing / request / navigation
│   ├── messages/               # zh / en / fr / ja
│   ├── e2e/                    # Playwright
│   └── tests/                  # 渲染辅助 + 集成测试
├── dev-containers/             # docker compose（Redis）
└── Makefile                    # install / dev / build / test / lint
```

### 2.5 分层与依赖规则

- **后端**：`core` 不依赖 `server` / `cli`；`server`、`cli` 依赖 `core`；根包兼容层只做重导出。
  进度通过回调注入，CLI 与服务端共用同一套编排。
- **前端**：`components` 只调用 hook；`hooks` 管副作用与状态；`utils` 放纯函数；`api` 管网络；
  `types` 集中类型；`constants` 放常量与校验。禁止组件里直写 `fetch` / `EventSource`。

---

## 3. 后端设计与规范

### 3.1 子包职责

| 模块 | 职责 |
| --- | --- |
| `core/config.py` | `PTSpeechConfig`：输入输出路径、语音、语速、自动翻页、图标偏移；`validate()` 快速失败 |
| `core/notes_reader.py` | 提取每页备注文字 |
| `core/tts_client.py` | Edge TTS 合成、语音列表、名称规范化；瞬时网络失败指数退避重试（1s→2s→4s，默认 3 次，单次上限 8s；本地写盘错误不重试） |
| `core/audio/embedder.py` | 将 MP3 嵌入幻灯片并配置自动播放（图标默认移出画布） |
| `core/audio/duration.py` | tinytag 读取音频时长，无需 ffmpeg |
| `core/slide_transition.py` | 修改 OOXML `<p:transition advTm>` 设置自动翻页 |
| `core/pipeline.py` | 顶层编排 `speak_ppt_notes` / `process_slides`，支持 `on_progress` 回调 |
| `cli/create.py`、`cli/voices.py` | `ppt-speech create` / `ppt-speech voices` |
| `server/app.py` | 路由 + lifespan（Redis fail-fast、启动清理协程） |
| `server/tasks.py` | `TaskManager`：任务创建、状态读写、后台 worker、结果路径 |
| `server/progress.py` | `ProgressReporter`：同步回调内 `ensure_future` 异步写 Redis；快照序列化 |
| `server/sse.py` | `event_stream`（单任务）与 `multi_event_stream`（多任务） |
| `server/redis_client.py` | `redis.asyncio` 单例、键命名、`ping` |
| `server/cleanup.py` | 过期任务磁盘与 Redis 清理循环 |

### 3.2 进度模型

- 阶段序列：`VALIDATING → READING_NOTES → SYNTHESIZING → EMBEDDING → SETTING_TRANSITION → SAVING → COMPLETED`；异常 → `FAILED`。
- 每页权重：`READING_NOTES=0`、`SYNTHESIZING=0.5`、`EMBEDDING=0.75`、`SETTING_TRANSITION=0.9`。
- `percent = ((idx-1) + weight) / total * 100`。
- `eta_seconds = elapsed * (100 - percent) / percent`；`percent ≤ 5` 时返回 `null`（降噪）。
- 无备注页跳过配音，不影响整体流程；音频缺失或时长解析失败仅跳过该页自动翻页。

### 3.3 任务生命周期与 Redis

- 键：`task:{task_id}`（Hash 快照）、`tasks:index`（任务索引）、`events:{task_id}`（pub/sub 频道）。
- 状态机：`PENDING → PROCESSING → COMPLETED | FAILED`，终态不可逆。
- 终态写入 `result_ready`、错误信息、更新时间，并按 TTL 保留结果。
- 并发：每任务独立 asyncio task 与独立 `work_dir/{task_id}/`，互不冲突；
  `ProgressReporter` 同步回调不阻塞 pipeline。
- SSE 断线：worker 继续执行，客户端可重连并从快照续看。

### 3.4 SSE 规范

- 响应头必须包含：`Content-Type: text/event-stream`、`Cache-Control: no-cache`、
  `X-Accel-Buffering: no`、`Connection: keep-alive`。
- 事件格式：`data: <JSON>\n\n`；心跳为注释行 `: keepalive\n\n`，默认 15s。
- 单任务流：先推一条当前 `TaskSnapshot`，随后转发 `ProgressEvent`；终态后结束。
- 多任务流：先为每个 id 推当前快照；不存在的 id 推 `{"status":"FAILED","error":"not found"}`；
  所有任务终态后结束；缺少 `ids` → `400 missing_ids`。
- **路由注册顺序**：`/api/v1/tasks/progress` 必须早于 `/api/v1/tasks/{task_id}`，否则静态段被路径参数吞掉。
- 代理层：Nginx 必须 `proxy_buffering off`（服务端已加 `X-Accel-Buffering: no`，但不能替代代理配置）。

### 3.5 后端配置（环境变量）

代码默认值（`server/config.py`）为准：

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `REDIS_HOST` | `localhost` | Redis 地址 |
| `REDIS_PORT` | `6379` | Redis 端口 |
| `REDIS_DB` | `0` | Redis 库 |
| `HOST` | `0.0.0.0` | 监听地址 |
| `PORT` | `8210` | 监听端口 |
| `WORK_DIR` | 系统临时目录 `ppt_speech_server` | 任务工作目录 |
| `MAX_UPLOAD_MB` | `100` | 上传上限（MB） |
| `RESULT_TTL_SECONDS` | `3600` | 终态结果保留秒数 |
| `SSE_HEARTBEAT_SECONDS` | `15` | 心跳间隔 |
| `CLEANUP_INTERVAL_SECONDS` | `300` | 清理扫描间隔 |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3210,http://127.0.0.1:3210` | 允许的前端来源（逗号分隔） |

### 3.6 错误处理

- 统一错误体：`{"code": "<错误码>", "detail": "<说明>"}`。
- 启动时 Redis 不可达 → **fail-fast** 拒绝启动。
- 处理异常 → worker 捕获，置 `FAILED` + 记录 traceback + 发终态事件 + 删输入。
- 任务不存在 / 过期 → `404 not_found`；`/progress` 对不存在任务发一条 FAILED 后关闭。
- 下载错误：`409 not_ready`、`410 expired`、`404 failed` / `not_found`。

### 3.7 后端编码规范

- 模块顶部三引号说明职责；公共函数用 Google 风格 docstring（`Args` / `Returns` / `Raises`）。
- 类型注解齐全，`from __future__ import annotations`。
- 核心库不引入 fastapi / redis；服务端逻辑隔离在 `server/`。
- 依赖用 uv 管理；测试用 `unittest`，TTS / Redis / 文件保存通过 mock / fakeredis 隔离，
  保证离线可跑。

---

## 4. API 契约（摘要）

> 完整字段与状态码以 [`api.md`](../ppt-speech-python/docs/api.md) 为唯一权威，本节只做索引。

### 4.1 端点

| 方法 | 路径 | 说明 | 成功码 |
| --- | --- | --- | --- |
| POST | `/api/v1/tasks` | 上传 pptx 创建任务 | 202 |
| GET | `/api/v1/tasks/{id}/progress` | 单任务 SSE | 200 |
| GET | `/api/v1/tasks/{id}` | 任务快照（含创建参数） | 200 |
| GET | `/api/v1/tasks/{id}/result` | 下载结果 pptx | 200 |
| GET | `/api/v1/tasks?ids=` | 批量快照（不存在 id 静默忽略） | 200 |
| GET | `/api/v1/tasks/progress?ids=` | 多任务 SSE | 200 |
| GET | `/api/v1/health` | 健康检查（含 Redis） | 200 / 503 |
| GET | `/api/v1/voices` | Edge TTS 语音列表 | 200 / 502 / 500 |
| POST | `/api/v1/voices/preview` | 短文本试听，返回 Base64 音频与词时间戳 | 200 / 400 / 422 / 502 / 500 |

### 4.2 创建任务字段

| 字段 | 类型 | 必填 | 默认 | 约束 |
| --- | --- | --- | --- | --- |
| `file` | file | 是 | — | `.pptx`，非空，≤ `MAX_UPLOAD_MB` |
| `voice_name` | string | 否 | `zh-CN-XiaoxiaoNeural` | 匹配 `语言-地区-名称Neural` |
| `speech_rate` | string | 否 | `+0%` | **必须** `[+-]数字%`，如 `-10%`、`+0%` |
| `auto_advance` | string | 否 | `true` | `true`/`false` |
| `auto_advance_delay` | string | 否 | `2.0` | ≥ 0 的数字 |

### 4.3 快照与类型

`TaskSnapshot` = `ProgressEvent` + `original_filename` / `voice_name` / `speech_rate` /
`auto_advance` / `auto_advance_delay`。前端类型定义见
[`lib/types/task.ts`](../ppt-speech-nextjs/lib/types/task.ts)。

- 快照接口与 SSE 首事件返回 `TaskSnapshot`（字段为 JSON 原生类型）。
- 后续 SSE 增量事件只保证 `ProgressEvent`，不保证携带创建参数。
- 「重试 / 再做一份」必须从快照读创建参数，不依赖 localStorage。

### 4.4 前端使用约束

- 列表页只用 `GET /api/v1/tasks?ids=` 批量快照；**不使用**无 `ids` 的全量列表（会看到他人任务，ADR-0002）。
- `EventSource` 只支持 GET、无自定义 header；进度接口 GET 无鉴权，可直接使用。
- 终态后停止订阅；`ids` 变化重订阅；组件卸载必须关闭连接。

---

## 5. 前端设计

### 5.1 信息架构与路由

| 路径 | 页面 | 职责 |
| --- | --- | --- |
| `/[locale]` | 首页（默认落地页） | 项目简介、关键指标、快速开始与关于页入口 |
| `/[locale]/new` | 创建任务 | 上传 + 选音 + 高级选项 + 提交 |
| `/[locale]/tasks` | 任务列表 | 本地任务总览、多任务 SSE 迷你进度 |
| `/[locale]/tasks/[id]` | 任务详情 | 单任务 SSE 实时进度 + 下载 / 重试 |
| `/[locale]/about` | 关于页 | 项目定位、功能、流程、技术栈、隐私与开源信息 |

- 路由位于 `app/[locale]/`，由 next-intl 的 `proxy.ts`（matcher 排除 `/api`、`/_next`、含点路径）处理 locale。
- 所有内部链接使用 `@/i18n/navigation` 的 `Link` / `useRouter`，语言切换保持当前路由。
- 详情页路由段含 Next.js 原生约定文件：
  - `loading.tsx`：连接中骨架（Suspense 边界）
  - `error.tsx`：页面错误兜底 + `reset`
  - `not-found.tsx`：任务不存在
- 详情页 `page.tsx` 是**服务端组件**：首屏 `getTask(id)`，404 → `notFound()`，其他错误抛出交给 `error.tsx`；
  成功则把快照作为 `initialEvent` 传给客户端详情组件。

### 5.2 布局

- **桌面端**：固定左侧边栏（宽 260px，`lg` 起显示）+ 顶部工具条（高 64px，玻璃拟态）+ 主内容区（`max-w-7xl`）。
- **移动端**：侧边栏收起，顶部汉堡按钮打开左侧 Drawer；Drawer 以 `pathname` 为 key，路由变化自动关闭。
- 侧边栏：品牌 Logo + 导航项（首页 / 创建任务 / 任务列表），当前项高亮（主色浅底 + 左侧 3px 竖条）；「关于」不进入侧边栏。
- 顶部工具条：页面标题/副标题、语言选择、主题切换、GitHub、移动端菜单；右侧提供「关于」入口，位于 `/about` 时标记 `aria-current="page"`。
- `AppShell.deriveTitleKey` 精确识别 `/`、`/about`、`/tasks` 与 `/tasks/`；首页和关于页不显示副标题。
- `AppShell` 负责挂载全局 `ToastProvider`，命令式 `toast.*` 在此渲染。

### 5.3 页面规格

#### `/` 首页

- 默认落地页，不再重定向到 `/tasks`；页面不承担任务操作。
- 结构：Hero（标题、简介、快速开始 / 了解更多）→ 四项指标 → 空态引导。
- 指标来源：历史任务数来自本地 task ids，进行中数来自 `useTasksList(ids)` 的非终态任务，可用语音与多语言语音数来自 `useVoiceSource()`。
- 语音请求失败时数值显示 `—` 并提供重试；加载中显示占位。localStorage 派生值必须经 `useIsHydrated()` 门控。
- 指标网格：`<640px` 单列、`≥640px` 两列、`≥1280px` 四列。
- `TopBar` 已渲染页面唯一 `h1`，首页 Hero 标题使用 `h2`；页面不出现「概览 / Overview」字样。

#### `/about` 关于页

- 静态文案页，无数据请求；入口仅限首页「了解更多」与顶栏「关于」，侧边栏不增加入口。
- 内容分区：项目定位、解决的问题、核心功能、使用流程、技术栈、隐私与数据、开源与致谢。
- CTA：「查看源码」在新窗口打开并带 `rel="noopener noreferrer"`；「立即开始」跳 `/new`。
- 页面主体使用 `h2`，`h1` 由顶栏提供；只描述已实现能力，不承诺账号、云存储或批量多语音任务。

#### `/new` 创建任务

- 表单分区：上传 PPTX → 语音选择 → 高级选项 → 提交。
- 上传校验：扩展名 `.pptx`（MIME 兜底）、≤ 100MB、非空；错误行内提示。
- 页面容器 `max-w-4xl`，外层 `AppShell` 仍为 `max-w-7xl`。
- 上传区：渐变虚线容器、渐变图标块、hover / 键盘聚焦 / 拖拽态、已选文件卡与禁用态；样式集中在 `.upload-zone` / `.upload-icon`，颜色由主题 token 派生。
- 语音选择：
  - 复用 `useVoiceSource` + `useVoicesList`；筛选维度：关键字 / 性别 / 语言 / 地区 / 风格 / 仅多语言，条件之间为 AND。
  - 下拉触发器显示「维度：值」，未选时显示「维度：不限」；语言显示名与选项一致。
  - 语言按 `zh / en / fr / ja` 置顶，其余字母序；置顶语言使用母语显示名，不参与 i18n。
  - 地区由 `splitLocale(Locale)` 派生，兼容 `zh-CN-liaoning`、`zh-CN-shaanxi`、`iu-Latn-CA`；只展示区域码并按字母序排序。
  - 多语言判定优先读 `Voice.Multilingual`，字段缺失时回退匹配 `ShortName` 中的 `Multilingual`；列表项显示多语言 Chip。
  - 筛选项采用级联派生：每个维度应用其余全部条件后计算可选值，自身维度豁免，避免出现选了即无结果的选项。
  - 默认 `zh-CN-XiaoxiaoNeural`，不存在则取列表第一条。
  - 最近使用最多 5 个（localStorage），点击快速选中。
  - 语音数百条，列表按 `VOICE_LIST_PAGE_SIZE = 50` 分批展示。
- 语音试听：
  - 位于筛选面板之前（「最近使用」之后、筛选与列表分栏容器之上），提供试听文本框与播放按钮，使用当前语音和语速调用 `POST /api/v1/voices/preview` 并直接播放 MP3。
  - 示例文本按语音 `Locale` 的主语言匹配中 / 英 / 法 / 日 / 德 / 西 / 韩 / 俄翻译，其他语言回退英文；用户可编辑，最多 500 字符。
  - 未选语音、文本仅含空白或语速非法时禁用；生成中展示生成状态，播放中可停止。
  - 播放中文本框灰显为只读面板：已朗读片段变浅、当前词高亮块，按后端返回的词时间轴逐词推进（英文按单词、中文按 Edge 词单元），`requestAnimationFrame` 读取 `currentTime` 并用单调指针推进，词索引变化时才重渲染。
  - 无词边界（`boundary: "none"`）、切词无法对齐原文时降级为 `currentTime / duration` 字符比例推进；文本中的空白与标点始终原样保留。
  - 同一 `text + voice + speech_rate` 重复试听复用已合成的 Blob 与词表，不重复请求后端。
  - 停止、播放结束或离开页面时停止帧循环并复位光标；切换语音时重置为该语音语言的示例文本，切换语音或离开页面时停止旧音频、中止请求并释放对象 URL。
- 响应式：`≥768px` 语音区为左 280px 筛选 + 右列表，`≥1024px` 左栏吸顶；`<768px` 上下堆叠。筛选控件始终两列，列表宽屏随视口限高、窄屏独立滚动。
- 高级选项：
  - 语速预设 `-20% / -10% / +0% / +10% / +20%`，支持自定义，正则 `^[+-]?\d+%$`。
  - `auto_advance` 开关，默认开；`auto_advance_delay` 范围 0–10 秒、步长 0.5，默认 2.0。
- 提交：
  - multipart 字段：`file`、`voice_name`、`speech_rate`、`auto_advance`、`auto_advance_delay`。
  - 成功 → 写 `ppt_speech_my_task_ids`、记录最近语音、清空草稿、`router.push(/tasks/{id})`。
  - 失败 → Toast（i18n + 后端 `detail`），留在本页。
- 配置实时写入 `ppt_speech_create_draft`，刷新/重试可回填。

#### `/tasks` 任务列表

- 数据源：`useMyTaskIds()` 取本地 ids → `getTasksSnapshot(ids)` 首屏 → 多任务 SSE 增量。
- 只对**非终态**任务建立 SSE；`ids` 变化（新建 / 移除）自动重拉快照并重订阅。
- 事件按 `task_id` 合并：`{...旧快照, ...新事件}`，保留创建参数。
- 排序：按 `timestamp` 倒序；布局：`lg` 两列卡片网格，移动端单列。
- 行/卡片内容：文件名、状态 Chip、阶段、迷你进度、页数、时间、操作（查看 / 下载 / 重试 / 移除）。
- 批量快照中缺失的 id → 「已失效」卡片，可一键移除本地记录，不影响其他任务。
- 「刷新」= 重拉批量快照 + 重订阅（兜底一致性）。
- 空态：插画式图标 + 「还没有任务」+ 主按钮跳 `/new`。
- **禁止轮询**：Network 面板应只有 1 次批量快照 + 1 条 SSE。

#### `/tasks/[id]` 任务详情

- 首屏由服务端快照回填，客户端 `useTaskProgress` 订阅单任务 SSE。
- 展示：文件名、语音、创建时间、状态 Chip、百分比进度条、阶段、页数、ETA。
- 阶段 Steps：已完成打勾、当前高亮、未开始置灰。
- 日志流：等宽字体、自动滚底、最多保留 500 条、相邻重复消息去重。
- 断线（非终态）：提示条 + 「重新连接」——先 `getTask` 回填快照，再重连 SSE。
- 完成（`result_ready`）：结果卡 + 「下载结果」；下载错误映射 409→未就绪、410→已过期、404→未就绪。
- 失败：错误卡（`error`）+ 「重试」——把快照创建参数写入草稿后跳 `/new`，**不自动重提**。
- 时间 / ETA 等 `Intl` 派生文本在水合后才渲染（`useIsHydrated` 门控）。

### 5.4 数据获取策略（ADR-0003，方案 A）

| 场景 | 首屏 | 实时更新 | 禁止 |
| --- | --- | --- | --- |
| 列表 `/tasks` | `GET /api/v1/tasks?ids=` 批量快照 | 一条 `GET /api/v1/tasks/progress?ids=` 多任务 SSE | 轮询、逐条 `getTask`、无 `ids` 全量列表 |
| 详情 `/tasks/[id]` | 服务端 `getTask(id)` 快照 | 一条单任务 SSE | 轮询 |
| 创建 `/new` | 语音列表 `GET /api/v1/voices` | — | — |
| 首页 `/` | 本地 ids + 语音列表 | 有活跃任务时复用了列表的多任务 SSE | 无 ids 时不请求任务、不建 SSE |

语音列表在客户端进程内缓存 5 分钟，首页与新建页共享成功结果和在途 Promise；用户主动重试使用 `fetchVoices({ force: true })` 绕过缓存，失败结果不缓存。

试听只由用户点击显式触发，前端直连 `POST /api/v1/voices/preview` 获取 Base64 音频与词时间戳，不经过 Next rewrite、不创建任务或 SSE 连接；试听结果按「文本 + 语音 + 语速」在组件内复用，不写入持久化缓存。

合并原则：**快照为底，SSE 覆盖更新**；终态以 SSE 为准；首屏与增量短暂不一致可接受。

SSE 实现要点：

- URL 用 `API_BASE_URL` 拼**绝对地址**，浏览器直连后端。
- `parseProgressEvent(raw)` 纯函数解析，单/多任务流共用；非法 JSON 或缺 `task_id` 返回 `null`。
- `EventSource` 不可用（SSR / 测试）时安全降级为空订阅。
- 订阅必须返回 `close()`；调用方在卸载、重订阅、终态后关闭。

### 5.5 状态与持久化

| 存储键 | 内容 | 写入方 |
| --- | --- | --- |
| `ppt_speech_my_task_ids` | 本浏览器创建过的 task_id（最新在前） | 创建成功、移除失效任务 |
| `ppt_speech_create_draft` | 创建页配置草稿（语音 / 语速 / 翻页 / 延迟） | 创建页实时写入、失败重试预填、提交成功清空 |
| `ppt_speech_recent_voices` | 最近使用的语音 ShortName（≤ 5） | 提交成功 |
| `heroui-theme` | HeroUI 主题（light / dark / system） | 主题切换与 ThemeScript |

约束：

- **不存 current_task**：任务身份由 URL 承载。
- 读取 localStorage 的渲染必须先过 `useIsHydrated()`，水合前渲染稳定 loading 壳。
- 清缓存 / 换设备会丢「我的历史」，但任务仍在后端，凭 URL 可访问。

### 5.6 Hooks 清单

| Hook | 职责 |
| --- | --- |
| `useVoiceSource` | 拉取 Edge TTS 语音列表（loading / error / 强制重试） |
| `useVoicesList` | 多条件筛选与级联选项（关键字 / 性别 / 语言 / 地区 / 风格 / 仅多语言） |
| `useRecentVoices` | 最近使用语音读写 |
| `useCreateTask` | 提交任务（submitting / error） |
| `useCreateFormDraft` | 创建页草稿持久化与回填 |
| `useMyTaskIds` | 本地任务 id 列表读写 |
| `useTasksList(ids)` | 批量快照 + 多任务 SSE + 失效 id + refresh |
| `useTaskProgress(taskId, initial)` | 单任务 SSE、日志、connected、reconnect（先快照后重连） |
| `useTaskResult(taskId)` | 触发下载并映射 409 / 410 / 404 错误 |
| `useTheme` | 复用 HeroUI `useTheme`，提供 `toggle` |
| `useHealth` | 健康检查（服务状态点） |

### 5.7 组件清单

```
app/[locale]/
├── page.tsx                  # 首页
├── _components/StatCard.tsx  # 首页指标卡
├── about/page.tsx            # 关于页（静态内容）
├── new/                      # 创建页：page + _components
├── tasks/_components/        # 列表页专用：index / TaskCard
└── tasks/[id]/_components/   # 详情页专用：index / StageSteps / LogStream

components/                   # 跨页面共用
├── layout/                   # AppShell / Sidebar / TopBar
├── NavigationBar/            # Logo / LanguageSelector / GitHubLink / ThemeToggle
├── providers/                # ThemeScript
└── ui/                       # 通用展示组件（TaskStatusBadge）
```

约定：

- 页面专用组件放在该路由段的 `_components/` 下（下划线前缀 = 私有目录，不参与路由）。
- 仅被多个页面或全局布局使用的组件才放 `components/`（如 `TaskStatusBadge` 同时被列表页与详情页使用）。
- 容器组件（`index.tsx`）只做组合与状态聚合；展示子组件不直接访问网络；
  页面专用组件内部用相对导入，跨目录共用组件用 `@/components/*`。

### 5.8 API 层与类型

| 文件 | 导出 |
| --- | --- |
| `lib/api/api.ts` | `API_BASE_URL`、`request<T>()`（统一错误、网络异常 → `network_error`） |
| `lib/api/voice.api.ts` | `fetchVoices(options?: RequestInit & { force?: boolean })`、5 分钟客户端缓存 |
| `lib/api/task.api.ts` | `createTask`、`getTask`、`getTasksSnapshot`、`getResultDownloadUrl`、`fetchHealth` |
| `lib/api/progress.sse.ts` | `parseProgressEvent`、`subscribeProgress`、`subscribeTasksProgress` |
| `lib/types/task.ts` | `TaskStatus`、`TaskStage`、`ProgressEvent`、`TaskSnapshot`、`isTerminalStatus` |
| `lib/types/voice.ts` | `Voice`、`VoiceFilters`、`ApiError` |

`API_BASE_URL` 解析规则：取 `NEXT_PUBLIC_API_BASE_URL`，去尾部斜杠；未设置回退
`http://127.0.0.1:8210`（禁止回退为空串导致请求打到前端自身）。

---

## 6. 设计系统

### 6.1 颜色与 Token

- **优先使用 HeroUI v3 已注册语义色**：`background` / `foreground` / `content1` / `default-*` /
  `primary` / `success` / `warning` / `danger` 等，随主题自动切换。
- 项目仅在 `globals.css` 补充 HeroUI 未提供的品牌色，**不重复定义** HeroUI 变量，避免「双重变量」：

| Token | 亮色 | 暗色 | 用途 |
| --- | --- | --- | --- |
| `--app-primary` | `#6366f1` | `#818cf8` | 主按钮、选中态、当前导航项 |
| `--app-accent` | `#8b5cf6` | `#a78bfa` | 渐变、高亮点缀 |
| `--app-sidebar` | `#ffffff` | `#111113` | 侧边栏底色 |
| `--app-muted-foreground` | `#71717a` | `#a1a1aa` | 次要文字 |

映射：`--color-primary` / `--color-accent` / `--color-sidebar` / `--color-muted-foreground`。

### 6.2 字体与排版

- 主字体 Geist Sans（`--font-sans`），等宽 Geist Mono（`--font-mono`），用于任务 ID、百分比、日志。
- 标题 `font-semibold tracking-tight`；正文 `text-sm` / `text-base`；次要文本 `text-default-500`。

### 6.3 形状与间距

- 卡片 `rounded-2xl` + `border border-default-200` + `bg-content1`；按钮/输入 `rounded-lg`~`rounded-xl`。
- 主内容 `max-w-7xl`，横向 `px-4 sm:px-6 lg:px-8`，纵向 `pt-6 pb-16`。
- 亮色卡片可带轻阴影；暗色以描边为主。

### 6.4 动效

- 统一缓动 `cubic-bezier(0.4, 0, 0.2, 1)`，时长 150–300ms。
- 工具类：`.glass`、`.card-hover`、`.text-gradient`、`.animate-fade-in`、`.animate-pulse-ring`、`.sidebar-active`。
- 上传与首页：`.upload-zone` / `.upload-icon` 提供品牌渐变与状态反馈；`.btn-primary` / `.btn-ghost` 为首页和关于页 CTA；首页装饰与动效须服从 `prefers-reduced-motion`。
- `@media (prefers-reduced-motion: reduce)` 下将动画/过渡降至近 0 并关闭平滑滚动。

### 6.5 主题机制

- 使用 HeroUI v3 `useTheme`（存储键 `heroui-theme`，支持 system），项目 `useTheme` 只补 `toggle`。
- 防 FOUC：`ThemeScript` 在水合前把 `light/dark` class 与 `data-theme` 写到 `<html>`。
- **React 19 约束**：`ThemeScript` 必须用 `useServerInsertedHTML` 注入，组件自身 `return null`；
  禁止在组件树中渲染 `<script>`（含 `next/script` 的 `beforeInteractive`）。
- `<html>` 需 `suppressHydrationWarning`（脚本在水合前修改属性）。
- `globals.css` 使用 `scroll-behavior: smooth` 时，`<html>` 必须加 `data-scroll-behavior="smooth"`，
  否则 Next.js 会警告。

### 6.6 无障碍

- 图标按钮必须 `aria-label`；纯装饰图标 `aria-hidden="true"`。
- 键盘可达：焦点环 `focus-visible:ring-*`；Drawer / 选择器使用 HeroUI 原生可访问实现。
- 颜色对比度满足正文可读；状态不只靠颜色，配文字/Chip。
- 尊重 `prefers-reduced-motion`。

---

## 7. 国际化（i18n）

- 语言：`zh`（默认）、`en`、`fr`、`ja`；启用 locale 自动检测（Cookie `NEXT_LOCALE` → `Accept-Language`）。
- 路由：`app/[locale]/` + `proxy.ts`（next-intl middleware）。方案与取舍见 [ADR-0004](./adr/0004-internationalization.md)。
- 文案按域组织在 `messages/{locale}.json`，主要命名空间：`app`、`nav`、`pages`、`common`、
  `upload`、`voice`、`options`、`task`、`taskList`、`taskDetail`、`progress`、`error`、`home`、`about`。
- 阶段 / 状态文案通过纯映射表（`lib/utils/taskMeta.ts`）指向 i18n key：
  - `task.status.*`（object）
  - `progress.stages.*`（**复数**，object）
- **硬约束**：
  1. `progress.stage`（单数）是字符串 label，不能对它深合并 object（会静默 no-op）。
  2. 四个 locale 必须同步新增 key；用深合并 + `JSON.parse` 校验，避免破坏 JSON。
  3. 所有内部链接用 `@/i18n/navigation`，不要直接用 `next/link` 指向站内路径。

---

## 8. 前端工程规范

### 8.1 文件与分层

- 单个 `.ts` / `.tsx`（不含测试）原则上 **≤ 300 行**，超限立即拆分。
- 页面容器只做组合与状态聚合；超过约 80 行 JSX 或 3 个以上独立视觉区块即拆子组件。
- 纯逻辑（映射、校验、解析、格式化）→ `lib/utils/`；副作用与状态 → `lib/hooks/`；
  网络 → `lib/api/`；类型 → `lib/types/`；常量 → `lib/constants/`。
- `lib/api/` 每个文件对应一个资源域；组件目录 PascalCase，`index.tsx` 做桶导出。
- 页面级内容（Hero、区块组合、状态聚合）直接写在路由的 `page.tsx`；`_components/` 只放该路由专用的子组件
  （PascalCase 单文件），**不再**用 `_components/index.tsx` 充当页面容器；跨路由复用的组件放 `components/`
  （如 `components/layout`、`components/ui`、`components/providers`）。

### 8.2 React / Next.js 硬约束

1. **effect 内 setState**：本项目启用 `react-hooks/set-state-in-effect`。在 `useEffect` 中连接 SSE、
   fetch 后回填等必须：

   ```ts
   useEffect(() => {
     let alive = true;
     queueMicrotask(() => {
       if (alive) connect();
     });
     return () => {
       alive = false;
       closeRef.current?.();
     };
   }, [connect]);
   ```

   不要破坏 `useTaskProgress` / `useTasksList` / `useVoiceSource` 的既有模式。

2. **Hydration 安全**：任何依赖 localStorage、`navigator.language`、`toLocaleString()` 的渲染，
   必须先 `useIsHydrated()` 门控，水合前渲染与服务端一致的 loading 壳。
   涉及 `/new`、`/tasks`、`/tasks/[id]`、`ThemeToggle`、`TaskCard`。

3. **禁止在组件树渲染 `<script>`**：React 19 在客户端导航重渲染时会报
   `Encountered a script tag while rendering React component`（react#34008），
   `suppressHydrationWarning` 压不住。统一用 `useServerInsertedHTML`。

4. **scroll-behavior**：`html { scroll-behavior: smooth }` 必须配 `data-scroll-behavior="smooth"`。

5. **SSE 不走代理**：使用 `NEXT_PUBLIC_API_BASE_URL` 绝对地址；不得在 `next.config.ts` 配置
   `/api/*` rewrite（会缓冲 `text/event-stream`）。

6. **开发来源**：`next.config.ts` 的 `allowedDevOrigins` 包含 `localhost` 与 `127.0.0.1`，
   否则用 `127.0.0.1:3210` 打开时 JS 块被拦截、无法 hydrate。

7. **i18n Link**：站内导航一律用 `@/i18n/navigation`。

### 8.3 HeroUI v3 使用规范

- v3 为复合组件 API（如 `Drawer` + `DrawerTrigger` / `DrawerContent` / `DrawerBody`），
  与 v2 差异大；使用前查 `@heroui/react` 类型定义，禁止凭记忆猜属性。
- 主题与色板直接用 HeroUI 语义 token；自定义色只在 `globals.css` 的 `--app-*` 补充。
- Toast 用 HeroUI 的 `toast.*` + `ToastProvider`，不额外引入通知库。
- HeroUI 无法满足的视觉细节，用原生 HTML + Tailwind 补（如拖拽上传区）。

### 8.4 依赖与包管理

- 仅 pnpm：`pnpm add` / `pnpm add -D`；提交 `pnpm-lock.yaml`；CI 用 `--frozen-lockfile`。
- 不引入 axios（复用 `request`）、不引入 Redux/Zustand（React state + URL + localStorage 足够）。
- 不引入与 Next 16 / React 19 / Tailwind v4 不兼容的过时库。
- 新增依赖须评估：能否用现有依赖或原生实现替代、是否显著增大产物体积、维护是否活跃。

---

## 9. 测试与质量门

### 9.1 前端命令

| 目的 | 命令 | 说明 |
| --- | --- | --- |
| 类型/构建 | `pnpm build` | 无 TS 错误 |
| 代码规范 | `pnpm lint` | ESLint |
| 单测 | `pnpm test:unit` | 排除 `tests/integration/**`，无需外部服务 |
| 全量单测 | `pnpm test:run` | 含集成测试 |
| 覆盖率 | `pnpm test:coverage` | 不达阈值即失败 |
| 集成 | `pnpm test:integration` | 需后端运行 |
| E2E | `pnpm test:e2e` | Playwright，真实前后端 |

### 9.2 覆盖率阈值（`vitest.config.mts`）

| 目录 | lines / statements / branches / functions |
| --- | --- |
| `lib/api/**`、`lib/utils/**`、`lib/types/**` | ≥ 90% |
| `lib/hooks/**` | ≥ 80% |
| `components/**` | ≥ 70% |

覆盖范围 `include: lib/** + components/**`；排除 `.next`、`e2e`、`tests/integration`、`*.config.*`、`coverage`。
不为凑数写无意义断言；浏览器渲染、SSE 长连接、下载、响应式归 E2E / 浏览器验证。

### 9.3 后端测试

```bash
uv run --extra test coverage run -m unittest discover -s tests -v
uv run coverage report -m
```

测试不依赖真实网络与真实 Redis（TTS / PPT 保存 / Redis 用 mock / fakeredis 隔离）。

### 9.4 E2E 规范

- `playwright.config.ts` 配 `webServer` 数组：真实前端（:3210）+ 真实后端（:8210，需 Redis）。
- `workers: 1`（dev 单进程，串行稳定）；`expect.timeout: 15_000`（dev 首屏编译慢）。
- `reuseExistingServer: !process.env.CI`。
- Trae 注入 `CI=true` 会让 Playwright 自行拉起 :3210 与现有 dev 冲突；
  复用现有服务器时用 `CI= pnpm test:e2e`。
- 覆盖：默认渲染首页、首页→关于页、创建页校验、提交→详情→下载、列表→详情、语言切换、主题切换。

### 9.5 交付门（顺序执行）

1. `pnpm lint` → 2. `pnpm test:unit` → 3. `pnpm test:coverage` → 4. `pnpm build`
   → 5. `pnpm test:e2e`（需前后端 + Redis）→ 6. 真实浏览器走查（无 console 错误、无 hydration 警告）。

环境注意：

- 本项目所有 `pnpm` 命令在 Trae 沙箱内会报 "sandbox backend failed"，需关闭沙箱执行。
- `pnpm build` 前必须停掉运行中的 `next dev`（共享 `.next` 冲突），build 完再重启。
- 后台常驻服务用工具的 `run_in_background`，不要用 shell `&`。

### 9.6 浏览器验证清单

1. 默认进入 `/`，首页 Hero、四项指标与空态引导正确；侧边栏「首页」高亮。
2. 首页「了解更多」与顶栏「关于」均可进入 `/about`；关于页无侧边栏入口，源码链接新窗口打开。
3. 侧边栏当前项高亮；主题切换无闪烁；语言切换保持当前路由（四种语言）。
4. `/new`：拖拽/点击上传、非 pptx / 超大 / 空文件校验；语音筛选维度、语言置顶、地区码、仅多语言与级联选项正确；768 / 1024px 分栏与吸顶正常。
5. 主流程：提交 → 跳转详情 → 阶段/百分比/页数/日志/ETA 实时更新 → 下载结果。
6. `/tasks`：多任务 SSE 实时微动（Network 仅 1 条 SSE + 1 次快照，无轮询）→ 点击进详情。
7. 异常：SSE 断线重连、409/410/404 下载提示、任务不存在走 `not-found.tsx`。
8. 响应式：PC / 平板 / 手机三档；移动端抽屉可用，无横向溢出。
9. 无控制台报错、无 hydration 警告、无未捕获异常。

---

## 10. 运行、配置与部署

### 10.1 本地启动

```bash
# 推荐：仓库根，一键起 Redis 容器 + 后端 + 前端
make dev

# 或分开
make dev-backend      # uv run ppt-speech-server（:8210）
make dev-frontend     # pnpm dev（:3210）
```

`make dev` 自动注入 `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8210`、`PORT`、
`REDIS_HOST` / `REDIS_PORT`。前提：Redis（默认 `127.0.0.1:6379`）可用。

单独启动前端时，`.env.local` 配置：

```bash
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8210
```

### 10.2 生产构建与启动

```bash
make build          # uv build + next build
make start          # 后端 + 前端生产服务器
```

### 10.3 前端环境变量

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | `http://127.0.0.1:8210` | 后端基地址（含 SSE 直连）；生产必须显式设置 |

`.env.example` 已提交；`.env.local` 已 gitignore。

### 10.4 部署要点

- **SSE**：Nginx 必须 `proxy_buffering off`、`proxy_cache off`、`proxy_read_timeout` 足够长；
  上传大小 `client_max_body_size` 与 `MAX_UPLOAD_MB` 对齐。
- **Redis**：生产应配置密码与内网访问；当前代码默认无密码（已知风险）。
- **磁盘**：`WORK_DIR` 单独挂载；按 `RESULT_TTL_SECONDS` 清理。
- **CORS**：生产用 `CORS_ALLOWED_ORIGINS` 配成实际前端域名。
- **健康检查**：`GET /api/v1/health` 可作探针（Redis 异常返回 503）。

---

## 11. 安全与隐私

- **无鉴权是明确取舍**（ADR-0002）：任何拿到 `task_id` 的人都能查看/下载该任务；
  UUID 只提供「弱隐藏」，不是安全边界。
- `task_id` 不出现在日志以外的公开索引；前端只展示本地记录的任务。
- 上传限制：扩展名、非空、大小上限；文件名仅用于展示与落盘，不拼接执行。
- CORS 白名单限制来源；`allow_credentials=False`。
- 结果文件按 TTL 清理，降低长期暴露面。
- 前端唯一的 `dangerouslySetInnerHTML` 是 `ThemeScript` 的常量脚本；禁止把用户内容注入 HTML。

---

## 12. 可观测性与运维

- 健康检查返回服务与 Redis 状态、版本号。
- 任务失败记录 traceback 到 Redis 错误字段，SSE 终态事件携带 `error`。
- 清理协程定期删除过期磁盘文件与 Redis 键，避免无限增长。
- 建议生产接入：访问日志、SSE 连接数、任务成功率/耗时、Redis 内存与磁盘水位。

---

## 13. 已知风险与环境波动

| 风险 | 说明 | 应对 |
| --- | --- | --- |
| Edge TTS 间歇 500 | `speech.platform.bing.com:443` 网络波动，`/voices` 可能 `voices_failed` / `tts_unavailable` | 重试；**不是代码缺陷**，不要为此改代码 |
| SSE 被代理缓冲 | 进度一次性吐出 | 前端直连后端；Nginx `proxy_buffering off` |
| 本地历史丢失 | 清缓存/换设备/隐私模式 | 凭 URL 仍可访问；未来引入用户体系需新 ADR |
| 任务 id 失效 | 后端清理后 `getTask` 404 | 列表标记「已失效」并可移除 |
| 地区筛选合并方言变体 | `zh-CN-liaoning` / `zh-CN-shaanxi` 都归入 `CN`，无法仅凭地区筛选区分 | 需要区分时扩展地区显示与筛选模型 |
| 语音客户端缓存 | 缓存 TTL 5 分钟，后端新增音色最多延迟一个 TTL 出现 | 用户主动重试可强制绕过缓存 |
| HeroUI v3 API 差异 | v2 与 v3 复合组件不同 | 查类型定义与 `.trae/rules/heroui-rules.md` |
| Next 16 行为差异 | 中间件文件为 `proxy.ts`、开发来源校验等 | 以本地 `node_modules/next/dist/docs` 为准 |
| 文件过大 | 上传/磁盘/处理时间 | 100MB 上限、TTL 清理、磁盘监控 |

---

## 14. 实施阶段与当前状态

按「基础设施 → 布局 → 数据层 → 创建页 → 列表页 → 详情页 → 打磨 → 验证文档」推进，
每阶段验证通过才进入下一阶段。当前状态：**全部完成**。

| 阶段 | 内容 | 状态 |
| --- | --- | --- |
| 0 | 设计 Token、主题、HeroUI、环境变量、CORS、覆盖率配置 | 完成 |
| 1 | AppShell / Sidebar / TopBar + 页面路由骨架 | 完成 |
| 2 | 后端新端点（`ids` 过滤、多任务 SSE、快照创建参数）+ 前端 API/类型/Hooks | 完成 |
| 3 | `/new` 创建页（上传 / 选音 / 高级选项 / 提交） | 完成 |
| 4 | `/tasks` 列表页（批量快照 + 多任务 SSE） | 完成 |
| 5 | `/tasks/[id]` 详情页（SSE + 下载 + 重连 + 重试 + not-found） | 完成 |
| 6 | 响应式、动效、a11y、E2E、覆盖率收口 | 完成 |
| 7 | 浏览器验证、文档与 ADR 同步 | 完成 |
| 8 | 首页与关于页、语音筛选/级联/多语言、上传区与宽屏分栏 | 完成 |

交付证据：`pnpm lint` / `pnpm test:unit` / `pnpm test:coverage` / `pnpm build` / `pnpm test:e2e` 全绿；
真实 Chromium 走查无 console 错误与 hydration 警告；后端 unittest 全绿。

---

## 15. 验收标准与 Definition of Done

### 15.1 验收标准

1. **视觉**：侧边栏 + 顶部条 + 卡片化主内容达到现代 SaaS 质感；明暗双主题无闪烁。
2. **导航**：默认落地首页；首页 / 关于页 / 创建 / 列表 / 详情切换流畅，当前项高亮，移动端抽屉与语言/主题/GitHub 正常。
3. **主流程**：上传 → 选音/配置 → 提交 → 自动跳详情 → SSE 实时进度 → 下载，全程无阻断。
4. **多任务总览**：列表实时微动（多任务 SSE，非轮询）；点击进详情；操作按状态启用。
5. **异常**：文件校验、提交失败、SSE 断线重连、409/410/404、任务不存在均有明确提示与可操作路径。
6. **国际化**：四语言文案正确且保持当前路由。
7. **响应式**：PC / 平板 / 手机三档无溢出/拥挤。
8. **工程**：build / lint / test 全绿，既有测试不破坏；单文件不过长，分层清晰。
9. **覆盖率**：`pnpm test:coverage` 达分级阈值，新增 API/纯函数/Hook 均有单测。
10. **数据获取**：列表仅 1 次批量快照 + 1 条 SSE；详情 SSE 逐条实时；后端新端点已同步 `api.md`。
11. **Next.js 约定**：详情路由含 `loading.tsx` / `error.tsx` / `not-found.tsx`；404 走 `notFound()`。
12. **无障碍**：`prefers-reduced-motion` 生效；焦点/aria/对比度达标。
13. **文档**：spec / ADR / README / 规则一致，契约变更四处同步。

### 15.2 DoD 清单

- [x] 视觉与主题：明暗双主题无闪烁、无 FOUC。
- [x] 导航：侧边栏高亮、移动抽屉、语言/主题/GitHub 正常。
- [x] 主流程闭环：上传 → 提交 → SSE 进度 → 下载。
- [x] 多任务总览：批量快照 + 多任务 SSE，无轮询。
- [x] 异常路径：校验、断线重连、409/410/404、not-found。
- [x] 国际化：zh/en/fr/ja 全量文案，切换保持路由。
- [x] 响应式：三档断点正常。
- [x] 工程门：lint / build / unit / coverage / e2e 全绿。
- [x] 浏览器验证：真实 Chromium 无 console 错误与 hydration 警告。
- [x] 后端同步：多任务 SSE、`ids` 过滤、快照创建参数、CORS 已实现并同步 `api.md`。
- [x] 测试：新增 API/纯函数/Hook/组件均有对应单测。
- [x] 包管理：仅 pnpm，lockfile 已提交。
- [x] 环境配置：`.env.example` 已提交、`.env.local` 已配、CORS 已开。
- [x] 文档：spec / ADR / README / 规则同步。

---

## 16. ADR 索引

| 编号 | 决策 | 影响 |
| --- | --- | --- |
| [0001](./adr/0001-frontend-information-architecture.md) | 左侧边栏 + 多页分工 | 路由与布局基线，后扩展首页与关于页 |
| [0002](./adr/0002-no-auth-browser-history.md) | 不做登录，历史靠 localStorage | 数据来源与隐私取舍 |
| [0003](./adr/0003-frontend-data-strategy.md) | 直连后端 + 多任务 SSE + 批量快照 | 数据获取与实时性 |

> 注意：ADR-0001 中「列表页低频轮询」、ADR-0002 中「逐条 `getTask`」的细节已被
> ADR-0003 取代；最终实现以 ADR-0003 与本文第 5.4 节为准。

### 16.1 何时新增 ADR

新增/调整路由结构、引入状态管理库、更换 UI 库、改变 SSE/轮询策略、任务身份承载方式、
组件拆分粒度规则、后端契约破坏性变更——均需**先记录决策再落地**，并在
[`docs/adr/README.md`](./adr/README.md) 更新索引。

### 16.2 文档同步规则

- **API 变更**：`api.md` + 后端测试 + 前端适配 + ADR，四处一致。
- **前端约定变更**：本文 + `.trae/rules/`（必要时新增 skill）。
- **运行方式变更**：两个 README + `Makefile` + 本文第 10 节。
- `requirements.md` 已清空，仅保留指向本文的索引；历史实现方案见 git 历史。
