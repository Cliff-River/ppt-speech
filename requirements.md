# PPT配音平台 — 前端完整页面实现方案

> 子项目：`ppt-speech-nextjs`（Next.js 16 + TypeScript + Tailwind CSS v4 + HeroUI v3 + next-intl）
> 目标：在已有导航栏与语音列表基础设施之上，完成完整、现代、美观、易用的前端页面。
> 受众：本文件是给 **AI Agent 的一次性完整实施方案**，按 §13 顺序执行即可一轮交付。

---

## 0. Agent 执行前必读（一次性实施约定）

### 0.1 执行方式
- **顺序执行**：严格按 §13 的「阶段 0 → 7」自上而下推进；**每阶段结束必须跑通其「验证」命令、全部通过后才进入下一阶段**，不跳阶段、不攒到最后一起修。
- **边做边验**：每改完一组文件立即 `pnpm lint` / `pnpm test:run`，错误当场修，不堆积。
- **先读后写**：动手前先读 §1.1 列出的已有文件与 `.trae/rules/` 规则，复用而非重写。
- **遇阻处理**：HeroUI v3 API 不确定时查 `@heroui/react` 导出与 `.trae/rules/heroui-rules.md`，不臆造属性；后端契约以 `ppt-speech-python/docs/api.md` 为准。

### 0.2 不可违反的硬约束
1. **包管理只用 pnpm**：装依赖用 `pnpm add <pkg>` / `pnpm add -D <pkg>`，禁止 npm/yarn；`pnpm-lock.yaml` 必须提交。
2. **不造轮子**：通用能力（图标、格式化、通知、覆盖率、滚动）优先装成熟库（§19.2），不手写重复实现；UI 优先 HeroUI v3，不够再原生 + Tailwind 补。
3. **不做登录/鉴权**：前后端均不引入用户体系；「我的历史」靠 `localStorage` 的 `ppt_speech_my_task_ids`（见 ADR-0002）；列表页**不用**后端 `listTasks`，只用本地记录的 id 逐条 `getTask`。
4. **任务身份靠 URL**：详情页 `task_id` 取 `useParams()`，不存 `current_task` 到 localStorage。
5. **单文件 ≤ 300 行**（不含测试）；页面容器只做组合与状态聚合；超限立即拆分（§18）。
6. **后端可改但要同步**：实现前端功能确需后端配合时可改 `ppt-speech-python`，但必须同步更新 `api.md` + 后端测试 + ADR，禁止只改前端绕后端导致不一致（§2.9、§15.7）。
7. **不破坏既有**：不无故改坏 `request` / `fetchVoices` / `useVoiceSource` / `useVoicesList` / `voiceFilter` 及其现有测试。

### 0.3 常用验证命令（在 `ppt-speech-nextjs/` 目录执行）
| 目的 | 命令 | 通过标准 |
| --- | --- | --- |
| 类型/构建 | `pnpm build` | exit 0，无 TS 错误 |
| 代码规范 | `pnpm lint` | exit 0 |
| 单测 | `pnpm test:run` | 全部 pass |
| 覆盖率 | `pnpm test:coverage` | 达 §12.1 阈值（阶段 0 安装后才有该脚本） |
| e2e | `pnpm test:e2e` | 全部 pass（需后端可用或已 mock） |
| 本地预览 | `pnpm dev` | 打开 http://localhost:3000 无控制台报错 |

### 0.4 最终出口
全部阶段完成后必须同时满足：① 用 Trae 内置浏览器按 §16 清单验证通过；② §20 完成自检清单全部勾选；③ 文档与 ADR 已同步（§17）。三者满足才视为实施完成。

---

## 1. 背景与现状分析

### 1.1 已实现的能力（保留复用）

| 模块 | 位置 | 说明 |
| --- | --- | --- |
| 国际化 | `i18n/` + `messages/{zh,en,fr,ja}.json` | 已支持 zh/en/fr/ja 四语言，`next-intl` 中间件路由已就绪 |
| 导航栏 | `components/NavigationBar/` | Logo + 语言选择器 + GitHub 链接，含移动端 Drawer（将重构为侧边栏） |
| 语音 API | `lib/api/voice.api.ts` + `lib/api/api.ts` | 已封装 `fetchVoices`（`GET /api/v1/voices`）与统一 `request` 错误处理 |
| 语音 Hooks | `lib/hooks/useVoiceSource.ts`、`useVoicesList.ts` | 拉取 + 多条件筛选（关键字/性别/语言/地区/分类/风格） |
| 筛选纯函数 | `lib/utils/voiceFilter.ts` | 可测试、与 React 解耦 |
| 类型定义 | `lib/types/voice.ts` | Voice / VoiceFilters / ApiError |
| 后端契约 | `ppt-speech-python/docs/api.md` | 完整 REST + SSE 接口文档 |

### 1.2 缺失与问题

1. **页面空白**：`app/[locale]/page.tsx` 仅渲染标题文本，无任何业务界面。
2. **核心流程缺失**：上传 PPTX → 选音/配置 → 提交任务 → 实时进度 → 下载结果，整条链路未实现。
3. **任务管理缺失**：无任务列表总览（`GET /api/v1/tasks`）、无任务详情/重连进度；不支持多任务并行查看。
4. **导航不美观且扩展性差**：顶部白底细边导航视觉普通；单页内塞所有内容不利于未来扩展功能。
5. **无设计系统**：`globals.css` 仅最基础变量，无统一 Token、无明暗主题、无字体/间距/圆角规范，HeroUI 未做主题定制。
6. **无 HeroUI Provider**：`layout.tsx` 未包裹 `HeroUIProvider`（v3 主题/SSR 需要），需补齐。
7. **i18n 文案不完整**：`messages` 已有 voice/upload/task/progress 的 key 雏形，但缺页面级标题、说明、按钮、错误提示等完整文案。

---

## 2. 设计目标与原则

1. **现代美观**：对标 Linear / Vercel / Stripe 一类现代 SaaS 生产力工具，简洁克制、信息清晰、过渡丝滑；**不受原有导航栏风格约束**，整体重构视觉语言。
2. **职责清晰、可扩展**：采用「左侧边栏 + 顶部工具条 + 主内容区」的工作台布局，每个页面只做一件事；未来新增功能只需往侧边栏加一项。
3. **符合用户习惯、操作简便**：关键操作（上传、提交、下载）视觉突出；创建任务后自动跳转详情页看进度；任务列表支持多任务并行总览，点击进入详情。
4. **HeroUI + Tailwind 优先**：布局、表单、反馈组件优先用 HeroUI v3；HeroUI 不满足的视觉细节用原生 HTML + Tailwind 补充（遵循 `frontend-global.md` 规则）。
5. **响应式**：PC 侧边栏常驻，平板/移动端侧边栏折叠为抽屉，主内容单列堆叠；触控友好。
6. **可维护**：组件、Hooks、Utils 分层拆分；单一文件不过长（遵循 `frontend-global.md`）。
7. **可测试**：纯逻辑落 `lib/utils`、状态落 `lib/hooks`，均配 Vitest 单测；关键流配 Playwright e2e。
8. **暂不做登录与身份验证**：前后端均不引入用户体系 / 鉴权；任务无归属用户概念。用户的「历史任务」靠**浏览器本地记忆**（localStorage 记录本浏览器创建过的 task_id），不依赖后端按用户过滤。清缓存 / 换设备 / 隐私模式会丢失历史记录（详情页凭 URL 中的 task_id 仍可访问，见 ADR-0002）。
9. **全栈可调整**：本项目虽以「完成前端页面」为主，但**前端功能实现如有必要，可修改后端代码**（`ppt-speech-python`）以支撑——不限于新增/调整接口字段、任务存储字段、SSE 事件字段等。改后端时遵循：保持向后兼容或同步更新前端调用；同步更新 `api.md` 契约文档；补后端测试；变更记入 ADR（见 §17.3）。
10. **不造轮子**：实现功能时**优先安装并使用成熟、维护活跃的依赖**（统一用 pnpm，见 §19），不为通用能力（图标、格式化、通知、覆盖率等）手写重复实现；选库遵循小而专、类型友好、与当前技术栈兼容。

