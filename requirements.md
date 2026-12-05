# 语音筛选、上传区、首页与关于页改造方案

> **执行模式（Agent 必读）**
> - 本文档是**一次性执行规范**：Agent 必须在同一轮内完成第 3–11 节的全部改动（前端 + `voices.json` 派生字段），不得只做其中一批、也不得每完成一步就停下来等确认。
> - 第 9 节按阶段 0–6 组织执行顺序；提交分组为 2 个 commit，不代表分两次执行或分两次交付。
> - 全部开发完成后**必须**启动 `pnpm dev` 并用 Trae 内置浏览器实测与调试（第 9 节阶段 6），控制台无 error / hydration 警告才算完成；未通过浏览器验证不得提交或结束。
> - 执行顺序、易踩坑与完成定义见文末「附录 A / 附录 B」；第 3–11 节是需求与设计正文，冲突时以「代码现状 + 附录 A」为准，并在 commit message 里说明取舍。
> - 范围：前端 `ppt-speech-nextjs` 为主；后端仅新增 `voices.json` 的派生字段，任务创建契约（一个任务一个 `voice_name`）不变。不改与本方案无关的文件，不新增文档。

## 1. 问题与目标

| # | 现状问题 | 目标 |
| --- | --- | --- |
| 1 | 四个下拉未选时都只显示「全部」，看不出筛选维度 | 触发器显示「性别：不限」「语言：不限」等，维度可辨识 |
| 2 | 「地区」下拉直接列 `zh-CN` / `en-US` 这类完整 Locale，与「语言」重复 | Locale 拆成 `语言` + `地区` 两段分别筛选，地区只保留 `CN`/`US`/`TW` 等区域码 |
| 3 | 语言下拉 75 项纯字母序，常用语种难找 | 中 / 英 / 法 / 日置顶，其余按字母序 |
| 4 | 无法筛出「多语言（Multilingual）」语音 | 增加「仅多语言」勾选，一键筛出可跨语种朗读的语音并直接选取 |
| 5 | 上传区是灰白虚线框，视觉平淡 | 用主色/强调色渐变、图标容器、hover 与拖拽态提升质感 |
| 6 | 筛选与列表上下堆叠，宽屏横向空间浪费 | ≥768px 改为左栏筛选 + 右栏语音列表，窄屏保持堆叠 |
| 7 | 没有首页入口，访问根路径直接跳到任务列表 | 新增首页 Home 并作为默认落地页 |
| 8 | 缺少详细介绍项目的独立页面 | 新增 `/about` 关于页，从顶栏「关于」与首页「了解更多」进入 |

补充说明（已与需求方确认）：
- 第 4 条不是「多选语言」或「批量生成多语言任务」，而是**订阅语音自身支持多种语言朗读**（ShortName 带 `Multilingual`）。
- 地区下拉统一字母序，不做中文地区置顶。
- 未选择时的默认值显示为「维度名：不限」，在触发器内呈现，不是外置标签。

## 2. 现状事实（已核查）

- 组件：[VoiceFilters.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/%5Blocale%5D/new/_components/VoicePicker/VoiceFilters.tsx) 使用 HeroUI v3 `Select`，触发器只渲染 `value ?? allLabel`。
- 纯逻辑：[voiceFilter.ts](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/lib/utils/voiceFilter.ts) 中 `filterVoices` / `getVoiceFilterOptions`；筛选项派生字段为 `genders / languages / locales / categories / personalities`。
- 类型：[voice.ts](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/lib/types/voice.ts) 的 `VoiceFilters.locale` 存完整 Locale。
- Hook：[useVoicesList.ts](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/lib/hooks/useVoicesList.ts) 只做状态与派生，无需结构性改动。
- 数据：`voices.json` 共 322 条、142 个 Locale、75 个语言；`Language` 与 `Locale` 首段**完全一致**（已验证 0 例外）。
- 多语言语音共 12 条：`en-AU-WilliamMultilingualNeural`、`en-US-{Andrew,Ava,Brian,Emma}MultilingualNeural`、`fr-FR-{Vivienne,Remy}MultilingualNeural`、`de-DE-{Seraphina,Florian}MultilingualNeural`、`it-IT-GiuseppeMultilingualNeural`、`ko-KR-HyunsuMultilingualNeural`、`pt-BR-ThalitaMultilingualNeural`。
- 特殊 Locale：`zh-CN-liaoning`、`zh-CN-shaanxi`、`iu-Latn-CA`、`iu-Cans-CA`。
- i18n 已存在但未使用的键：`voice.multilingual`（"仅多语言（Multilingual）"）。

## 3. 方案设计

### 3.1 响应式页面布局（宽屏左右分栏）

断点取 `md`（768px）：宽屏左栏放筛选控件、右栏放语音列表；窄屏维持上下堆叠。不取 1024px 的原因：侧边栏在 `lg` 才出现（`main` 让出 260px），若等到 `lg` 再分栏，届时可用内容宽度反而只有约 660px，分栏收益被抵消；按 `md` 分栏在 768–1023px（无侧边栏，内容约 680–930px）与 ≥1024px（有侧边栏，内容约 660px）都成立。

宽屏（≥768px，视口 768 时卡片内宽约 680px）：

```
┌──────────────────────────────────────────────────────────────────┐
│  上传并开始                                                       │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │  ⬆  拖拽文件到此处，或点击选择   ·  支持 .pptx / ≤100 MB    │  │
│  └────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│  语音选择                                                         │
│  请选择一个语音用于配音                                            │
│  最近使用： [晓晓] [Ava] [Vivienne]                                │
│                                                                  │
│  ┌─ 左栏 · 筛选（280px）─────────┐  ┌─ 右栏 · 语音列表 ──────────┐ │
│  │ [ 关键字搜索…        ] [↺]   │  │ ○ 晓晓 zh-CN · F [多语言]✓ │ │
│  │ [性别：不限▾] [语言：不限▾]   │  │ ○ Andrew en-US · M         │ │
│  │ [地区：不限▾] [风格：不限▾]   │  │ ○ Vivienne fr-FR [多语言]  │ │
│  │ [☐ 仅多语言（Multilingual）]  │  │ ○ Yunjian zh-CN · M        │ │
│  │                               │  │ ○ Ava en-US · F [多语言]   │ │
│  └───────────────────────────────┘  │ …                          │ │
│              ← 左栏 ≥1024px 吸顶     │ [ 加载更多 ]               │ │
│                                      └────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│  高级选项：语速 / 自动翻页 / 延迟                                  │
└──────────────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────────────┐
│                           提交任务                                │
└──────────────────────────────────────────────────────────────────┘
```

窄屏（<768px，现有堆叠顺序不变）：

```
语音选择
最近使用： [晓晓] [Ava] [Vivienne]
[ 关键字… ]            [ 重置筛选 ]
性别：不限 ▾        语言：不限 ▾
地区：不限 ▾        风格：不限 ▾
☐ 仅多语言（Multilingual）
┌────────────────────────────────┐
│ 语音列表（≤420px 独立滚动）     │
└────────────────────────────────┘
```

