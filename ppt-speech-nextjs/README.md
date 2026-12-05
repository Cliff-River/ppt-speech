# ppt-speech-nextjs

PPT 配音平台的前端：上传 `.pptx` → 选音 / 配置 → 提交 → SSE 实时进度 → 下载配音结果，
并在「任务列表」里用一条**多任务 SSE** 总览本地记录的所有任务进度。

配套后端：同仓库 `../ppt-speech-python`（FastAPI + Redis）。数据获取策略见
[`docs/adr/0003-frontend-data-strategy.md`](../docs/adr/0003-frontend-data-strategy.md)。

## 技术栈

- **Next.js 16**（App Router）+ **React 19** + **TypeScript**
- **Tailwind CSS v4** + **HeroUI v3**（`@heroui/react` / `@heroui/styles`）
- **next-intl 4**：四语言（`zh` / `en` / `fr` / `ja`），路由带 locale 前缀，切换保持当前路由
- **Vitest** + **React Testing Library**（单测 / 覆盖率），**Playwright**（E2E，真实后端闭环）
- 包管理：仅 **pnpm**

## 快速开始

### 方式一：仓库根 `make dev`（推荐，前后端一起起）

```bash
cd /path/to/ppt-speech
make dev
```

`make dev` 会自动注入 `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8210`、`PORT`、
`REDIS_HOST` / `REDIS_PORT`，同时启动后端（`uv run ppt-speech-server`，:8210）与前端（:3210）。
浏览器打开 <http://localhost:3210>。

> 前提：Redis 可用（默认 `127.0.0.1:6379`），以便跑通「提交 → 进度 → 下载」真实闭环。

### 方式二：单独启动前端

1. 确保后端 `:8210` 与 Redis 已起（后端 `cd ../ppt-speech-python && uv run ppt-speech-server`）。
2. 配置环境变量：复制 `.env.example` 为 `.env.local`（已 gitignore），确认
   `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8210`。
3. 启动：

   ```bash
   pnpm install
   pnpm dev
   ```

前端**直连**后端（不走 Next rewrite 代理，避免 SSE 被缓冲）；后端已开 CORS 允许
`localhost:3210` 与 `127.0.0.1:3210`。

## 环境变量

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | `http://127.0.0.1:8210` | 后端基地址（含 SSE 直连）。生产部署必须显式设置。 |

`.env.example` 已提交；本地用 `.env.local` 覆盖。

## 目录结构

```
app/[locale]/          # 路由：/tasks 列表、/new 创建、/tasks/[id] 详情（含 loading/error/not-found）
  new/_components/     #   创建页专用组件（上传 / 语音选择 / 高级选项）
  tasks/_components/   #   列表页专用组件（卡片 / 迷你进度）
  tasks/[id]/_components/ # 详情页专用组件（阶段 / 日志）
components/            # 跨页面共用组件
  layout/              #   AppShell / Sidebar / TopBar
  NavigationBar/       #   顶栏：语言 / 主题 / GitHub
  providers/           #   ThemeScript（无闪烁主题注入）
  ui/                  #   通用展示组件（TaskStatusBadge）
lib/
  api/                 # 资源域封装：task.api / voice.api / progress.sse / api（fetch 封装）
  hooks/               # 副作用与状态：useTasksList / useTaskProgress / useVoiceSource ...
  types/               # 集中类型：task（TaskSnapshot）/ voice
  utils/               # 纯逻辑：taskMeta / voiceFilter / taskHistory / storage / cn
  constants/           # 常量
i18n/                  # next-intl 路由 / request / 本地化导航（Link、useRouter）
messages/              # zh / en / fr / ja 文案
e2e/                   # Playwright E2E（smoke / navigation / create-flow）+ fixtures
tests/                 # 测试辅助（renderWithProviders）与集成测试
```

> 工程规范：单源文件 ≤ 300 行；纯逻辑下沉 `lib/utils`，副作用在 `lib/hooks`，网络在 `lib/api`，
> 组件只调用 hook 不直写 fetch/SSE。详见 `.trae/rules/frontend-global.md`。

## 测试

```bash
pnpm test:unit        # 单测（排除 integration，无需联网/真实服务）
pnpm test:coverage    # 全量测试 + v8 覆盖率，不达标即失败（阈值见 vitest.config.mts）
pnpm test:e2e         # Playwright E2E（真实后端闭环），需前后端已起
```

覆盖率分级阈值（`vitest.config.mts`）：`lib/api` / `lib/utils` / `lib/types` ≥ 90%，
`lib/hooks` ≥ 80%，`components/**` ≥ 70%。

> **E2E 运行提示**：Trae 环境会注入 `CI=true`，会让 Playwright 尝试自行拉起 :3210 并与已有 dev
> 冲突。复用现有服务器时请用 `CI= pnpm test:e2e`（`reuseExistingServer` 生效）。
> `pnpm lint` / `build` / `test` / `dev` 在沙箱内可能报 "sandbox backend failed"，
> 需关闭沙箱执行。

## 浏览器验证

按 [`../docs/spec.md`](../docs/spec.md) §9.6，用 Trae 内置浏览器走查：

1. `/` → 重定向到 `/<locale>/tasks`，空态引导「去创建一个」。
2. 侧边栏当前项高亮；主题切换无闪烁；语言切换保持当前路由（zh/en/fr/ja）。
3. `/new`：拖拽/点击上传 `.pptx`；非 pptx / 超大 / 空文件校验；语音筛选与选中；高级选项折叠。
4. 主流程闭环：提交 → 自动跳 `/tasks/[id]` → SSE 实时更新（阶段 / 百分比 / 页 / 日志 / ETA）→ 完成后下载。
5. `/tasks`：多任务总览，迷你进度随多任务 SSE 实时微动（无轮询）；点击进详情；下载按钮按状态启用。
6. 异常：SSE 断线重连、结果 409/410/404、任务不存在 404（走 `notFound()`，不手写 404）。
7. 响应式 PC / 平板 / 手机三档；无控制台报错、无 hydration 警告。

E2E 套件（`e2e/`）对上述主流程与导航做了自动化回归。

## 相关文档

- 设计与规范：[`../docs/spec.md`](../docs/spec.md)
- 架构决策：[`../docs/adr/`](../docs/adr/)（0001 信息架构 / 0002 无鉴权 / 0003 数据获取策略）
- 后端 API：[`../ppt-speech-python/docs/api.md`](../ppt-speech-python/docs/api.md)