---

## 3. 视觉设计方向

### 3.1 风格关键词
`极简` `柔和` `高对比可读` `微动效` `侧边栏工作台` `卡片化`

### 3.2 设计对标参考
- 整体氛围：**Vercel / Linear**（深/浅双主题、克制的配色、精致的微交互）。
- 布局范式：**Stripe Dashboard / Linear**（左侧固定功能导航 + 顶部全局工具 + 右侧主内容）。
- 动效品质：**Apple 级丝滑**（缓动 `cubic-bezier(0.4, 0, 0.2, 1)`，时长 150~300ms）。

### 3.3 配色方案（语义化 Token）
基于 HeroUI v3 主题变量体系扩展，主色采用 **Indigo/Violet**（科技感、专业），辅以语义色：

| Token | 亮色（Hex） | 暗色（Hex） | 用途 |
| --- | --- | --- | --- |
| `--color-primary` | `#6366f1` (indigo-500) | `#818cf8` (indigo-400) | 主按钮、选中态、链接、侧边栏当前项 |
| `--color-primary-foreground` | `#ffffff` | `#0f172a` | 主按钮文字 |
| `--color-accent` | `#8b5cf6` (violet-500) | `#a78bfa` | 渐变、高亮点缀 |
| `--color-sidebar` | `#ffffff` | `#111113` | 侧边栏底色 |
| `--color-background` | `#fafafa` | `#0a0a0b` | 主内容区底色 |
| `--color-surface` | `#ffffff` | `#141416` | 卡片底色 |
| `--color-foreground` | `#18181b` (zinc-900) | `#f4f4f5` (zinc-100) | 主文字 |
| `--color-muted-foreground` | `#71717a` (zinc-500) | `#a1a1aa` | 次要文字 |
| `--color-border` | `#e4e4e7` (zinc-200) | `#27272a` | 分隔线/卡片边 |
| `--color-success` | `#10b981` | `#34d399` | 完成/成功 |
| `--color-warning` | `#f59e0b` | `#fbbf24` | 处理中 |
| `--color-danger` | `#ef4444` | `#f87171` | 失败/错误 |

> 在 `globals.css` 中以 `@theme inline` 映射为 Tailwind 语义色板，并通过 `data-theme` 切换明暗；HeroUI `HeroUIProvider` 的 `theme` 同步对齐。

### 3.4 字体
- 主字体：保留 Next.js Geist（`--font-sans: var(--font-geist-sans)`），标题 `tracking-tight`、`font-semibold`。
- 代码/数字（进度百分比、任务 ID）：`--font-mono: var(--font-geist-mono)`。

### 3.5 间距与圆角
- 卡片圆角：`rounded-2xl`（16px）；按钮/输入：`rounded-lg`（8px）~ `rounded-xl`。
- 卡片无重阴影：亮色 `shadow-sm` + `border border-border/60`；暗色仅描边。
- 主内容区容器：`max-w-6xl`，横向 `px-4 sm:px-6 lg:px-8`，垂直 `py-6 lg:py-8`。

---

## 4. 信息架构与路由

### 4.1 路由表

| 路径 | 页面 | 说明 |
| --- | --- | --- |
| `/` | — | 重定向到 `/tasks` |
| `/new` | 创建任务页 | 填表上传 + 选音 + 选项，提交后自动跳转详情页 |
| `/tasks` | 任务列表页 | **默认首页**，所有任务总览，支持多任务并行查看 |
| `/tasks/[id]` | 任务详情页 | 单个任务的实时 SSE 进度 + 结果下载 |

- 路由走 `app/[locale]/` 目录（与 next-intl 一致），新增目录：
  - `app/[locale]/new/page.tsx`
  - `app/[locale]/tasks/page.tsx`
  - `app/[locale]/tasks/[id]/page.tsx`
  - `app/[locale]/page.tsx` 改为 `redirect("/tasks")`

### 4.2 整体布局

```
┌──────────────┬───────────────────────────────────────────────────┐
│  侧边栏       │  顶部工具条（Logo 移动端 / 语言 / 主题 / GitHub）  │
│  (功能导航)   ├───────────────────────────────────────────────────┤
│              │                                                   │
│  PPT 配音     │                                                   │
│  ────────     │              主内容区（按路由渲染）               │
│  + 创建任务   │                                                   │
│  ☰ 任务列表   │                                                   │
│              │                                                   │
└──────────────┴───────────────────────────────────────────────────┘
```

- **侧边栏**：固定左侧，宽度 `w-64`，放品牌 Logo + 功能导航项（创建任务 / 任务列表）；当前路由项高亮。
- **顶部工具条**：高度 `h-14`，玻璃拟态背景，放语言切换、主题切换、GitHub；移动端额外放一个汉堡按钮（切换侧边栏抽屉）。
- **主内容区**：`/new`、`/tasks`、`/tasks/[id]` 三个页面在此渲染。
- **移动端**：侧边栏隐藏，通过顶部汉堡按钮唤起抽屉（复用现有 Drawer 思路），抽屉内放同样的功能导航。

### 4.3 核心流转

```
进入应用 → /tasks（列表，空态引导创建）
        ↓ 点「创建任务」
       /new（填表）
        ↓ 提交成功（拿到 task_id）
       /tasks/[id]（详情页，自动连 SSE 实时进度）
        ↓ 完成 → 下载结果；或点「任务列表」回总览
       /tasks
```

- 任务详情页用 **URL param 传 task_id**，刷新/重进都能恢复（比 localStorage 更可靠）。
- 列表页点击任意行 → `router.push(/tasks/${id})`。

---

## 5. 页面详细设计

### 5.1 创建任务页 `/new`

**布局**：居中卡片式表单，最大宽度 `max-w-3xl`，自上而下分区。

```
┌───────────────────────────────────────────────┐
│  H1 创建配音任务  +  副标题说明               │
├───────────────────────────────────────────────┤
│  ① 上传 PPTX  （拖拽区）                      │
├───────────────────────────────────────────────┤
│  ② 语音选择    （筛选条 + 语音列表 + 最近使用）│
├───────────────────────────────────────────────┤
│  ③ 高级选项    （语速 / 自动翻页 / 延迟）      │
├───────────────────────────────────────────────┤
│  [     提交任务（主按钮，全宽 lg）     ]       │
└───────────────────────────────────────────────┘
```

#### ① 上传 PPTX
- 拖拽上传区：虚线边框、上传图标、「点击或拖拽 .pptx 文件至此」；hover 时边框变主色。
- 限制提示：「仅支持 .pptx，最大 100MB」。
- 选中文件后：显示文件名、大小（Chip）+ 移除按钮。
- 实现：原生 `<input type="file" accept=".pptx">` 隐藏 + label 触发；Tailwind 自定义拖拽区（HeroUI 无 Dropzone，遵循规则用原生补充）。
- 校验：非 .pptx / 超 100MB / 空文件 → 行内错误提示。

