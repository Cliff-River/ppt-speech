# ADR-0004：国际化方案 —— next-intl + `app/[locale]` 路由段

- 状态：已采纳（2026-12-07 补记）
- 日期：2026-12-04
- 决策者：作者（历史实现回顾补记）
- 关联文档：`docs/spec.md` §5.1、§7、§8.2；ADR-0001

## 背景

项目是面向开源受众的配音平台，界面不能只有中文。前端初版实现（2026-12-04）即要求支持多语言，且必须满足：

1. 服务端渲染出的文案就是目标语言，不能先渲染中文再由客户端替换（会闪烁且不利于索引）；
2. 语言要体现在 URL 上，分享出去的链接打开后仍是同一语言；
3. 切换语言停留在当前页面，而不是回到首页；
4. 文案量会持续增长，需要按域组织，并且能发现某个语言缺 key。

## 决策

采用 **next-intl + `app/[locale]/` 动态路由段**：

- **语言集**：`zh`（默认）、`en`、`fr`、`ja`，集中定义在 `i18n/routing.ts` 的 `defineRouting` 中。
- **语言检测**：`localeDetection: true`，按 Cookie `NEXT_LOCALE` → `Accept-Language` 顺序匹配，未命中回落 `zh`；`localePrefix` 用 next-intl 默认值 `always`，URL 始终带语言前缀（`/zh/...`、`/en/...`）。
- **中间件**：Next.js 16 的 `proxy.ts` 调 `createMiddleware(routing)` 完成语言重定向与 Cookie 写入；matcher 排除 `/api`、`/trpc`、`/_next`、`/_vercel` 以及含点路径（静态资源）。
- **请求配置**：`i18n/request.ts` 用 `next/root-params` 读取根段 locale，`hasLocale` 校验，非法 locale 直接 `notFound()`；消息文件从 `messages/{locale}.json` 动态 import。
- **站内导航**：`i18n/navigation.ts` 用 `createNavigation(routing)` 导出 `Link` / `useRouter` / `usePathname` / `redirect` / `getPathname`。**禁止**直接用 `next/link` 指站内路径，否则丢失语言前缀（会跳到无前缀 URL 再被重定向，语言可能变成默认值）。
- **文案组织**：按域命名空间（`nav`、`pages`、`upload`、`voice`、`options`、`task`、`progress`、`error`、`home`、`about` 等），四个 locale 文件必须同步新增 key。

## 备选方案与取舍

- **方案 A（被否）**：不做国际化，只提供中文。
  - 优点：零成本，文案直接写死。
  - 缺点：开源项目受众受限；后端支持的 `zh-HK` / `en-US` 等语音能力无法体现，产品价值被削弱。

- **方案 B（被否）**：纯客户端 i18n（React Context + 运行时切文案，URL 不变）。
  - 优点：路由结构简单，不加语言前缀。
  - 缺点：SSR 只能输出默认语言，首屏闪烁；分享链接不带语言；同一 URL 对应多语言内容，不利于索引；切换语言还要额外处理 SEO。

- **方案 C（被否）**：多语言独立站点或子域（`en.xxx.com`）。
  - 优点：隔离彻底。
  - 缺点：构建、部署、DNS/证书与缓存全部乘以语言数，当前规模不划算。

- **方案 D（采纳）**：locale 作为 URL 首段 + next-intl。
  - 优点：语言在 URL 中可见、可分享、可缓存；按 locale 服务端渲染，无闪烁；语言切换保持当前路径；文案 key 集中在 JSON，缺 key 易发现。
  - 代价：所有页面路由与站内链接都要感知 locale（见下方约束）。

## 后果

- 正面：
  - URL 自带语言，分享链接、刷新、SSR 结果一致。
  - 语言选择记为 Cookie，下次访问保持上次选择。
  - 切换语言保留当前页面路径与查询参数。
  - 文案集中管理，四语言缺失一眼可见。
- 负面 / 代价：
  - 所有页面文件必须放进 `app/[locale]/`，根级 `app/page.tsx` 不再存在（由 `proxy.ts` 重定向到默认语言）。
  - 每个新增文案 key 要在四个 `messages/*.json` 中同步，漏一个就是该语言下的空白/回退。
  - 站内跳转必须用 `@/i18n/navigation`，误用 `next/link` 会丢前缀。
- 约束：
  1. 新增页面必须放在 `app/[locale]/` 下，否则拿不到 locale 与文案。
  2. 站内导航一律用 `@/i18n/navigation` 的 `Link` / `useRouter`（`docs/spec.md` §8.2 第 7 条）。
  3. `progress.stage`（单数）是**字符串** label，不能对它深合并 object（会静默 no-op）；阶段文案放 `progress.stages.*`（复数）。
  4. 修改 `messages/*.json` 用深合并 + `JSON.parse` 校验，避免破坏 JSON；四个 locale 同步。
  5. `proxy.ts` 的 matcher 新增非页面路由前缀时要同步排除，否则会被语言重定向。