布局规则：
- 容器：[new/_components/index.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/%5Blocale%5D/new/_components/index.tsx#L167) 的 `mx-auto max-w-3xl` 放宽为 `max-w-4xl`（仅该页），保证左栏两列筛选与右栏列表都可读；外层 `AppShell` 的 `max-w-7xl` 不动。宽屏 `md:grid md:grid-cols-[280px_minmax(0,1fr)] md:items-start md:gap-4`，`md` 以下为现有单列 `space-y-3`。
- 标题与「最近使用」横跨两栏，置于网格上方；筛选控件与语音列表分别落在左右两栏。
- 左栏 `lg:sticky lg:top-4 lg:self-start`（仅 ≥1024px 吸顶，避免手机横屏等矮视口里超长左栏无法滚动到底）；内部 `space-y-3`。
- 左栏筛选网格：**宽屏与窄屏都是两列**（`grid grid-cols-2 gap-2`，删掉现有的 `lg:grid-cols-4`），即「性别 / 语言」「地区 / 风格」各占一行；关键字输入框与重置按钮同一行（`flex gap-2`，重置为图标按钮），多语言勾选整行（`col-span-2`）。
- 左右栏宽度：左栏固定 280px；768px 视口下（`px-6`，内容约 720px）右栏约 424px，1024px 视口下（侧边栏 260 + `px-8`，内容约 660px）右栏约 404px；列表行允许名称截断与 Chip 换行。
- 右栏列表：宽屏 `md:max-h-[calc(100vh-16rem)]`（随视口收放，避免与整页滚动形成双层滚动条，数值按实测微调），窄屏沿用 `max-h-[420px]`；加载 / 空态 / 错误态仍占据右栏整块。
- 分栏容器加 `data-testid="voice-split-layout"`，供测试断言结构，不依赖 Tailwind 类名。

### 3.2 触发器显示筛选维度

- 新增 i18n 键 `common.filterTrigger`：
  - zh / ja：`"{label}：{value}"`
  - en：`"{label}: {value}"`
  - fr：`"{label} : {value}"`
- 未选择时的取值文案由「全部」改为「**不限**」（新增 `common.unlimited`：不限 / Any / Indifférent / 指定なし），读起来就是筛选条件本身，且比「性别：全部」更短，窄屏两列不易截断。
- `FilterSelect` 触发器文案：`t("filterTrigger", { label, value: 当前值 ?? t("unlimited") })`，即「性别：不限」「语言：中文」「地区：CN」「风格：Friendly」。
- 取值显示名与选项一致：语言下拉选项为 `中文 (zh)`，触发器只显示显示名 `中文`（`LANGUAGE_DISPLAY_NAMES[value] ?? value`），避免选中后回退成语言码；其余维度直接用原始值。
- 视觉区分：维度名用 `text-default-400`，取值用 `text-foreground`（已选中）/ `text-default-500`（不限）；整行 `truncate`，并在触发器上加 `title` 显示完整文案，防止窄屏截断后不可读（触屏无 hover，仍以缩短文案为主要手段）。
- 实现约束：现有触发器是 `<Select.Value>{value ?? allLabel}</Select.Value>`，双色需要把两个 `span` 放进 `Select.Value`；HeroUI v3 的 `Select.Value` 是否透传任意子节点未验证，**以 `pnpm build` 类型检查为准**，不支持则退回单色文案（维度 + 取值拼成字符串），不阻塞功能。
- 无障碍：保留现有 `aria-label={label}`，读屏逻辑不变。
- 布局：触发器保持 `h-10` 一致高度；筛选网格始终两列（宽屏在左栏内、窄屏在页面内），见 3.1。

### 3.3 Locale 拆成语言 + 地区

派生规则（纯函数，放 `lib/utils/voiceFilter.ts`）：

```ts
/** Locale 拆段：语言 + 地区；地区取从末尾找到的第一个 2 位字母/3 位数字区域码。 */
export function splitLocale(locale: string): { language: string; region: string } {
  const [language, ...rest] = locale.split("-");
  const region = [...rest].reverse().find((seg) => /^([A-Z]{2}|\d{3})$/.test(seg)) ?? "";
  return { language, region };
}
```

结果示例：`zh-CN → { zh, CN }`、`zh-CN-liaoning → { zh, CN }`、`iu-Latn-CA → { iu, CA }`。

类型与状态变更：
- `VoiceFilters.locale: string | null` → **`region: string | null`**（语义由「完整 Locale」改为「区域码」）。
- `VoiceFilterOptions.locales` → **`regions`**（去重 + 字母序）。
- 新增 `VoiceFilters.multilingualOnly: boolean`，默认 `false`。
- `filterVoices`：
  - 语言条件仍比对 `voice.Language`（已验证等于 Locale 首段）。
  - 地区条件改为 `splitLocale(voice.Locale).region === region`。
  - 关键字匹配保持匹配 `Locale` 全文，因此输入 `CN` / `zh-CN` 仍可命中。
- UI 文案沿用已有 `voice.region.label`（地区）。

排序：`regions` 全部 `localeCompare` 字母序；不置顶中文地区。

### 3.4 中 / 英 / 法 / 日置顶

新增 `lib/constants/voiceFilters.ts`：

```ts
export const PINNED_LANGUAGE_ORDER = ["zh", "en", "fr", "ja"] as const;
export const LANGUAGE_DISPLAY_NAMES: Record<string, string> = {
  zh: "中文", en: "English", fr: "Français", ja: "日本語",
};
```

- `getVoiceFilterOptions` 中对 `languages` 采用「置顶优先 + 其余字母序」排序：

```ts
type LanguageCode = (typeof PINNED_LANGUAGE_ORDER)[number];
const byPinned = (a: string, b: string) => {
  const ia = PINNED_LANGUAGE_ORDER.indexOf(a as LanguageCode);
  const ib = PINNED_LANGUAGE_ORDER.indexOf(b as LanguageCode);
  if (ia !== -1 || ib !== -1) {
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  }
  return a.localeCompare(b);
};
```

- 下拉选项展示为 `中文 (zh)`、`English (en)`…（仅显示名，filter 值仍是语言码）；其余语言原样显示码值。
- 语言显示名使用各语言母语写法，不参与 i18n 翻译，避免四个 locale 反复维护。
- 若某置顶语言在数据中不存在，自动跳过（`PINNED` 只影响已存在的项）。

### 3.5 「仅多语言（Multilingual）」勾选

- 判定改为**优先读数据字段**，正则只作兜底（避免上游命名约定变化导致筛选静默失效）：

```ts
/** 数据层字段优先；老数据/旧接口缺字段时回退到命名匹配。 */
export const isMultilingualVoice = (voice: Voice): boolean =>
  voice.Multilingual ?? /multilingual/i.test(voice.ShortName);
```

- 数据侧：`ppt-speech-python` 生成 `voices.json` 的脚本新增派生字段 `"Multilingual": true|false`（由音色名或上游元数据判定），API 返回结构随之多一个布尔字段；不改任务创建契约。
- 前端：`Voice` 类型加可选 `Multilingual?: boolean`，字段缺失时走正则兜底，前后端可各自独立上线。
- 筛选：`multilingualOnly === true` 时仅保留 `isMultilingualVoice` 为真的语音（当前 12 条）；与性别/语言/地区/风格为 AND 关系。
- UI：在四个下拉下方新增一行，左侧 HeroUI `Checkbox`，文案复用已有 `voice.multilingual`；勾选即「一键」把列表收窄到多语言语音，点选条目即完成配音音色选择。
- 列表标识：`VoiceList` 条目在多语言语音旁增加 `Chip`「多语言」（新增 i18n 键 `voice.multilingualBadge`），未勾选筛选时也能识别。
- 重置：`resetFilters` 一并把 `multilingualOnly` 复位为 `false`。
- 空结果：叠加语言筛选后可能无结果，沿用现有 `voice.empty` 空态，不新增逻辑。
- HeroUI `Checkbox` 在本项目尚无使用先例，实施时按 `node_modules/@heroui/react/dist/components/checkbox/checkbox.d.ts` 的组合（`Checkbox` / `Checkbox.Control` / `Checkbox.Indicator` / `Checkbox.Content`）落地，并以 `pnpm build` 的类型检查为准；若组合属性不匹配，退回原生 `<label><input type="checkbox" className="accent-primary" /></label>`（项目规则允许原生补齐）。

### 3.6 上传区视觉升级

在 `app/globals.css` 的 `@layer components` 新增（与既有 `.card-hover` / `.text-gradient` 同风格）：

```css
.upload-zone {
  border: 2px dashed color-mix(in oklab, var(--app-primary) 28%, var(--border));
  background:
    radial-gradient(120% 120% at 50% 0%,
      color-mix(in oklab, var(--app-primary) 10%, transparent), transparent 70%),
    linear-gradient(135deg,
      color-mix(in oklab, var(--app-primary) 6%, transparent),
      color-mix(in oklab, var(--app-accent) 8%, transparent));
  transition: border-color .2s ease, box-shadow .2s ease, transform .2s ease;
}
.upload-zone:hover {
  border-color: color-mix(in oklab, var(--app-primary) 55%, var(--border));
  box-shadow: 0 14px 34px -20px color-mix(in oklab, var(--app-primary) 60%, transparent);
}
.upload-zone:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--app-primary) 35%, transparent);
}
.upload-zone[data-dragging="true"] {
  border-color: var(--app-primary);
  background: color-mix(in oklab, var(--app-primary) 12%, transparent);
}
.upload-icon {
  background: linear-gradient(135deg, var(--app-primary), var(--app-accent));
  box-shadow: 0 10px 24px -12px color-mix(in oklab, var(--app-primary) 70%, transparent);
}
.upload-zone:hover .upload-icon { transform: translateY(-2px) scale(1.04); }
```

`FileUpload.tsx` 改动：
- 未选文件态：容器改用 `.upload-zone`，加 `data-dragging={dragging}`；图标从裸 `UploadCloud` 换成 56×56 圆角渐变容器 + 白色图标；主文案 `font-medium text-foreground`，副文案 `text-xs text-default-500`；补一行 `.pptx` 浅色徽标（用 `Chip` 或纯样式 span）强化格式提示。
- 已选文件态：卡片加 `border-primary/25 bg-primary/[0.04]`，左侧图标容器同样用 `.upload-icon`，与未选态呼应。
- 禁用态：`opacity-60 cursor-not-allowed`，hover 效果在 disabled 时关闭。
- 暗色主题：全部颜色由 `--app-primary` / `--app-accent` / `--border` 混色派生，随主题自动切换；动效受 `globals.css` 中 `prefers-reduced-motion` 全局降级覆盖。

### 3.7 语音列表缓存（首页与新建页共享）

- 现状：`/new` 与首页都会调用 `useVoiceSource()`，各自请求一次 `/api/v1/voices`（约 322 条）；`fetchVoices` 当前签名为 `(options?: RequestInit)`，`refresh()` 无参调用它。
- 方案：`fetchVoices(options?: RequestInit & { force?: boolean })`，请求前剥掉自定义的 `force` 再交给 `request()`；模块级缓存记录 `{ data, expiresAt }` 与在途 Promise，命中时复用。
- `useVoiceSource` 的 `refresh()` 改为调用 `fetchVoices({ force: true })`（用户主动重试应绕过缓存）；首屏加载不带 `force`，走缓存。
- 只缓存成功结果；失败不缓存，保证「重试」立即可用。
- 不引入全局 Provider：缓存对调用方透明，页面代码零改动。

## 4. 变更清单

| 文件 | 变更 |
| --- | --- |
| [lib/types/voice.ts](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/lib/types/voice.ts) | `locale` → `region`；新增 `multilingualOnly: boolean`；`Voice` 增加 `Multilingual?: boolean` |
| [lib/utils/voiceFilter.ts](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/lib/utils/voiceFilter.ts) | 新增 `splitLocale` / `isMultilingualVoice`（字段优先、正则兜底）/ 置顶排序；`locales` → `regions`；接入新筛选条件 |
| `lib/constants/voiceFilters.ts`（新增） | `PINNED_LANGUAGE_ORDER`、`LANGUAGE_DISPLAY_NAMES` |
| [lib/hooks/useVoicesList.ts](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/lib/hooks/useVoicesList.ts) | 默认筛选条件随类型自动扩展（基本无改动） |
| [lib/api/voice.api.ts](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/lib/api/voice.api.ts) | 语音列表缓存（TTL 5 分钟，`{ force }` 绕过，剥掉自定义字段后再发请求） |
| [lib/hooks/useVoiceSource.ts](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/lib/hooks/useVoiceSource.ts) | `refresh()` 改为 `fetchVoices({ force: true })` |
| `ppt-speech-python` 的 voices 生成脚本 + `voices.json` | 新增派生字段 `Multilingual`（不影响任务创建契约） |
| [VoiceFilters.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/%5Blocale%5D/new/_components/VoicePicker/VoiceFilters.tsx) | 触发器文案（维度 + 不限 + 语言显示名）、地区选项、多语言勾选；筛选网格去掉 `lg:grid-cols-4`，统一两列；搜索与重置同一行 |
| [VoicePicker/index.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/%5Blocale%5D/new/_components/VoicePicker/index.tsx) | 宽屏左右分栏（左 280px，筛选两列）：标题/最近使用跨栏，筛选进左栏、列表进右栏，左栏 sticky；容器加 `data-testid="voice-split-layout"` |
| [new/_components/index.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/%5Blocale%5D/new/_components/index.tsx) | 页面容器 `max-w-3xl` → `max-w-4xl` |
| [VoiceList.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/%5Blocale%5D/new/_components/VoicePicker/VoiceList.tsx) | 多语言 Chip 标识；宽屏列表高度 `md:max-h-[calc(100vh-16rem)]` |
| [FileUpload.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/%5Blocale%5D/new/_components/FileUpload.tsx) | 上传区结构与样式 |
| [app/globals.css](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/globals.css) | 新增 `.upload-zone` / `.upload-icon` |
| `messages/{zh,en,fr,ja}.json` | 新增 `common.filterTrigger`、`common.unlimited`、`voice.multilingualBadge` |

不在本次范围：任务创建契约（仍为单 `voice_name`）、`Voice` 基础字段结构（仅新增可选 `Multilingual`）、草稿（draft）结构。后端只改 `voices.json` 的派生字段，不改接口行为。

## 5. i18n 文案

| 键 | zh | en | fr | ja |
| --- | --- | --- | --- | --- |
| `common.filterTrigger` | `{label}：{value}` | `{label}: {value}` | `{label} : {value}` | `{label}：{value}` |
| `common.unlimited` | 不限 | Any | Tous | 指定なし |
| `voice.multilingualBadge` | 多语言 | Multilingual | Multilingue | 多言語 |

注意事项：
- `voice.language` / `voice.region` / `voice.style` 是**对象**，`voice.multilingual` 是**字符串**，新增键不得与同名对象/字符串冲突（参见项目规则第 3 条）。
- 只做键级追加，用深合并后 `JSON.parse` 校验四个文件，避免破坏 JSON。

## 6. 测试计划

单测（Vitest）：
- `lib/utils/voiceFilter.test.ts`
  - `splitLocale`：`zh-CN`、`zh-CN-liaoning`、`iu-Latn-CA`、空地区。
  - `filterVoices`：`region` 过滤、`multilingualOnly` 过滤、与语言/性别/风格组合的 AND 行为。
  - `isMultilingualVoice`：带 `Multilingual: true` 的语音为真；缺字段时回退正则匹配 `ShortName`。
  - `getVoiceFilterOptions`：`regions` 去重排序；`languages` 前四项为 `zh,en,fr,ja` 且其余字母序。
- `lib/hooks/useVoicesList.test.ts`：默认条件含 `multilingualOnly: false`；`setFilters({ multilingualOnly: true })` 后结果只剩多语言语音。
- `lib/api/voice.api.test.ts`：连续两次 `fetchVoices()` 只发一次请求；`force` 绕过缓存；失败不写缓存。
- `VoiceFilters.test.tsx`：四个触发器文案为「性别：不限」等；勾选多语言触发 `onChange({ multilingualOnly: true })`；语言下拉首项为「中文 (zh)」。
- `VoiceList.test.tsx`：多语言语音渲染「多语言」Chip，普通语音不渲染。
- `VoicePicker/index.test.tsx`、`new/_components/index.test.tsx`：mock 的 `VoiceFilterOptions` 由 `locales` 改为 `regions`，`filters` 增加 `multilingualOnly`；断言 `data-testid="voice-split-layout"` 存在且「筛选区在列表区之前」的 DOM 顺序（**不**断言 Tailwind 类名）。

E2E / 手动：
- 打开 `/zh/new`：确认四个下拉文案带维度名；语言下拉前四项为中/英/法/日；地区下拉只出现区域码。
- 视口 768–1023px 已为左右分栏（此时无侧边栏），≥1024px 侧边栏出现后仍为分栏且左栏吸顶；<768px 回落到上下堆叠、筛选两列。
- 勾选「仅多语言」→ 列表只剩多语言语音并带标识；切换语言后组合筛选正确。
- 上传区 hover / 拖拽 / 键盘聚焦 / 暗色主题视觉检查。

## 7. 验收标准

1. 宽度 ≥768px 时语音区为左右分栏：左栏筛选、右栏语音列表；<768px 回落到上下堆叠且筛选两列；≥1024px 起左栏吸顶。
2. 筛选项每行两个：宽屏时「性别 / 语言」「地区 / 风格」各一行，关键字输入框与重置按钮同一行，多语言勾选整行；窄屏同样两列。
3. 四个下拉在未选择时分别显示「性别：不限」「语言：不限」「地区：不限」「风格：不限」。
4. 「地区」下拉不再出现 `zh-CN` 形式，而是 `CN` / `HK` / `TW` / `US` 等；选 `CN` 能同时命中 `zh-CN`、`zh-CN-liaoning`、`zh-CN-shaanxi`。
5. 语言下拉前四项固定为中文、English、Français、日本語，其余字母序。
6. 勾选「仅多语言（Multilingual）」后列表与数据中 `Multilingual` 为真的条数一致（当前 12 条），列表项带「多语言」标识，点击即可选中用于配音。
7. 上传区具备渐变底色、渐变色图标块、hover 抬升与拖拽高亮，亮/暗主题均正常。
8. `pnpm lint`、`pnpm test:unit`、`pnpm build` 全部通过；覆盖率不低于现有阈值（`lib/utils` ≥ 90%、`lib/hooks` ≥ 80%、`components/**` ≥ 70%）。

## 8. 风险与边界

- `zh-CN-liaoning` / `zh-CN-shaanxi` 合并到地区 `CN`，无法再单独筛方言变体；如需区分，后续可把地区改为 `CN (Liaoning)` 形式。
- `iu-Latn-CA` 的书写系统段（`Latn`）被丢弃，地区取 `CA`；当前数据下无歧义。
- 触发器文案已由「全部」缩短为「不限」，窄屏更稳；仍保留 `truncate` + `title` 兜底。
- `Multilingual` 字段需与后端数据产物同步；前端保留正则兜底，旧数据下行为不变。
- voices 缓存 TTL 为 5 分钟，后端新增音色后最多延迟一个 TTL 才在列表出现；可用手动刷新/重启页面绕过。
- HeroUI `Checkbox` 组合属性未经本项目验证，需以 `pnpm build` 类型检查为准，失败则退回原生实现。
- 「仅多语言」与语言/地区筛选叠加可能得到空列表，属预期行为，沿用现有空态文案。
- 页面容器放宽为 `max-w-4xl`：768px 视口下右栏约 424px，1024px 时侧边栏占 260px、右栏约 404px；列表行允许名称截断与 Chip 换行，实测拥挤再回调左栏宽度或改为单列筛选。
- 左栏在 768–1023px 不吸顶，只有 ≥1024px 才 `sticky`，避免手机横屏等矮视口下超长左栏滚动不到底。

## 9. 执行计划（Agent 单次运行）

**一轮内跑完阶段 0–6，中间不停下等确认。** A/B 只是 commit 分组：commit 1 覆盖阶段 1–4（对应 3.x），commit 2 覆盖阶段 5（对应 10–11）。若某步失败，按「失败处理」就地修复后继续，不要回退已完成的其他阶段。

### 阶段 0：预检（只读）

1. 读附录 A 的 8 条事实，逐条与工作区核对；若与代码不一致，以代码为准并记录偏差。
2. `git status --short` 确认工作区干净；`ls ppt-speech-nextjs/node_modules >/dev/null` 确认依赖已装。
3. 确认 `next dev` 是否在跑：在跑则先停（build 与 dev 共享 `.next`）。

### 阶段 1：后端派生字段（可先做，前端有兜底）

1. `ppt-speech-python/src/ppt_speech/cli/voices.py` 的 `refresh_voices()`：写入前为每条 voice 补 `voice["Multilingual"] = "multilingual" in str(voice.get("ShortName", "")).lower()`。
2. 回填现有 `ppt-speech-python/voices.json`（只加字段，不动其它键），用一次性脚本执行，不新增文件：

```bash
cd ppt-speech-python && python3 - <<'PY'
import json, pathlib
p = pathlib.Path("voices.json"); data = json.loads(p.read_text(encoding="utf-8"))
for v in data: v["Multilingual"] = "multilingual" in str(v.get("ShortName", "")).lower()
p.write_text(json.dumps(data, ensure_ascii=False, indent=4) + "\n", encoding="utf-8")
print(sum(1 for v in data if v["Multilingual"]))
PY
```

期望输出 `12`。

### 阶段 2：类型与纯逻辑

顺序：`lib/types/voice.ts` → `lib/utils/voiceFilter.ts` → `lib/constants/voiceFilters.ts`（新增），同步改 `voiceFilter.test.ts`。

- `VoiceFilters.locale` → `region`；`VoiceFilterOptions.locales` → `regions`；新增 `multilingualOnly: boolean`；`Voice` 加 `Multilingual?: boolean`。
- `DEFAULT_VOICE_FILTERS` 补 `multilingualOnly: false`，删 `locale`。
- 新增 `splitLocale`（按 3.3 修正后的反向查找版本）、`isMultilingualVoice`（字段优先、正则兜底）、`PINNED_LANGUAGE_ORDER` / `LANGUAGE_DISPLAY_NAMES`、置顶排序 `byPinned`。
- `filterVoices`：地区比较 `splitLocale(voice.Locale).region`；`multilingualOnly` 时加 `isMultilingualVoice` 过滤；关键字匹配保持匹配 `Locale` 全文。
- `getVoiceFilterOptions`：`regions` 由 `splitLocale(...).region` 派生、去重、字母序；`languages` 用 `byPinned` 排序。

### 阶段 3：筛选 UI 与宽屏分栏

1. `lib/api/voice.api.ts`：`fetchVoices(options?: RequestInit & { force?: boolean })`，剥掉 `force` 再 `request()`；模块级缓存 `{ data, expiresAt }` + 在途 Promise，TTL 5 分钟，仅缓存成功。
2. `lib/hooks/useVoiceSource.ts`：`refresh()` 改调 `fetchVoices({ force: true })`。
3. `VoiceFilters.tsx`：触发器文案（维度 + 不限 + 语言显示名）、选项显示名、地区选项接 `options.regions`、多语言 Checkbox、删 `lg:grid-cols-4` 统一 `grid-cols-2`、搜索与重置同一行。
4. `VoicePicker/index.tsx`：`md:grid md:grid-cols-[280px_minmax(0,1fr)] md:items-start md:gap-4`，标题/最近使用在网格上方，左栏 `lg:sticky lg:top-4 lg:self-start`，容器加 `data-testid="voice-split-layout"`。
5. `new/_components/index.tsx`：`max-w-3xl` → `max-w-4xl`。
6. `VoiceList.tsx`：多语言 Chip + 宽屏列表 `md:max-h-[calc(100vh-16rem)]`。
7. i18n 补 `common.filterTrigger` / `common.unlimited` / `voice.multilingualBadge`（四语言，深合并后 `JSON.parse` 校验）。

### 阶段 4：上传区样式

1. `app/globals.css` 的 `@layer components` 加 `.upload-zone` / `.upload-icon`（按 3.6 的 CSS）。
2. `FileUpload.tsx`：未选态容器加 `.upload-zone` + `data-dragging`，图标放 56×56 渐变容器；已选态用 `.upload-icon`；禁用态 `opacity-60 cursor-not-allowed`。

### 阶段 5：首页与关于页

1. `lib/hooks/useIsHydrated.ts`（新增，`useSyncExternalStore`）+ 单测。
2. `AppShell.tsx`：`TitleKey` 加 `home` / `about`；`deriveTitleKey` 精确匹配 `/` 与 `/about`（其余保持回落 `new`）；`subtitle` 仅 `new` / `tasks`；`TopBar` 传 `actions`（「关于」链接，`aria-current`）。
3. `Sidebar.tsx`：`labelKey` 扩为 `"home" | "new" | "tasks"`，`/` 项置顶。
4. `app/[locale]/page.tsx`：删 `redirect`，渲染 `Home`。
5. 新增 `app/[locale]/_components/Home.tsx` + `StatCard.tsx`、`app/[locale]/about/page.tsx` + `about/_components/About.tsx`。
6. i18n 补 `nav.home` / `nav.about` / `pages.home.title` / `pages.about.title` / `home.*` / `about.*`。
7. 测试：`Home.test.tsx`、`About.test.tsx`、更新 `Sidebar.test.tsx` / `AppShell.test.tsx` / `e2e/navigation.spec.ts`。

### 阶段 6：验证与提交

1. `cd ppt-speech-nextjs`，依次：`pnpm lint` → `pnpm test:unit` → `pnpm test:coverage` →（停 dev 后）`pnpm build`。
2. 失败即修；不要用 `--no-verify`、不要跳过测试。
3. **强制浏览器验证**：后台启动 `pnpm dev`，用 **Trae 内置浏览器**（`TRAE-browseruse` / `browser_use`）逐页打开并调试，验证不通过不得提交、不得结束任务：
   - `/zh/new`：四个下拉文案与「不限」、语言置顶与显示名、地区只出区域码、选 `CN` 命中辽宁/陕西、勾选「仅多语言」后 12 条带标识、重置恢复；768px / 1024px 两档视口检查左右分栏与吸顶，并检查上传区 hover / 拖拽 / 已选 / 禁用态。
   - `/zh/`：Hero 标题与简介、两个按钮、四个指标、空态引导；点「了解更多」进入 `/zh/about`。
   - `/zh/about`：6 个分节、两个 CTA、顶栏「关于」高亮、GitHub 新窗口打开。
   - `/zh/tasks`：确认术语页未因导航/标题改动而回归。
   - 全程收集控制台：必须无 error、无 hydration mismatch、无 React 关于 `<script>` 的警告；发现即回代码修复后重跑对应页面。
4. 内置浏览器不可用（会话级故障）时，按 `playwright-console-fallback` skill 写临时 Playwright 脚本在真实 Chromium 跑同一清单，临时文件用完删除；仍不可用则在交付说明里明确「未完成浏览器验证」并停止提交。
5. 停掉 `pnpm dev`，提交：`git add` 指定文件（勿 `add -A`），commit 1 = 阶段 1–4（`feat(web): 语音筛选/分栏/上传区`），commit 2 = 阶段 5（`feat(web): 首页与关于页`）。不推送，除非用户明确要求。

### 失败处理

- 某个可选增强不成立（如 `Select.Value` 不支持双色、HeroUI `Checkbox` 组合类型不符）：按方案里的降级路径实现，继续后续阶段，把降级写进 commit message。
- 外部依赖波动（`/api/v1/voices` 间歇 500）：重试，不改代码（见项目规则第 5 条）。
- 测试因方案与代码不符而失败：改实现不改测试预期，除非该测试断言的是旧行为且方案明确要变更。

### 环境注意

- 所有 `pnpm` 命令在 Trae 沙箱内需 `dangerouslyDisableSandbox: true`。
- `pnpm build` 前必须停掉 `next dev`（共享 `.next`），build 完再按需重启。
- 复跑 E2E 时用 `CI= pnpm test:e2e`（Trae 注入 `CI=true`）。
- 不改范围外文件；不新增 Markdown；不提交 `node_modules` / `.next` / 临时脚本。

## 10. 追加需求：首页 Home（默认落地页）

### 10.1 定位与路由

- 新增 `/`（即 `/{locale}/`）首页：展示项目简介、关键数量与快捷入口，不做任务操作；页面内**不出现「概览」字样**，Hero 大标题即页面主标题。
- 现有 [app/[locale]/page.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/%5Blocale%5D/page.tsx) 是「重定向到 `/tasks`」的服务端组件，改为直接渲染首页组件 `Home`。
- 侧边栏新增「首页」项并置顶，`/` 时高亮；`AppShell` 的标题映射补 `home`（当前未匹配的路径会回落到 `new`），该页不显示副标题。
- i18n 命名统一用 `home.*`（不用 `dashboard.*`），与页面叫法「首页」一致，避免与指标卡概念混淆。

### 10.2 页面结构

自上而下固定为：主标题 → 简介 → 快速开始 / 了解更多 → 其它（指标与引导）。

```
┌──────────────────────────────────────────────────────────────────┐
│                                                                  │
│            开源免费的 PPT 配音平台                                │
│                                                                  │
│   上传 PPTX，自动读取演讲者备注生成语音并嵌入幻灯片，              │
│   实时查看进度，完成后一键下载。无需注册、无额度限制，             │
│   代码 MIT 开源，可自行部署。                                   │
│                                                                  │
│               [ 快速开始 ]    [ 了解更多 ]                        │
│                                                                  │
├──────────────────────────────────────────────────────────────────┤
│  ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐    │
│  │ 历史任务 12 │ │ 进行中 2   │ │ 可用语音 322│ │ 多语言 12  │    │
│  │ 本机记录    │ │ 实时状态    │ │ Edge TTS   │ │ 可跨语种    │    │
│  └────────────┘ └────────────┘ └────────────┘ └────────────┘    │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │  还没有任务？上传一份 PPTX 即可生成第一个配音版本 →          │  │
│  └────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

规则：
- 不设「概览」页面标题，也不再重复 `app.title`。注意 `TopBar` 已把标题渲染为 `h1`，因此 Hero 大标题用 `h2`（视觉上仍是页面主标题），保持全页只有一个 `h1`，也不必为此改全局顶栏语义。
- Hero 居中排版：标题 `text-3xl sm:text-5xl font-bold tracking-tight`，「开源免费」四字用 `.text-gradient` 强调；简介 `max-w-2xl`、`text-default-600`，两到三行内讲清「上传 → 合成 → 下载」与「无需注册、无额度、MIT 开源」。
- 按钮行紧跟简介：`快速开始` 为主按钮（`/new`），`了解更多` 为次级按钮（站内 `/about`，见第 11 节）；两者在窄屏自动换行。
- 「其它」区放指标卡：`grid gap-4 sm:grid-cols-2 xl:grid-cols-4`，中性卡面 + 图标 + 数值 + 说明，不做图表；「历史任务」卡可点击跳 `/tasks`。
- 空态：历史任务为 0 时指标显示 0，并在指标区下方显示「去创建第一个任务」引导条（仅一条）。
- 加载态：语音与任务数据未就绪时，数值位置显示骨架占位；语音请求失败显示 `—` 并附「重试」，不阻塞整页。

### 10.3 数据来源

| 指标 | 来源 | 说明 |
| --- | --- | --- |
| 历史任务数 | `useMyTaskIds()` 的 `ids.length` | 本机 localStorage 记录（后端无用户隔离，见 ADR-0002），文案标注「本机记录」 |
| 进行中 | `useTasksList(ids)` 中非终态任务数 | 复用列表页数据源；无活跃任务时不建立 SSE |
| 可用语音 | `useVoiceSource()` 的 `voices.length` | `GET /api/v1/voices` |
| 多语言语音 | `voices.filter(isMultilingualVoice).length` | 复用 3.5 的判定函数，不重复实现 |

- `ids` 为空时 `useTasksList` 直接返回空列表、不发快照请求也不建 SSE（已核实 `load()` 的早退分支），首页无需额外分支。
- 全部派生渲染做 hydration 门控：项目目前**没有** `useIsHydrated`（只在 HeroUI 内部存在），需新增 `lib/hooks/useIsHydrated.ts`，用 `useSyncExternalStore` 实现（服务端快照 `false`、客户端 `true`），首屏渲染骨架，避免 localStorage 导致的 hydration 不一致。

### 10.4 变更清单

| 文件 | 变更 |
| --- | --- |
| [app/[locale]/page.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/%5Blocale%5D/page.tsx) | 去掉 `redirect("/tasks")`，改为渲染 `Home` |
| `app/[locale]/_components/Home.tsx`（新增） | 首页编排：Hero（开源免费主标题 + 简介 + 快速开始/了解更多）+ 指标网格 + 空态引导 |
| `app/[locale]/_components/StatCard.tsx`（新增） | 单个指标卡（图标、数值、说明、可用骨架） |
| `lib/hooks/useIsHydrated.ts`（新增） | `useSyncExternalStore` 实现的 hydration 门控（项目当前没有） |
| [components/layout/Sidebar.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/components/layout/Sidebar.tsx) | 新增「首页」导航项（`LayoutDashboard`）并置顶；`NavItem.labelKey` 扩为 `"home" \| "new" \| "tasks"`，`/` 时高亮（现有 `startsWith` 逻辑对 `/` 天然成立） |
| [components/layout/AppShell.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/components/layout/AppShell.tsx) | `TitleKey` 增加 `home`，`/` 映射到「首页」，且不显示副标题 |
| `messages/{zh,en,fr,ja}.json` | 新增 `nav.home`、`pages.home.title`、`home.*` |
| `e2e/navigation.spec.ts` | 根路径断言由「重定向到任务列表」改为「渲染首页」 |

i18n 新增键：

| 键 | zh | en |
| --- | --- | --- |
| `nav.home` | 首页 | Home |
| `pages.home.title` | 首页 | Home |
| `home.hero.title` | 开源免费的 PPT 配音平台 | Open-source, free PPT voiceover |
| `home.hero.description` | 上传 PPTX，自动读取演讲者备注生成语音并嵌入幻灯片，实时查看进度，完成后一键下载。无需注册、无额度限制，代码 MIT 开源，也可自行部署。 | Upload a PPTX to generate narration from speaker notes and embed it into the slides. Track progress live and download the result. No sign-up, no quotas, MIT-licensed and self-hostable. |
| `home.cta.start` | 快速开始 | Get started |
| `home.cta.learn` | 了解更多 | Learn more |
| `home.stats.total` | 历史任务 | Total tasks |
| `home.stats.active` | 进行中 | In progress |
| `home.stats.voices` | 可用语音 | Available voices |
| `home.stats.multilingual` | 多语言语音 | Multilingual voices |
| `home.empty` | 还没有任务？上传一份 PPTX 即可生成第一个配音版本 | No tasks yet? Upload a PPTX to create your first voiceover |

> 首页四语言文案中不出现「概览 / Overview」字样；「首页 / Home」仅用于侧边栏与顶栏标题。

### 10.5 测试与验收

单测：
- `Home.test.tsx`：mock 三个 hook，断言 Hero 大标题「开源免费的 PPT 配音平台」、四个指标数值、空态引导仅在任务数为 0 时出现、语音加载失败时显示 `—`；断言页面**不含**「概览」文案、`h1` 只有顶栏那一个、Hero 是 `h2`。
- `Sidebar.test.tsx`：导航项从 2 个变 3 个，`/` 时「首页」高亮。
- `AppShell.test.tsx`：`/` 的标题取 `pages.home.title`（首页），不再回落为「新建任务」，且不渲染副标题。
- `navigation.spec.ts`（E2E）：访问 `/zh/` 能看到「开源免费的 PPT 配音平台」与「快速开始 / 了解更多」，点击「快速开始」进入 `/zh/new`。

验收标准：
1. 访问 `/`（任意 locale）渲染首页，不再重定向；侧边栏「首页」为当前项，页面内不出现「概览」字样。
2. 自上而下顺序为：主标题 → 简介 → 快速开始 / 了解更多 → 指标与引导，与 10.2 结构一致。
3. 主标题为「开源免费的 PPT 配音平台」且「开源免费」有强调样式；简介含开源、免费、无需注册、自行部署等信息。
4. 「快速开始」跳 `/new`；「了解更多」跳站内 `/about`。
5. 四个指标分别来自本地记录、任务快照、语音接口与多语言判定；无请求时显示骨架或 `—`，不出现 `NaN` / `undefined`。
6. 无 localStorage 数据时指标为 0 且出现引导条，控制台无 hydration 警告。
7. 响应式：<640px 单列、≥640px 两列、≥1280px 四列。

风险与边界：
- 历史任务数是「本机记录」，换浏览器或清缓存会归零；文案已标注，避免误解为账号维度。
- 首页与 `/new` 共用 3.7 的语音缓存，首次请求后 5 分钟内不再重复拉取；手动刷新可绕过。
- `useTasksList` 会为活跃任务建立一条 SSE；首页仅在存在活跃任务时订阅，通常开销很小。
- 根路径不再重定向会影响旧书签与既有 E2E 断言，需同步更新 `e2e/navigation.spec.ts`。

## 11. 追加需求：关于页（`/about`）

### 11.1 入口与路由

- 新增 `/{locale}/about`，详细介绍项目；内容以静态文案为主，不需要数据请求。
- 入口只有两处：
  - 顶部工具条右侧「关于」链接（`TopBar` 的 `actions`，由 `AppShell` 注入，当前路径为 `/about` 时标记为当前项）。
  - 首页 Hero 的「了解更多」按钮。
- **左侧边栏不新增该导航项**，仍只有「首页 / 新建任务 / 任务列表」三项。

### 11.2 页面结构

```
┌──────────────────────────────────────────────────────────────────┐
│  关于本项目                                                       │
│  开源免费的 PPT 配音平台 · MIT License                            │
│  一段总述：把演讲者备注变成配音并嵌入幻灯片，全程实时进度、         │
│  一键下载；无需注册、无额度限制，可自行部署。                       │
│  [ 查看源码 ]   [ 立即开始 ]                                       │
├──────────────────────────────────────────────────────────────────┤
│  它解决什么问题                                                    │
│  （痛点段落：逐页录音、剪辑、对齐时长耗时）                         │
├──────────────────────────────────────────────────────────────────┤
│  核心功能                                                          │
│  · 上传 .pptx（≤100 MB）        · 322 种 Edge TTS 音色             │
│  · 多语言音色（Multilingual）    · 语速调节、自动翻页与延迟         │
│  · 实时进度（SSE）              · 结果一键下载                     │
│  · 本机任务记录                 · 中/英/法/日界面、明暗主题         │
├──────────────────────────────────────────────────────────────────┤
│  使用流程                                                          │
│  ① 上传 PPTX → ② 选择音色与参数 → ③ 等待合成 → ④ 下载结果          │
├──────────────────────────────────────────────────────────────────┤
│  技术栈与架构                                                      │
│  Next.js + Tailwind CSS + HeroUI / FastAPI + python-pptx + Edge TTS │
├──────────────────────────────────────────────────────────────────┤
│  隐私与数据                                                        │
│  无账号体系、无用户隔离；任务 id 仅存浏览器 localStorage；           │
│  文本会发送至 Edge TTS 服务合成；结果文件在服务端有保留期限。        │
├──────────────────────────────────────────────────────────────────┤
│  开源与致谢                                                        │
│  MIT License · GitHub 仓库 · 欢迎 Issue / PR                       │
└──────────────────────────────────────────────────────────────────┘
```

规则：
- 页面宽度 `max-w-3xl`，分节用「标题 + 正文/列表」的形式，节与节之间用分隔线或 `spacing` 区分；不做卡片堆叠。
- 层级：`TopBar` 的「关于本项目」是页面唯一 `h1`；正文首段标题用 `h2`（同为「关于本项目」或改为「开源免费的 PPT 配音平台」），不得再出现第二个 `h1`。
- 两个 CTA：`查看源码`（GitHub 仓库，新窗口，`rel="noopener noreferrer"`）、`立即开始`（`/new`）。
- 功能列表与流程用真实能力描述，不承诺未实现能力（如账号、云端存储、批量多语音任务）。
- 文案全部走 i18n；列表类内容用数组 + `t.raw("about.features")` 读取，避免为每条功能单独建键。

### 11.3 变更清单

| 文件 | 变更 |
| --- | --- |
| `app/[locale]/about/page.tsx`（新增） | 服务端页面，渲染 `About` |
| `app/[locale]/about/_components/About.tsx`（新增） | 关于页内容编排（h1、分节、CTA） |
| [components/layout/AppShell.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/components/layout/AppShell.tsx) | `TitleKey` 增加 `about`；`TopBar` 注入右侧「关于」链接（`/about`，当前项高亮） |
| [components/layout/TopBar.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/components/layout/TopBar.tsx) | 复用既有 `actions` 插槽，无需改结构；如需强调当前项再加 `aria-current` 样式 |
| [components/layout/Sidebar.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/components/layout/Sidebar.tsx) | **不改**（明确不加入口） |
| [app/[locale]/_components/Home.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/%5Blocale%5D/_components/Home.tsx) | 「了解更多」改为跳 `/about` |
| `messages/{zh,en,fr,ja}.json` | 新增 `nav.about`、`pages.about.*`、`about.*` |

i18n 新增键（节选，数组内容用 `t.raw`）：

| 键 | zh | en |
| --- | --- | --- |
| `nav.about` | 关于 | About |
| `pages.about.title` | 关于本项目 | About |
| `about.hero.title` | 开源免费的 PPT 配音平台 | Open-source, free PPT voiceover |
| `about.hero.description` | 把演讲者备注变成配音并嵌入幻灯片，全程实时进度、一键下载；无需注册、无额度限制，可自行部署。 | Turn speaker notes into narration embedded into your slides, with live progress and one-click download. No sign-up, no quotas, self-hostable. |
| `about.cta.source` | 查看源码 | View source |
| `about.cta.start` | 立即开始 | Get started |
| `about.sections.problem.title` | 它解决什么问题 | The problem it solves |
| `about.sections.features.title` | 核心功能 | Core features |
| `about.sections.features.items` | 8 条功能（数组） | 8 items (array) |
| `about.sections.flow.title` | 使用流程 | How it works |
| `about.sections.stack.title` | 技术栈与架构 | Tech stack |
| `about.sections.privacy.title` | 隐私与数据 | Privacy and data |
| `about.sections.license.title` | 开源与致谢 | Open source |

### 11.4 测试与验收

单测：
- `About.test.tsx`：渲染 6 个分节标题、功能列表条数与 CTA；正文标题为 `h2`（`h1` 由顶栏提供）；GitHub 链接带 `target="_blank"` 与 `rel="noopener noreferrer"`。
- `AppShell.test.tsx`：`/about` 时顶栏标题取 `pages.about.title`，右侧「关于」链接带 `aria-current`；其余页面不带。
- `Sidebar.test.tsx`：导航项仍为 3 个，断言不含「关于」。
- `Home.test.tsx`：「了解更多」的 `href` 为 `/about`。
- `navigation.spec.ts`（E2E）：`/zh/` 点「了解更多」进入 `/zh/about`；顶栏「关于」同样可达；侧边栏无该入口。

验收标准：
1. `/zh/about` 可直达，顶栏标题为「关于本项目」，内容含 6 个分节与两个 CTA。
2. 首页「了解更多」与顶栏「关于」都能进入该页；侧边栏不出现该入口。
3. 文案中不承诺未实现能力（账号、云端存储、批量多语音），技术栈描述与仓库一致。
4. 窄屏下分节与列表自然换行，无横向滚动；中英法日四语言无缺失键。

风险与边界：
- 关于页内容会随功能演进过期，需与 README / `docs/spec.md` 保持同步；本次以「能力现状」为准，不写路线图。
- 顶栏 `actions` 在移动端空间有限，「关于」只保留图标 + 短文案，避免挤压标题。
- 侧边栏不加入口是明确约束，后续若新增（如「帮助」）需另行确认信息架构。

## 附录 A：代码契约快照（Agent 执行前必看）

以下为执行前已核实的现状，**不要凭记忆假设**；与代码冲突时以代码为准。

1. `TopBar`（`components/layout/TopBar.tsx`）：props 为 `{ title?, subtitle?, menu?, actions? }`；`title` 渲染在 `<h1 className="truncate text-base font-semibold sm:text-lg">`，`actions` 渲染在右侧 `ml-auto` 容器。→ 首页/关于页正文标题必须用 `h2`，否则一页两个 `h1`。
2. `AppShell`（`components/layout/AppShell.tsx`）：`type TitleKey = "new" | "tasks" | "taskDetail"`；`deriveTitleKey` 对 `/tasks/`、`/tasks` 特判，其余回落 `new`；`subtitle` 仅 `new`/`tasks`；内容容器 `mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8`；侧边栏 `lg` 才出现，宽 260px。
3. `Sidebar`（`components/layout/Sidebar.tsx`）：`NAV_ITEMS` 为 `{ href, labelKey: "new" | "tasks", icon }[]`；active 判定 `pathname === href || pathname.startsWith(\`${href}/\`)`。加 `/` 项时 `pathname === "/"` 即可命中，不会误伤 `/new`。
4. `/new` 页面容器在 `app/[locale]/new/_components/index.tsx`（约第 167 行）`<div className="mx-auto max-w-3xl space-y-6">`，改 `max-w-4xl` 只动这一处。
5. `VoiceFilters.tsx`：搜索 `Input` 与重置 `Button` 在同一 `flex gap-2` 行；四个下拉在 `grid grid-cols-2 gap-2 lg:grid-cols-4`；`FilterSelect` 用 `<Select.Value>{value ?? allLabel}</Select.Value>`，`ListBox` 里「全部」项 `id=""` 且 `onChange={(v) => onChange(v ? String(v) : null)}`；地区当前绑 `filters.locale` + `options.locales`。
6. `lib/utils/voiceFilter.ts`：`DEFAULT_VOICE_FILTERS` 含 `locale: null`；`matchesKeyword` 匹配 `ShortName / Name / FriendlyName / Locale`；`getVoiceFilterOptions` 用 `toSortedUnique`（去空 + trim + `localeCompare`）派生 `genders / languages / locales / categories / personalities`。
7. `lib/api/voice.api.ts`：`fetchVoices(options?: RequestInit)` 请求 `${API_BASE_URL}/api/v1/voices`，返回 `{ ok: true, data } | { ok: false, error }`；`useVoiceSource.refresh()` 当前**无参**调用它。`lib/hooks` 下**没有** `useIsHydrated`。
8. `useTasksList(ids)`：`ids` 为空时清空 `tasks` 并早退，不请求、不建 SSE；仅对非终态任务 `subscribeTasksProgress`；返回 `{ tasks, staleIds, loading, error, refresh }`。
9. i18n（`messages/{zh,en,fr,ja}.json`）：顶层 `app / nav / pages / voice / upload / task / progress / common / error / options / taskList / taskDetail`；`nav` 现为 `{ language, new, tasks, taskDetail }`；`pages` 现为 `{ new, tasks, taskDetail }`；`voice.multilingual` 是**字符串**（"仅多语言（Multilingual）"），不得在其下合并对象。
10. 后端：`src/ppt_speech/cli/voices.py` 的 `refresh_voices()` 直接把 `get_voices_list()` 结果写进 `voices.json`；`load_voices()` 原样读取返回，因此**只要写进 JSON，API 就会带出新字段**，无需改路由。
11. `app/globals.css` 已有 `--app-primary` / `--app-accent` / `--border`、`.text-gradient`、`.card-hover`，并有 `prefers-reduced-motion` 全局降级；新增类放进 `@layer components`。
12. 测试与 E2E 已在位：`e2e/navigation.spec.ts`、`create-flow.spec.ts`、`smoke.spec.ts`；单测与被改文件同名 `.test.ts(x)` 并列。
13. lint 规则 `react-hooks/set-state-in-effect` 严格：effect 内 setState 必须 `queueMicrotask` + `alive` 守卫，不要写成同步 setState。
14. 命令：前端 `pnpm lint` / `test:unit` / `test:coverage` / `build`（沙箱外执行）；`build` 前停 `next dev`；E2E 用 `CI= pnpm test:e2e`。

## 附录 B：完成定义与自检命令

**完成定义（全部满足才算交付）**

- [ ] 附录 A 中 14 条事实涉及的改动全部落地，无遗漏文件。
- [ ] `pnpm lint`、`pnpm test:unit`、`pnpm test:coverage`、`pnpm build` 全绿；新增代码有对应单测。
- [ ] `voices.json` 中 `Multilingual` 字段为 `true` 的条目为 12 条。
- [ ] `/zh/` 渲染首页（不再 302 到 `/tasks`）；`/zh/about` 可达；侧边栏 3 项且无「关于」。
- [ ] 768px 与 1024px 视口下 `/new` 为左右分栏、左栏每行两个筛选、≥1024px 左栏吸顶；<768px 上下堆叠。
- [ ] 亮/暗主题切换后，上传区、筛选器、指标卡对比度正常（浏览器内切换主题各看一遍）。
- [ ] 已用 Trae 内置浏览器打开 `/zh/new`（768 / 1024）、`/zh/`、`/zh/about`、`/zh/tasks` 实测，控制台无 error、无 hydration 警告；发现问题已回代码修复并复验。
- [ ] 仅改动方案内文件；未新增 Markdown；工作区无临时脚本残留。

**自检命令（在 `ppt-speech-nextjs` 下执行）**

```bash
# 旧字段/旧类名应无残留（测试文件除外）
grep -rn "lg:grid-cols-4" app lib components || true
grep -rn "filters\.locale\|options\.locales" app lib --include=*.tsx --include=*.ts | grep -v ".test."

# 首页不再重定向、h1 只有顶栏一个
grep -n "redirect" app/\[locale\]/page.tsx || true
grep -rn "<h1" app/\[locale\]/_components app/\[locale\]/about || true

# 多语言字段条数（在 ppt-speech-python 下）
python3 -c "import json;d=json.load(open('voices.json'));print(sum(1 for v in d if v.get('Multilingual')))"
```

**手工回归清单**

1. `/zh/new`：四个下拉文案为「性别：不限」等；语言前四项中文 / English / Français / 日本語；地区只出区域码；选 `CN` 含辽宁、陕西音色。
2. `/zh/new`：勾选「仅多语言」列表变 12 条并带标识；与语言筛选叠加正常；重置恢复。
3. `/zh/new`：上传区 hover / 拖拽 / 键盘聚焦 / 已选文件态 / 禁用态 / 暗色。
4. `/zh/`：Hero 标题、简介、两个按钮、四个指标、空态引导；「了解更多」进 `/zh/about`。
5. `/zh/about`：6 个分节、两个 CTA、GitHub 新窗口打开；顶栏「关于」高亮。
6. 768 / 1024 / 1440 三档视口各扫一遍，无横向滚动。

---

> 说明：本文件原为指向项目总纲的迁移占位。本次改造方案写入后，项目整体设计与规范的唯一总纲仍为
> [docs/spec.md](docs/spec.md)；架构决策见 [docs/adr/](docs/adr/README.md)；API 契约见
> [ppt-speech-python/docs/api.md](ppt-speech-python/docs/api.md)。历史版本可通过 `git log -- requirements.md` 查看。