#### ② 语音选择（复用已有 hooks：`useVoiceSource` + `useVoicesList`）
- 筛选条：关键字搜索框（Input）、性别、语言、地区、风格（Select）；「重置」按钮。
- 语音列表：可滚动，每项显示 FriendlyName + Locale + 性别图标 + 标签 Chip；**不做试听**（后端无试听接口，避免误导）。
- 选中态：左侧主色竖条 + 浅主色背景。
- 「最近使用」：从 localStorage 读最近 5 个 `ShortName`，横向 Chip 快速选中。
- 默认选中 `zh-CN-XiaoxiaoNeural`（与后端默认一致）。
- 性能：Edge TTS 语音数百条，列表用「显示前 N 条 + 加载更多」或轻量虚拟滚动，避免卡顿。

#### ③ 高级选项（默认折叠，Accordion）
- 语速 `speech_rate`：SegmentedControl 预设（`-20%`/`-10%`/`0%`/`+10%`/`+20%`）+ 数字输入兜底，默认 `+0%`。
- 自动翻页 `auto_advance`：Switch，默认开。
- 翻页延迟 `auto_advance_delay`：开启后启用 NumberInput，默认 `2.0` 秒。
- 校验：语速正则 `[+-]?\d+%`；延迟 ≥ 0。

#### 提交按钮与跳转
- 主按钮 `size="lg"` 全宽：「提交任务」；禁用条件：未选文件 / 提交中 / 校验失败。
- 提交中：Spinner + 「提交中…」。
- 成功 → `router.push(/tasks/${task_id})` 自动跳转详情页。
- 失败 → Toast 提示（i18n + 后端 `detail`），留在本页。
- 表单配置（语音/语速/翻页）持久化到 localStorage，下次进入回填，提升复用体验。

### 5.2 任务列表页 `/tasks`（默认首页）

**定位**：多任务总览，一眼看全所有任务状态；每行只放**轻量概览**，不塞完整进度（完整详情去详情页）。

**布局**：标题 + 操作条 + 列表（PC 表格 / 移动卡片）。

```
┌───────────────────────────────────────────────────────┐
│  任务列表                          [刷新] [+ 创建任务] │
├───────────────────────────────────────────────────────┤
│  任务ID  文件名   状态    阶段   进度   页数  时间  操作│
│  ─────────────────────────────────────────────────── │
│  550e..  a.pptx  ●进行中  合成  ▓▓▓░░ 3/5  10:21 查看│
│  a1b2..  b.pptx  ✓完成    完成  ▓▓▓▓▓ 12   10:05 下载│
│  ...                                                  │
└───────────────────────────────────────────────────────┘
```

**每行字段**：
- 任务 ID（前 8 位，等宽字体）+ 文件名
- 状态 Chip：PENDING（灰）/ PROCESSING（主色脉动）/ COMPLETED（绿）/ FAILED（红）
- 当前阶段（中文，`stageLabel` 映射）
- 迷你进度条 + 百分比（取 `percent` 快照）
- 页数 `slide_idx/total_slides`
- 创建时间
- 操作：**查看**（跳详情页）、**下载**（仅完成态可点，否则禁用 + tooltip「结果未就绪」）

**数据来源**（无登录，历史靠浏览器记忆）：
- 列表展示的是 `localStorage` 中 `ppt_speech_my_task_ids` 记录的、**本浏览器创建过的任务**；创建成功时由创建页写入该 id。
- 页面加载与刷新时，对列表中的每个 id 调 `GET /api/v1/tasks/{id}`（`getTask`）取快照渲染。
- 后端 `GET /api/v1/tasks`（返回全部任务、无用户隔离）**不作为本页数据源**，避免展示他人任务。

**交互**：
- 整行可点击 → `/tasks/[id]`。
- 「刷新」手动重新拉取本列表中各任务快照；可开启**低频自动轮询**（约 10s，对列表中每个 id 调 `getTask`），让多任务进度在总览微动；页面隐藏时暂停轮询（`visibilitychange`）；任务数较多时轮询请求合并/限速。
- 空态：插画图标 + 「还没有任务，去创建一个」+ 主按钮跳 `/new`。
- 本地记录的 id 若在后端已不存在（过期/被清理，`getTask` 返回 404），该行标记「已失效」并提供移除本地记录的操作，不阻断其他任务。

**响应式**：PC 用 HeroUI `Table`；`< md` 转卡片列表（每张卡折叠字段，主操作「查看详情」）。

### 5.3 任务详情页 `/tasks/[id]`

**定位**：单个任务的完整实时进度 + 结果下载，用 SSE 实时流。

**布局**：顶部返回 + 标题 → 状态总览卡 → 阶段 Steps → 日志流 → 结果/错误卡。

```
┌───────────────────────────────────────────────────────┐
│  ← 返回任务列表      任务详情                          │
├───────────────────────────────────────────────────────┤
│  状态总览卡                                            │
│  ● PROCESSING   进度 45%   第 3/5 页   预计剩余 12s    │
│  ─────────────────────────────────────────────────── │
│  进度条 ▓▓▓▓▓▓░░░░░░░░                                │
├───────────────────────────────────────────────────────┤
│  阶段 Steps                                            │
│  ✓校验  ✓读备注  ●合成  ○嵌入  ○翻页  ○保存  ○完成     │
├───────────────────────────────────────────────────────┤
│  日志消息流（等宽字体，自动滚到底）                     │
│  10:21:03 【第3页】生成语音：...                       │
│  ...                                                  │
├───────────────────────────────────────────────────────┤
│  （完成态）结果卡：文件信息 + [下载结果]  [再做一份]    │
│  （失败态）错误卡：错误信息 + [重试]                    │
└───────────────────────────────────────────────────────┘
```

**状态视图切换**（由 `status` 驱动）：
- **加载/连接中**：骨架屏 + 「连接中…」。
- **进行中**：阶段 Steps（当前高亮、已完成打勾）、进度条（`percent` + `slide_idx/total_slides` + ETA）、日志流逐条追加（新消息高亮淡出，自动滚底）。
- **完成**：绿色成功卡 + 结果信息（文件名、任务 ID、完成时间）+ 主按钮「下载结果」+ 次按钮「再做一份」（跳 `/new`）。
- **失败**：红色错误卡（`error` 字段）+ 「重试」按钮（跳回 `/new` 并预填原配置，或直接同参数重新提交）。

**断线重连**：
- SSE 断开且任务非终态 → 顶部提示条「连接已断开」+ 「重新连接」按钮；也可先调 `GET /api/v1/tasks/{id}` 取快照回填，再重连 SSE。
- 页面刷新后：因 id 在 URL 中，详情页自动重连该任务 SSE。

**下载**：`GET /api/v1/tasks/{id}/result`，用 `<a download>` 触发浏览器下载；捕获 409（未就绪）/410（过期）/404（失败）错误并提示。

**任务不存在**：调快照返回 404 → 显示「任务不存在或已过期」+ 返回列表按钮。

---

## 6. 导航系统重构（侧边栏 + 顶部工具条）

> 目标：替换原顶部导航为「侧边栏功能导航 + 顶部工具条」，美观现代且可扩展；不受旧风格约束。

### 6.1 结构
```
侧边栏（左，w-64，固定）          顶部工具条（h-14，玻璃拟态）
┌─────────────────┐             ┌──────────────────────────────┐
│ [Logo] PPT 配音  │             │  [☰ 移动]   🌐语言  ☀/🌙  ⭐GH │
│ ─────────────── │             └──────────────────────────────┘
│ + 创建任务       │
│ ☰ 任务列表       │
│                 │
└─────────────────┘
```

### 6.2 侧边栏
- 背景 `bg-sidebar`，右侧 `border-r border-border/60`。
- 顶部：Logo 图标（`rounded-xl bg-primary/10` 柔光底）+ 品牌渐变标题。
- 导航项：图标 + 文案；当前路由项 `data-[active=true]` → 主色文字 + 主色浅底 + 左侧 3px 主色竖条；hover 微填充。
- 底部可选：服务健康状态小点（绿/黄）+ 版本号。
- 所有链接用 `@/i18n/navigation` 的 `Link`（语言切换保持路由）。

### 6.3 顶部工具条
- `bg-background/70 backdrop-blur-xl`，底部 `border-b border-border/50`。
- 内容：移动端汉堡按钮（`lg:hidden`）+ 右侧语言选择器、主题切换、GitHub。
- 复用并优化现有 `LanguageSelector`、`GitHubLink` 逻辑，样式与新 Token 对齐。

### 6.4 移动端抽屉
- 汉堡按钮唤起 Drawer，抽屉内容 = 侧边栏同款功能导航（创建任务 / 任务列表）。
- 选中某项目后自动关闭抽屉并跳转。

### 6.5 主题切换（新增）
- 新增 `ThemeToggle`（Sun/Moon 图标按钮），明暗主题切换写入 `data-theme` + localStorage。
- 防 hydration 闪烁：`layout` 内联极小脚本，水合前按 localStorage/`prefers-color-scheme` 设置 `data-theme`。

### 6.6 重构动作
- 新增 `components/layout/`：`AppShell.tsx`（整体布局）、`Sidebar.tsx`、`SidebarNav.tsx`、`TopBar.tsx`。
- 现有 `components/NavigationBar/` 的子组件（Logo / LanguageSelector / GitHubLink）迁移或被 layout 复用；新增 `ThemeToggle.tsx`。
- `app/[locale]/layout.tsx` 用 `AppShell` 包裹 `{children}`，并补 `HeroUIProvider`。

---

## 7. 设计系统与基础设施改造

### 7.1 `globals.css` 扩展
- 引入明暗双主题变量（`:root` 亮色 / `[data-theme="dark"]` 暗色）。
- `@theme inline` 映射语义色（primary/accent/sidebar/background/surface/border/muted/success/warning/danger）。
- 全局基础样式：`body` 字体/背景；平滑滚动；自定义细淡滚动条；选中文字主色背景。
- 工具类：`.glass`、`.card-hover`、`.text-gradient`、`.animate-fade-in`、`.animate-pulse-ring`（进行中状态）、`.sidebar-active`。

### 7.2 HeroUI Provider 与主题
- `layout.tsx` 包裹 `HeroUIProvider`（`@heroui/react`），配置 `theme` 与全局 `defaultProps`（按钮圆角等）。
- 确认 v3 Provider 用法与 `@heroui/styles` 导入顺序（先 `tailwindcss` 后 `@heroui/styles`，已有）。

### 7.3 主题切换
- `lib/hooks/useTheme.ts`：读 localStorage → 应用 `data-theme` 到 `<html>`；提供 `toggle`/`setTheme`。
- 防闪烁脚本 `components/providers/ThemeScript.tsx`。

---

## 8. API 层扩展

新增 `lib/api/task.api.ts`（与 `voice.api.ts` 风格一致，复用 `request`）：

| 函数 | 方法 | 路径 | 说明 |
| --- | --- | --- | --- |
| `createTask(formData)` | POST | `/api/v1/tasks` | 上传文件+配置，返回 `{ task_id, status, progress_url, result_url }` |
| `getTask(taskId)` | GET | `/api/v1/tasks/{id}` | 任务状态快照（详情页断线重连/首屏回填用） |
| `listTasks()` | GET | `/api/v1/tasks` | 任务列表 `{ tasks: [...] }` |
| `getResultDownloadUrl(taskId)` | — | `/api/v1/tasks/{id}/result` | 返回下载 URL（浏览器直接下载） |
| `fetchHealth()` | GET | `/api/v1/health` | 健康检查 |

SSE 进度：
- 新增 `lib/api/progress.sse.ts`：封装 `EventSource` 订阅，导出 `subscribeProgress(taskId, handlers): () => void`。
- 把 `data:` 行解析为 `ProgressEvent` 的逻辑抽成**纯函数** `parseProgressEvent(raw)`，可独立测试。
- 处理心跳 `: keepalive`（忽略）；终态（COMPLETED/FAILED）触发 onEvent 后由调用方关闭。

### 类型扩展 `lib/types/task.ts`
```ts
export type TaskStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
export type TaskStage =
  | "VALIDATING" | "READING_NOTES" | "SYNTHESIZING"
  | "EMBEDDING" | "SETTING_TRANSITION" | "SAVING"
  | "COMPLETED" | "FAILED";

export interface ProgressEvent {
  task_id: string; status: TaskStatus; stage: TaskStage;
  slide_idx: number; total_slides: number; percent: number;
  eta_seconds: number | null; message: string; timestamp: number;
  error: string | null; result_ready: boolean;
}
export interface CreateTaskResponse {
  task_id: string; status: TaskStatus; progress_url: string; result_url: string;
}
export interface TaskSnapshot extends ProgressEvent {} // 快照字段同 ProgressEvent
export interface ListTasksResponse { tasks: TaskSnapshot[]; }
export interface HealthResponse { status: "ok" | "degraded"; redis: boolean; version: string; }
```

---

## 9. Hooks 与状态管理

### 9.1 新增 Hooks
| Hook | 职责 | 用在哪 |
| --- | --- | --- |
| `useTaskProgress(taskId)` | 订阅 SSE，维护 `event`/`status`/`logs`/`connected`，暴露 `reconnect` | 任务详情页 |
| `useCreateTask()` | 提交任务，维护 `submitting`/`error` | 创建任务页 |
| `useTasksList({ polling })` | 拉取 + 刷新任务列表，支持轮询与页面隐藏暂停 | 任务列表页 |
| `useTaskResult(taskId)` | 下载结果，处理 409/404/410 错误提示 | 任务详情页完成态 |
| `useRecentVoices()` | localStorage 读写最近 5 个语音 ShortName | 创建任务页 |
| `useCreateFormDraft()` | 持久化/回填创建页配置（语音/语速/翻页） | 创建任务页 |
| `useTheme()` | 主题切换 | 全局 |
| `useHealth()` | 健康检查（侧边栏底部状态点） | 布局 |
| `useMyTaskIds()` | localStorage 读写「本浏览器创建过的 task_id 列表」（无登录，历史靠浏览器记忆） | 任务列表页 |

### 9.2 客户端状态组织
- 每个页面是一个顶层 Client Component（`"use client"`）聚合本页状态；页面间通过 URL 传参（task_id）传递，不引入全局状态库。
- 持久化：`localStorage` 存 `ppt_speech_recent_voices`、`ppt_speech_theme`、`ppt_speech_create_draft`（创建页配置）、`ppt_speech_my_task_ids`（本浏览器创建过的 task_id，即「我的历史」）。**不存 current_task**——任务身份由 URL 承担。
- **无用户体系**：不做登录/鉴权；任务列表页的数据来源是 `ppt_speech_my_task_ids` 本地记录（逐条调 `getTask` 取快照），而非后端 `GET /api/v1/tasks`（该接口返回全部任务、无用户隔离，不适合作为「我的历史」展示，见 ADR-0002）。
- 保持轻量：React state + hooks 足够。

---

## 10. 组件拆分清单

新增目录（遵循「单一文件不过长」规则）：

```
components/
├── layout/
│   ├── AppShell.tsx         # 侧边栏 + 顶部条 + 主内容布局
│   ├── Sidebar.tsx
│   ├── SidebarNav.tsx       # 功能导航项列表
│   └── TopBar.tsx
├── NavigationBar/           # 旧目录：子组件被 layout 复用/迁移
│   ├── Logo.tsx             # 优化视觉
│   ├── LanguageSelector.tsx # 保留
│   ├── GitHubLink.tsx       # 优化
│   └── ThemeToggle.tsx      # 新增
├── CreateTaskPage/
│   ├── index.tsx            # 容器 + 表单状态聚合
│   ├── FileUpload.tsx       # 拖拽上传 + 校验
│   ├── VoicePicker/
│   │   ├── index.tsx
│   │   ├── VoiceFilters.tsx
│   │   ├── VoiceList.tsx
│   │   └── RecentVoices.tsx
│   └── AdvancedOptions.tsx
├── TasksListPage/
│   ├── index.tsx
│   ├── TasksTable.tsx       # PC 表格
│   ├── TaskRow.tsx          # 含迷你进度
│   └── TaskCard.tsx         # 移动端卡片
├── TaskDetailPage/
│   ├── index.tsx            # 容器 + useTaskProgress
│   ├── ProgressOverview.tsx # 状态 + 进度条 + ETA
│   ├── StageSteps.tsx
│   ├── ProgressLog.tsx
│   ├── ResultCard.tsx       # 完成态
│   └── ErrorCard.tsx        # 失败态
├── ui/
│   ├── StatusBadge.tsx      # 状态 Chip 映射
│   ├── StageBadge.tsx
│   ├── MiniProgress.tsx     # 列表行迷你进度条
│   └── EmptyState.tsx
└── providers/
    └── ThemeScript.tsx      # 防闪烁内联脚本
```

> `lib/utils/` 新增 `stageLabel.ts`（stage → 多语言 label 的纯函数映射）。

---

## 11. i18n 文案补充

在 `messages/{zh,en,fr,ja}.json` 中补全（以 zh 为基准，其余对应翻译）：

- `app.subtitle`：产品价值句。
- `nav`：`create`「创建任务」、`tasks`「任务列表」、`backToList`「返回任务列表」、`theme`「主题」。
- `create`：页面标题/副标题、各区标题、提交按钮、提交中、跳转中。
- `upload`：拖拽提示、大小限制、文件已选、移除、校验错误（非 pptx / 超大 / 空文件）。
- `voice`：补充 `recent`（最近使用）、`loadMore`、`empty`、`selected`。
- `options`：语速预设、自动翻页、延迟、单位。
- `task`：列表表头、空态、操作（查看/下载/刷新）、下载禁用提示。
- `detail`：标题、连接中、各阶段中文名（与 `stageLabel` 一致）、日志、ETA、完成/失败文案、下载结果、再做一份、重试、重新连接、任务不存在。
- `result`：`download`、`downloading`、`notReady`、`expired`、`failed`。
- `error`：网络错误、提交失败、下载失败、SSE 断开。
- `theme`：`light`/`dark`。

---

## 12. 测试策略（遵循 `testing-rules`）

1. **单测（Vitest + RTL）**：
   - `task.api.test.ts`：mock fetch 覆盖 createTask/listTasks/getTask/health。
   - `progress.sse.test.ts`：纯函数 `parseProgressEvent` 解析测试（正常/心跳/终态/异常 JSON）。
   - `stageLabel.test.ts`：阶段映射纯函数。
   - hooks 测试：`useTaskProgress`（fake EventSource mock）、`useTasksList`（轮询 + visibility 暂停）、`useRecentVoices`/`useCreateFormDraft`（localStorage mock）。
   - 组件交互：`FileUpload`（选择/拖拽/校验）、`StatusBadge`、`MiniProgress`。
2. **集成测试**：创建页提交成功 → 跳转详情页 → SSE 进度 → 下载（mock API + mock SSE）。
3. **e2e（Playwright）**：扩展 `e2e/smoke.spec.ts`，覆盖默认跳 `/tasks`、空态引导、创建页表单校验、（mock 后端）提交→详情进度→下载、列表→详情跳转、语言切换、主题切换。
4. 不改坏既有测试（`useVoiceSource`、`useVoicesList`、`voiceFilter`、`api`、`voice.api` 现有用例保持绿）。

### 12.1 测试覆盖度要求

- **覆盖率工具**：在 `vitest.config.mts` 启用 `coverage`（`@vitest/coverage-v8` provider），新增脚本 `test:coverage`（`vitest run --coverage`）；报告输出到 `coverage/`（确认已在 `.gitignore`）。
- **阈值**（lines / statements / branches / functions，按目录分级，`pnpm test:coverage` 必须全部通过）：
  - `lib/api/**`、`lib/utils/**`、`lib/types/**`：**≥ 90%**（纯逻辑与请求封装，必须高覆盖）。
  - `lib/hooks/**`：**≥ 80%**（状态与副作用，mock 依赖后覆盖主路径与异常路径）。
  - `components/**`：**≥ 70%**（交互组件覆盖关键渲染与用户操作；纯展示组件可适当降低）。
  - `app/**`（页面容器）：通过 e2e 与集成测试覆盖，不强制单测阈值。
- **不追求无脑 100%**：第三方适配层（HeroUI 复合组件包裹、`EventSource` 等浏览器原生 API）用 mock/stub 覆盖**调用契约**即可，避免为凑覆盖率写无意义断言。
- **基线不回退**：新代码合入时整体覆盖率不得低于上一次报告；新增的 API / 纯函数 / Hook 必须有对应单测。
- **覆盖盲区明确**：浏览器真实渲染、SSE 长连接、文件下载、响应式断点等属于 e2e / 浏览器验证范畴（见 §16），不计入单测覆盖率。

---

## 13. 分阶段执行清单（Agent 按此顺序执行）

> 每个阶段 = **目标 → 动作（文件级）→ 验证**。验证不通过不得进入下一阶段。
> 所有命令在 `ppt-speech-nextjs/` 目录执行；设计细节见 §3/§5/§7，契约见 `ppt-speech-python/docs/api.md`。

### 阶段 0：基础设施与设计系统
**目标**：建立设计 Token、明暗主题、HeroUI Provider，为后续页面提供基座。
**动作**：
1. 安装依赖：`pnpm add lucide-react`；`pnpm add -D @vitest/coverage-v8`；在 `package.json` 的 `scripts` 增加 `"test:coverage": "vitest run --coverage"`。
2. 编辑 `app/globals.css`（按 §3.3 Token 表与 §7.1）：新增 `:root`（亮）与 `[data-theme="dark"]`（暗）语义变量；用 `@theme inline` 映射语义色到 Tailwind；补全局基础样式与工具类（`.glass` / `.card-hover` / `.text-gradient` / `.animate-fade-in` / `.animate-pulse-ring`）。
3. 新建 `lib/hooks/useTheme.ts`（读写 `ppt_speech_theme`，向 `<html>` 应用 `data-theme`，暴露 `toggle`）。
4. 新建 `components/providers/ThemeScript.tsx`（防 hydration 闪烁的内联脚本）。
5. 编辑 `app/[locale]/layout.tsx`：包裹 `<HeroUIProvider>` + 渲染 `<ThemeScript/>`，`<body>` 带主题 className（§7.2、§7.3）。
**验证**：`pnpm lint` 绿 → `pnpm test:run` 绿（既有用例不破坏）→ `pnpm dev` 起服务，明暗切换无闪烁、无 hydration 警告；确认 `coverage/` 已在 `.gitignore`。

### 阶段 1：布局框架 + 路由骨架
**目标**：搭起侧边栏 + 顶部工具条 + 三页路由骨架，页面可切换。
**动作**：
1. 新建 `components/layout/AppShell.tsx`（整体布局容器）。
2. 新建 `components/layout/Sidebar.tsx`、`components/layout/SidebarNav.tsx`（功能导航：创建任务 / 任务列表，当前项高亮）。
3. 新建 `components/layout/TopBar.tsx`（语言 / 主题 / GitHub + 移动端汉堡）。
4. 新建 `components/NavigationBar/ThemeToggle.tsx`；优化 `NavigationBar/Logo.tsx`、`GitHubLink.tsx` 样式对齐新 Token（保留 `LanguageSelector.tsx` 逻辑）。
5. 编辑 `app/[locale]/layout.tsx`：用 `AppShell` 包裹 `{children}`；内部链接一律用 `@/i18n/navigation` 的 `Link`。
6. 编辑 `app/[locale]/page.tsx`：重定向到 `/tasks`（用 next-intl 的 `redirect`，保留 locale）。
7. 新建三个占位页：`app/[locale]/new/page.tsx`、`app/[locale]/tasks/page.tsx`、`app/[locale]/tasks/[id]/page.tsx`（先渲染简单标题）。
**验证**：`pnpm build` 绿 → 浏览器访问三页可切换、侧边栏当前项高亮、移动端抽屉可用、语言切换保持当前路由。

### 阶段 2：API 层 + 类型 + Hooks
**目标**：补齐任务相关的数据访问与状态层，并配单测。
**动作**：
1. 新建 `lib/types/task.ts`（类型定义见 §8）。
2. 新建 `lib/api/task.api.ts`：`createTask` / `getTask` / `listTasks` / `getResultDownloadUrl` / `fetchHealth`，复用 `lib/api/api.ts` 的 `request`。
3. 新建 `lib/api/progress.sse.ts`：`subscribeProgress(taskId, handlers)`；解析逻辑抽纯函数 `parseProgressEvent(raw)`。
4. 新建 `lib/utils/stageLabel.ts`（stage → 多语言 key 的纯映射）。
5. 新建 hooks（§9.1）：`useTaskProgress` / `useCreateTask` / `useTasksList` / `useTaskResult` / `useRecentVoices` / `useCreateFormDraft` / `useHealth` / `useMyTaskIds`（`useTheme` 阶段 0 已建）。
6. 补单测：`task.api.test.ts`、`progress.sse.test.ts`、`stageLabel.test.ts` 及各 hooks 测试（mock fetch / EventSource / localStorage）。
**验证**：`pnpm test:run` 绿 → `pnpm test:coverage` 达 §12.1 阈值 → `pnpm lint` 绿。

### 阶段 3：创建任务页 `/new`
**目标**：完成上传 → 选音 → 选项 → 提交 → 跳转详情页的表单页。
**动作**：
1. 新建 `components/CreateTaskPage/{index,FileUpload,AdvancedOptions}.tsx` 与 `components/CreateTaskPage/VoicePicker/{index,VoiceFilters,VoiceList,RecentVoices}.tsx`（§10）。
2. `index.tsx` 聚合表单状态：文件校验（`.pptx` / `≤100MB` / 非空）、语音选择（复用 `useVoiceSource` + `useVoicesList`，默认 `zh-CN-XiaoxiaoNeural`）、高级选项（语速正则 / 翻页 / 延迟）。
3. 提交：调 `useCreateTask` → 成功则用 `useMyTaskIds` 把 `task_id` 写入 `localStorage.ppt_speech_my_task_ids` → `router.push(/tasks/${task_id})`；失败 Toast。
4. 配置持久化：`useCreateFormDraft` 回填语音/语速/翻页。
5. 补 `messages/{zh,en,fr,ja}.json` 的 `create` / `upload` / `voice` / `options` 文案（§11）。
**验证**：`pnpm build` / `pnpm lint` 绿 → 浏览器走查：上传校验提示、语音筛选选中、选项折叠、提交中态、成功跳转。

### 阶段 4：任务列表页 `/tasks`（默认首页）
**目标**：多任务总览，轻量概览，点击进详情。
**动作**：
1. 新建 `components/TasksListPage/{index,TasksTable,TaskRow,TaskCard}.tsx`（§10）。
2. 数据源：`useMyTaskIds` 取本地记录 → 逐条 `getTask` 取快照渲染；**不**调用 `listTasks`（ADR-0002）。
3. 实现：状态 Chip、迷你进度条（`MiniProgress`）、阶段、页数、时间；「查看」跳详情、「下载」仅完成态可用。
4. 低频轮询（约 10s 逐条刷新），`visibilitychange` 页面隐藏时暂停；本地 id 后端 404 时标记「已失效」可移除。
5. 空态引导跳 `/new`；响应式：PC 表格 / `<md` 卡片（`TaskCard`）。
6. 新建 `components/ui/{StatusBadge,MiniProgress,EmptyState}.tsx`；补 `messages` 的 `task` 文案。
**验证**：`pnpm build` / `pnpm lint` / `pnpm test:run` 绿 → 浏览器：空态、多条总览、轮询微动、点击进详情、失效 id 处理。

### 阶段 5：任务详情页 `/tasks/[id]`
**目标**：单个任务 SSE 实时进度 + 结果下载。
**动作**：
1. 新建 `components/TaskDetailPage/{index,ProgressOverview,StageSteps,ProgressLog,ResultCard,ErrorCard}.tsx`（§10）。
2. `index.tsx`：`useParams()` 取 `task_id` → 首屏 `getTask` 快照回填 → `useTaskProgress(taskId)` 订阅 SSE。
3. 状态视图：连接中骨架 / 进行中（阶段 Steps + 进度条 + ETA + 日志流自动滚底）/ 完成（`ResultCard` 下载）/ 失败（`ErrorCard` 重试）。
4. 断线重连：非终态断开显示「重新连接」按钮；`useTaskResult` 下载并捕获 409 / 410 / 404。
5. 任务不存在（快照 404）：显示提示 + 返回列表。
6. 补 `messages` 的 `detail` / `result` / `error` 文案。
**验证**：`pnpm build` / `pnpm lint` / `pnpm test:run` 绿 → 浏览器（后端或 mock SSE）：进度实时更新、完成下载、断线重连、失败重试、404。

### 阶段 6：打磨 + 测试收口
**目标**：响应式、动效、无障碍、测试覆盖全绿。
**动作**：
1. 三档断点细调（PC / 平板 / 手机）、动效统一（缓动与时长按 §3.2）、a11y（aria-label / 键盘焦点 / 对比度）。
2. 补全 e2e：扩展 `e2e/smoke.spec.ts`，覆盖 §12 第 3 条场景（mock 后端或起本地后端）。
3. 跑 `pnpm test:coverage`，补测试至达 §12.1 阈值且整体不回退。
**验证**：`pnpm build` / `pnpm lint` / `pnpm test:run` / `pnpm test:coverage` 全绿；后端可用时 `pnpm test:e2e` 通过。

### 阶段 7：浏览器验证 + 文档收口
**目标**：用 Trae 内置浏览器完成最终验证，同步文档与 ADR。
**动作**：
1. `pnpm dev` 起服务，用 Trae 内置浏览器按 §16 验证清单逐项过；发现问题当场修复并回归。
2. 同步文档（§17.4）：更新 `ppt-speech-nextjs/README.md`（启动 / 目录 / 测试 / 浏览器验证）；按需更新 `.trae/rules/` 规则。
3. 确认 `docs/adr/`：`0001`、`0002` 已存在；若实施中产生新架构决策（如改了后端契约、换了数据获取策略），**新增对应 ADR** 并更新 `docs/adr/README.md` 索引。
4. 若改过后端，确认 `api.md` 与后端测试已同步（§2.9）。
**验证**：§16 清单全过、无控制台报错 / hydration 警告；§20 自检清单全部勾选。

---

## 14. 验收标准

1. **视觉**：侧边栏 + 顶部条 + 卡片化主内容达到现代 SaaS 质感；明暗双主题可用且无闪烁。
2. **布局与导航**：侧边栏功能导航、当前项高亮、移动端抽屉、语言/主题/GitHub 均正常；三页路由切换流畅。
3. **主流程闭环**：`/new` 上传 .pptx → 选音/配置 → 提交 → 自动跳 `/tasks/[id]` → 看到 SSE 实时进度（阶段/百分比/页/日志）→ 完成后下载结果文件，全程无阻断。
4. **多任务总览**：`/tasks` 展示所有任务，迷你进度随轮询微动；点击任意行进入详情；支持查看/下载操作。
5. **异常处理**：非 pptx、超大文件、提交失败、SSE 断线（可重连）、结果未就绪/过期/失败、任务不存在，均有明确提示与可操作路径。
6. **国际化**：四语言切换后所有可见文案正确切换，且保持当前路由。
7. **响应式**：PC / 平板 / 手机三档布局正常，无溢出/拥挤。
8. **工程**：`pnpm build`、`pnpm lint`、`pnpm test:run` 全绿；既有测试不被破坏。
9. **代码质量**：组件/Hooks/Utils 分层清晰，单文件不臃肿，纯逻辑可测（符合 §18 工程规范）。
10. **测试覆盖度**：`pnpm test:coverage` 通过 §12.1 分级阈值；新增 API/纯函数/Hook 均有对应单测，整体覆盖率不回退。
11. **浏览器验证**：已用 Trae 内置浏览器完成 §16 清单验证，主流程/异常路径/响应式均通过，无控制台报错与 hydration 警告。
12. **文档与 ADR**：`docs/adr/` 已建立并记录本次信息架构决策；README 与相关规则文档已同步更新（§17）。

---

## 15. 风险与注意事项

1. **HeroUI v3 API 差异**：v3 为复合组件模式（如 `Select.Trigger`），与 v2 差异大；新增组件前先查 `@heroui/react` 导出与用法，避免误用属性（参考 `.trae/rules/heroui-rules.md`）。
2. **SSE**：`EventSource` 仅支持 GET、无自定义 header；当前进度接口为 GET 无鉴权，可直接用。需处理服务端关闭、网络断开的重连；终态后停止订阅避免泄漏。
3. **列表轮询**：`useTasksList` 轮询要在页面隐藏（`visibilitychange`）与组件卸载时清理，避免无谓请求；与详情页 SSE 互不干扰。
4. **语音列表性能**：Edge TTS 语音数百条，列表务必分页/虚拟/加载更多，避免首屏卡顿。
5. **下载文件**：结果接口返回二进制，用 `<a href download>`；错误码（409/410/404）需先判断或捕获，避免把错误 JSON 当文件下载。
6. **i18n 路由**：所有内部链接用 `@/i18n/navigation` 的 `Link`，语言切换后保持当前路由（已有封装）。
7. **后端可按需修改（非禁区）**：前端复用既有 `request`/`fetchVoices`/`useVoiceSource`/`useVoicesList`/`voiceFilter`，不无故破坏其签名与测试；但若实现前端功能确需后端配合（如新增字段、调整返回结构、扩展 SSE 事件），**允许修改后端代码与契约**——前提是同步更新 `api.md`、补后端测试、并在 ADR 记录变更（见 §17）。禁止「只改前端绕后端」导致长期不一致。
8. **任务身份靠 URL**：详情页 task_id 来自 `useParams`，不要依赖 localStorage 存当前任务，确保刷新/分享链接可恢复。
9. **无登录的隐私与持久性取舍**：不做鉴权意味着 `GET /api/v1/tasks` 返回全部任务、任何拿到 task_id 的人都可查看/下载该任务结果；「我的历史」仅靠浏览器 localStorage 记忆，清缓存 / 换设备 / 隐私模式即丢失。这是当前阶段明确接受的取舍（见 ADR-0002），前端列表只展示本地记录的任务，不主动拉取全部任务。

---

## 16. 浏览器调试与验证（Trae 内置浏览器）

代码编写完成后，**必须启动 Trae 内置浏览器进行调试与验证**，不能只依赖单元测试。

### 16.1 启动方式
- `pnpm dev` 起前端本地服务（默认 3000），用 Trae 内置浏览器打开 `http://localhost:3000`。
- 后端服务需同时可用（或对 `/api/v1/*` 做 mock），以便跑通提交 → 进度 → 下载闭环。

### 16.2 验证清单（逐项通过并截图/记录留存）
1. 默认进入 `/tasks`，空态引导「去创建一个」正确。
2. 侧边栏导航当前项高亮；主题切换无闪烁；语言切换保持当前路由。
3. 创建页 `/new`：拖拽/点击上传 `.pptx`；非 pptx / 超大 / 空文件的校验提示；语音筛选与选中；高级选项折叠。
4. 主流程闭环：提交成功 → 自动跳转 `/tasks/[id]` → SSE 进度实时更新（阶段 / 百分比 / 页数 / 日志滚动 / ETA）→ 完成后下载结果文件。
5. 列表页 `/tasks`：多任务总览、迷你进度随轮询微动、点击行进详情、下载按钮按状态启用/禁用。
6. 异常路径：SSE 断线 → 重连提示与按钮；结果未就绪(409)/过期(410)/失败(404)；任务不存在(404)。
7. 响应式：PC / 平板 / 手机三档（内置浏览器切换视口尺寸），移动端侧边栏抽屉可用。
8. 无控制台报错、无 React hydration 警告、无未捕获异常；Network 面板确认 API 与 SSE 请求正常。

### 16.3 调试手段
- 内置浏览器 DevTools：Console（报错/警告）、Network（API/SSE 请求与状态码）、Elements（布局/DOM）。
- 断点 / `console.log` 定位问题 → 修复 → 回归对应清单项。
- 可选用浏览器自动化（Playwright / browser-use agent）对清单做回归，减少重复手动操作。

### 16.4 产出
验证通过记录（可附截图），作为阶段 7 收口与最终验收的依据。

---

## 17. 文档与 ADR（架构决策记录）

### 17.1 新增 `docs/adr/`
- 在仓库根新建 `docs/adr/`，采用轻量 ADR（Architecture Decision Record）格式，记录本项目**重要的、不可逆的架构决策及其变更历史**。
- 命名：`NNNN-短标题.md`（四位递增编号），并维护 `docs/adr/README.md` 索引。
- 每条 ADR 包含：标题、状态、日期、背景、决策、备选方案与取舍、后果。

### 17.2 首条 ADR（本次立即创建）
`docs/adr/0001-frontend-information-architecture.md`：记录前端信息架构决策——从「单页工作台 + 独立 /tasks」演进为「左侧边栏 + 创建页 `/new` + 任务列表页 `/tasks` + 任务详情页 `/tasks/[id]`」，含背景、备选方案、决策理由、后果。

### 17.3 后续 ADR 触发条件
新增/调整路由结构、引入新状态管理方案、更换 UI 库、改变 SSE/轮询策略、任务身份承载方式变更、组件拆分粒度规则变更等，均需补一条 ADR，**先记录决策再落地实现**。

### 17.4 同步更新的文档
- `requirements.md`（本文档，作为实现方案源头）。
- `ppt-speech-nextjs/README.md`：补充本地启动、目录结构、测试与浏览器验证说明。
- `.trae/rules/` 下相关规则：与最终实现保持一致（如组件拆分规范落到 `frontend-global.md`）。
- 如前端功能需要后端配合，**可修改 `ppt-speech-python` 代码与 `api.md` 契约**（见 §2.9、§15.7）；接口/契约变更必须同步：更新 `api.md` + 补/改后端测试 + 前端适配 + ADR 记录，四者一致。
- 新增/升级依赖须提交 `pnpm-lock.yaml`，保证可复现；依赖选型遵循 §19。

---

## 18. 工程规范（组件与模块拆分）

强调**适度拆分过大的组件和模块**，避免单文件臃肿、职责混杂（遵循并细化 `frontend-global.md` 的「单一文件不过长」规则）。

### 18.1 单文件长度红线
- 单个 `.tsx`/`.ts` 源文件（不含测试）原则上 **≤ 300 行**；超过即评估拆分。
- 页面容器（`*/index.tsx`）允许略宽，但应只做**组合与状态聚合**，不内嵌大段 JSX 或业务逻辑。

### 18.2 组件拆分原则
- 一个组件只做一件事；页面级组件拆为「容器组件（状态/数据）+ 多个展示子组件」。
- 超过约 80 行 JSX，或出现 3 个以上独立视觉区块时，拆出子组件（参考 §10 组件清单的粒度）。
- 重复出现的 UI 片段（状态 Chip、进度条、空态、加载骨架）抽到 `components/ui/`。

### 18.3 逻辑下沉
- 可计算/可测试的纯逻辑（映射、校验、解析、格式化）放 `lib/utils/`。
- 副作用与状态放 `lib/hooks/`；网络请求放 `lib/api/`。
- 组件内**不直接写 fetch / SSE 细节**，只调用 hook；hook 内不写 JSX。

### 18.4 模块职责单一
- `lib/api/` 每个文件对应一个资源域（`voice.api.ts` / `task.api.ts` / `progress.sse.ts`），不混放。
- 类型集中在 `lib/types/`（`voice.ts` / `task.ts`），不散落各文件。
- 目录用 PascalCase 组件名，`index.tsx` 做桶导出；避免歧义默认导出（页面 `page.tsx` 除外）。

### 18.5 拆分时机与验证
- 实现阶段发现某文件膨胀时**立即拆分**，不等到收口阶段。
- 拆分后补全/迁移对应测试，确保 §12.1 覆盖率不回退。
- 拆分属架构决策时，同步更新 `docs/adr/`（§17）。

---

## 19. 包管理与依赖策略

### 19.1 包管理器
- 统一使用 **pnpm**（项目已为 pnpm 工作区，根有 `pnpm-workspace.yaml`，`ppt-speech-nextjs` 有 `pnpm-lock.yaml`；规则见 `.trae/rules/frontend-global.md`）。
- **禁止混用 npm / yarn**。安装依赖：`pnpm add <pkg>`（运行时）/ `pnpm add -D <pkg>`（开发）；CI / 复现安装：`pnpm install --frozen-lockfile`。
- `pnpm-lock.yaml` **必须提交**，保证团队与 CI 依赖版本一致、可复现。

### 19.2 优先用成熟依赖，避免造轮子
实现功能前先评估：能否用已有依赖（HeroUI / next-intl / 原生 Web API）实现；不能则**安装合适的成熟库**，不为通用能力手写重复实现。按需选用（非全部必装）：

| 能力 | 推荐方向 | 说明 |
| --- | --- | --- |
| 图标 | `lucide-react` | 轻量、树摇友好、类型完备，覆盖侧边栏/按钮/状态图标 |
| 通知 Toast | 优先 HeroUI 内置 Toaster；不足再 `sonner` | 提交成功/失败、错误提示 |
| 日期/时间/相对时间 | `date-fns` | 列表创建时间、日志时间戳格式化，小而专 |
| 文件大小/数字格式化 | `bytes` 或 `intl` 原生 | 上传文件大小展示 |
| 测试覆盖率 | `@vitest/coverage-v8` | §12.1 计划安装，加 `test:coverage` 脚本 |
| 滚动列表性能 | `@tanstack/react-virtual`（仅在语音列表确有卡顿时装） | Edge TTS 数百条语音的渲染优化 |

明确**不做**的：
- HTTP：复用 `lib/api` 基于 `fetch` 的现有封装，**不额外引入 axios**，除非出现明确的拦截器/重试需求。
- 状态管理：不引入 Redux / Zustand 等全局库，React state + hooks + URL/localStorage 足够（§9）。
- 不引入与 Next.js 16 / React 19 / Tailwind v4 不兼容的过时库。

### 19.3 选库与新增约束
- 选库标准：与 Next.js 16 + React 19 + Tailwind v4 兼容；有 TypeScript 类型；维护活跃（近半年有更新、Issue 响应正常）；体积合理（优先小而专，避免引入全家桶）。
- 新增依赖前先确认：是否可用 HeroUI / 原生实现替代；是否会与现有依赖冲突或显著增大产物体积。
- 新增依赖须同步：`package.json` + `pnpm-lock.yaml`（提交）+ 正确的导入与类型；如改变构建/运行行为，在 ADR 或文档中说明。
- 依赖升级遵循「最小必要」原则，不无故大范围升级；升级后跑通 `pnpm build` / `pnpm lint` / `pnpm test:run`。

---

## 20. 完成自检清单（Definition of Done）

实施完成前，Agent 必须逐项确认（对应 §14 验收标准 + §0.4 最终出口）：

- [ ] **视觉**：侧边栏 + 顶部条 + 卡片化主内容达现代 SaaS 质感；明暗双主题无闪烁。
- [ ] **导航**：侧边栏当前项高亮、移动端抽屉、语言/主题/GitHub 正常；三页路由切换流畅。
- [ ] **主流程闭环**：`/new` 上传 → 选音/配置 → 提交 → 自动跳 `/tasks/[id]` → SSE 实时进度 → 下载。
- [ ] **多任务总览**：`/tasks` 展示本地记录任务、迷你进度轮询微动、点击进详情、查看/下载操作正确。
- [ ] **异常处理**：非 pptx / 超大 / 空文件、提交失败、SSE 断线重连、结果 409/410/404、任务不存在 404 均有提示。
- [ ] **国际化**：四语言切换文案正确且保持当前路由。
- [ ] **响应式**：PC / 平板 / 手机三档无溢出 / 拥挤。
- [ ] **工程**：`pnpm build` / `pnpm lint` / `pnpm test:run` 全绿，既有测试未破坏。
- [ ] **覆盖度**：`pnpm test:coverage` 达 §12.1 阈值；新增 API/纯函数/Hook 均有单测，整体不回退。
- [ ] **浏览器验证**：Trae 内置浏览器按 §16 全过，无控制台报错与 hydration 警告。
- [ ] **文档与 ADR**：README / 规则已同步；`docs/adr/` 决策记录完整（含实施中新决策）。
- [ ] **包管理**：仅用 pnpm，`pnpm-lock.yaml` 已提交，无 npm/yarn 产物。

> 全部勾选 = 实施完成，可交付。
