# 语音筛选与上传区改造方案

> 状态：方案待确认，**暂不执行**。
> 范围：仅前端 `ppt-speech-nextjs`；后端契约（一个任务一个 `voice_name`）不变。

## 1. 问题与目标

| # | 现状问题 | 目标 |
| --- | --- | --- |
| 1 | 四个下拉未选时都只显示「全部」，看不出筛选维度 | 触发器显示「性别：全部」「语言：全部」等，维度可辨识 |
| 2 | 「地区」下拉直接列 `zh-CN` / `en-US` 这类完整 Locale，与「语言」重复 | Locale 拆成 `语言` + `地区` 两段分别筛选，地区只保留 `CN`/`US`/`TW` 等区域码 |
| 3 | 语言下拉 75 项纯字母序，常用语种难找 | 中 / 英 / 法 / 日置顶，其余按字母序 |
| 4 | 无法筛出「多语言（Multilingual）」语音 | 增加「仅多语言」勾选，一键筛出可跨语种朗读的语音并直接选取 |
| 5 | 上传区是灰白虚线框，视觉平淡 | 用主色/强调色渐变、图标容器、hover 与拖拽态提升质感 |
| 6 | 筛选与列表上下堆叠，宽屏横向空间浪费 | ≥768px 改为左栏筛选 + 右栏语音列表，窄屏保持堆叠 |

补充说明（已与需求方确认）：
- 第 4 条不是「多选语言」或「批量生成多语言任务」，而是**订阅语音自身支持多种语言朗读**（ShortName 带 `Multilingual`）。
- 地区下拉统一字母序，不做中文地区置顶。
- 「全部」改为**触发器内显示维度名 + 取值**，不是外置标签。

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
│  ┌───────────────────────┐  ┌──────────────────────────────────┐ │
│  │ 搜索语音               │  │ 语音列表（独立滚动区）            │ │
│  │ ┌───────────────────┐ │  │ ○ 晓晓   zh-CN · Female  [多语言]✓│ │
│  │ │ 关键字…            │ │  │ ○ Andrew en-US · Male            │ │
│  │ └───────────────────┘ │  │ ○ Vivienne fr-FR · Female [多语言]│ │
│  │ ┌───────────────────┐ │  │ ○ Yunjian zh-CN · Male           │ │
│  │ │ 重置筛选           │ │  │ ○ Ava    en-US · Female [多语言] │ │
│  │ └───────────────────┘ │  │ …                                │ │
│  │ ┌───────────────────┐ │  │ ┌──────────────────────────────┐ │ │
│  │ │ 性别：全部       ▾ │ │  │ │ 加载更多                      │ │ │
│  │ ├───────────────────┤ │  │ └──────────────────────────────┘ │ │
│  │ │ 语言：全部       ▾ │ │  └──────────────────────────────────┘ │
│  │ ├───────────────────┤ │                                      │
│  │ │ 地区：全部       ▾ │ │  ← 左栏 ≥1024px 吸顶                 │
│  │ ├───────────────────┤ │                                      │
│  │ │ 风格：全部       ▾ │ │                                      │
│  │ ├───────────────────┤ │                                      │
│  │ │ ☐ 仅多语言（Multilingual）                             │ │
│  │ └───────────────────┘ │                                      │
│  └───────────────────────┘  └──────────────────────────────────┘ │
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
性别：全部 ▾        语言：全部 ▾
地区：全部 ▾        风格：全部 ▾
☐ 仅多语言（Multilingual）
┌────────────────────────────────┐
│ 语音列表（≤420px 独立滚动）     │
└────────────────────────────────┘
```

布局规则：
- 容器：`md` 以上用 `md:grid md:grid-cols-[240px_minmax(0,1fr)] md:items-start md:gap-4`；`md` 以下为现有单列 `space-y-3`。
- 标题与「最近使用」横跨两栏，置于网格上方；筛选控件与语音列表分别落在左右两栏。
- 左栏 `lg:sticky lg:top-4 lg:self-start`（仅 ≥1024px 吸顶，避免手机横屏等矮视口里超长左栏无法滚动到底）；内部 `space-y-3`，搜索框与重置按钮各占整行（`w-full`）。
- 筛选下拉：宽屏左栏单列（`md:grid-cols-1`），窄屏保持两列（`grid-cols-2`）。
- 右栏列表：宽屏 `md:max-h-[560px]`，窄屏沿用 `max-h-[420px]`；加载 / 空态 / 错误态仍占据右栏整块。
- 页面容器保持 `max-w-3xl`；若实测右栏偏窄，再单独放宽到 `max-w-4xl`，不回改其他页面。

### 3.2 触发器显示筛选维度

- 新增 i18n 键 `common.filterTrigger`：
  - zh / ja：`"{label}：{value}"`
  - en：`"{label}: {value}"`
  - fr：`"{label} : {value}"`
- `FilterSelect` 触发器文案：`t("filterTrigger", { label, value: 当前值 ?? allLabel })`，即「性别：全部」「语言：zh」「地区：CN」「风格：Friendly」。
- 视觉区分：维度名用 `text-default-400`，取值用 `text-foreground`（已选中）/ `text-default-500`（全部）；整行 `truncate`，并在触发器上加 `title` 显示完整文案，防止窄屏截断后不可读。
- 无障碍：保留现有 `aria-label={label}`，读屏逻辑不变。
- 布局：触发器保持 `h-10` 一致高度；宽屏左栏单列、窄屏两列（见 3.1）。

### 3.3 Locale 拆成语言 + 地区

派生规则（纯函数，放 `lib/utils/voiceFilter.ts`）：

```ts
/** Locale 拆段：语言 + 地区；地区优先取末段 2 位字母/3 位数字区域码。 */
export function splitLocale(locale: string): { language: string; region: string } {
  const [language, ...rest] = locale.split("-");
  const last = rest[rest.length - 1];
  const region = rest.length === 0
    ? ""
    : /^([A-Z]{2}|\d{3})$/.test(last) ? last : rest.join("-");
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
const byPinned = (a: string, b: string) => {
  const ia = PINNED_LANGUAGE_ORDER.indexOf(a as never);
  const ib = PINNED_LANGUAGE_ORDER.indexOf(b as never);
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

- 判定函数（`lib/utils/voiceFilter.ts`）：

```ts
export const isMultilingualVoice = (voice: Voice): boolean =>
  /multilingual/i.test(voice.ShortName);
```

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

## 4. 变更清单

| 文件 | 变更 |
| --- | --- |
| [lib/types/voice.ts](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/lib/types/voice.ts) | `locale` → `region`；新增 `multilingualOnly: boolean` |
| [lib/utils/voiceFilter.ts](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/lib/utils/voiceFilter.ts) | 新增 `splitLocale` / `isMultilingualVoice` / 置顶排序；`locales` → `regions`；接入新筛选条件 |
| `lib/constants/voiceFilters.ts`（新增） | `PINNED_LANGUAGE_ORDER`、`LANGUAGE_DISPLAY_NAMES` |
| [lib/hooks/useVoicesList.ts](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/lib/hooks/useVoicesList.ts) | 默认筛选条件随类型自动扩展（基本无改动） |
| [VoiceFilters.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/%5Blocale%5D/new/_components/VoicePicker/VoiceFilters.tsx) | 触发器文案、语言显示名、地区选项、多语言勾选；宽屏单列、窄屏两列 |
| [VoicePicker/index.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/%5Blocale%5D/new/_components/VoicePicker/index.tsx) | 宽屏左右分栏：标题/最近使用跨栏，筛选进左栏、列表进右栏，左栏 sticky |
| [VoiceList.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/%5Blocale%5D/new/_components/VoicePicker/VoiceList.tsx) | 多语言 Chip 标识；宽屏列表高度 `md:max-h-[560px]` |
| [FileUpload.tsx](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/%5Blocale%5D/new/_components/FileUpload.tsx) | 上传区结构与样式 |
| [app/globals.css](file:///home/cliff/Documents/Projects/ppt-speech/ppt-speech-nextjs/app/globals.css) | 新增 `.upload-zone` / `.upload-icon` |
| `messages/{zh,en,fr,ja}.json` | 新增 `common.filterTrigger`、`voice.multilingualBadge` |

不在本次范围：后端、任务创建（仍为单 `voice_name`）、`Voice` 类型结构、草稿（draft）结构。

## 5. i18n 文案

| 键 | zh | en | fr | ja |
| --- | --- | --- | --- | --- |
| `common.filterTrigger` | `{label}：{value}` | `{label}: {value}` | `{label} : {value}` | `{label}：{value}` |
| `voice.multilingualBadge` | 多语言 | Multilingual | Multilingue | 多言語 |

注意事项：
- `voice.language` / `voice.region` / `voice.style` 是**对象**，`voice.multilingual` 是**字符串**，新增键不得与同名对象/字符串冲突（参见项目规则第 3 条）。
- 只做键级追加，用深合并后 `JSON.parse` 校验四个文件，避免破坏 JSON。

## 6. 测试计划

单测（Vitest）：
- `lib/utils/voiceFilter.test.ts`
  - `splitLocale`：`zh-CN`、`zh-CN-liaoning`、`iu-Latn-CA`、空地区。
  - `filterVoices`：`region` 过滤、`multilingualOnly` 过滤、与语言/性别/风格组合的 AND 行为。
  - `getVoiceFilterOptions`：`regions` 去重排序；`languages` 前四项为 `zh,en,fr,ja` 且其余字母序。
- `lib/hooks/useVoicesList.test.ts`：默认条件含 `multilingualOnly: false`；`setFilters({ multilingualOnly: true })` 后结果只剩多语言语音。
- `VoiceFilters.test.tsx`：四个触发器文案为「性别：全部」等；勾选多语言触发 `onChange({ multilingualOnly: true })`；语言下拉首项为「中文 (zh)」。
- `VoiceList.test.tsx`：多语言语音渲染「多语言」Chip，普通语音不渲染。
- `VoicePicker/index.test.tsx`、`new/_components/index.test.tsx`：mock 的 `VoiceFilterOptions` 由 `locales` 改为 `regions`，`filters` 增加 `multilingualOnly`；断言宽屏分栏容器类名存在（`md:grid-cols-[240px_minmax(0,1fr)]`）。

E2E / 手动：
- 打开 `/zh/new`：确认四个下拉文案带维度名；语言下拉前四项为中/英/法/日；地区下拉只出现区域码。
- 视口 768–1023px 已为左右分栏（此时无侧边栏），≥1024px 侧边栏出现后仍为分栏且左栏吸顶；<768px 回落到上下堆叠、筛选两列。
- 勾选「仅多语言」→ 列表只剩多语言语音并带标识；切换语言后组合筛选正确。
- 上传区 hover / 拖拽 / 键盘聚焦 / 暗色主题视觉检查。

## 7. 验收标准

1. 宽度 ≥768px 时语音区为左右分栏：左栏筛选、右栏语音列表；<768px 回落到上下堆叠且筛选两列；≥1024px 起左栏吸顶。
2. 四个下拉在未选择时分别显示「性别：全部」「语言：全部」「地区：全部」「风格：全部」。
3. 「地区」下拉不再出现 `zh-CN` 形式，而是 `CN` / `HK` / `TW` / `US` 等；选 `CN` 能同时命中 `zh-CN`、`zh-CN-liaoning`、`zh-CN-shaanxi`。
4. 语言下拉前四项固定为中文、English、Français、日本語，其余字母序。
5. 勾选「仅多语言（Multilingual）」后列表为 12 条多语言语音（无其他筛选时），列表项带「多语言」标识，点击即可选中用于配音。
6. 上传区具备渐变底色、渐变色图标块、hover 抬升与拖拽高亮，亮/暗主题均正常。
7. `pnpm lint`、`pnpm test:unit`、`pnpm build` 全部通过；覆盖率不低于现有阈值（`lib/utils` ≥ 90%、`lib/hooks` ≥ 80%、`components/**` ≥ 70%）。

## 8. 风险与边界

- `zh-CN-liaoning` / `zh-CN-shaanxi` 合并到地区 `CN`，无法再单独筛方言变体；如需区分，后续可把地区改为 `CN (Liaoning)` 形式。
- `iu-Latn-CA` 的书写系统段（`Latn`）被丢弃，地区取 `CA`；当前数据下无歧义。
- 触发器文案变长，窄屏（2 列）可能截断，已用 `truncate` + `title` 兜底；若实测拥挤，再考虑改为 1 列。
- HeroUI `Checkbox` 组合属性未经本项目验证，需以 `pnpm build` 类型检查为准，失败则退回原生实现。
- 「仅多语言」与语言/地区筛选叠加可能得到空列表，属预期行为，沿用现有空态文案。
- 页面容器为 `max-w-3xl`，768px 视口下右栏约 424px（左栏 240 + 间距 16）；1024px 时侧边栏占 260px，右栏约 404px，仍可用；若实测偏窄，只放宽 `/new` 容器到 `max-w-4xl`，不影响其他页面。
- 左栏在 768–1023px 不吸顶，只有 ≥1024px 才 `sticky`，避免手机横屏等矮视口下超长左栏滚动不到底。

## 9. 执行顺序与验证

1. 类型与纯逻辑（`voice.ts` → `voiceFilter.ts` → `constants/voiceFilters.ts`），同步更新对应单测。
2. 布局分栏（`VoicePicker/index.tsx`）→ 筛选 UI（`VoiceFilters.tsx`）→ 列表标识（`VoiceList.tsx`）。
3. 上传区样式（`globals.css` + `FileUpload.tsx`）。
4. i18n 四语言文案补键并校验 JSON。
5. 验证：`pnpm lint` → `pnpm test:unit` → `pnpm test:coverage` → 停掉 `next dev` 后 `pnpm build`。
   - 所有 `pnpm` 命令在 Trae 沙箱内需 `dangerouslyDisableSandbox: true`。
   - 浏览器回归用 `next-dev-loop` / Playwright 兜底流程（见项目规则第 6、7 条）。

---

> 说明：本文件原为指向项目总纲的迁移占位。本次改造方案写入后，项目整体设计与规范的唯一总纲仍为
> [docs/spec.md](docs/spec.md)；架构决策见 [docs/adr/](docs/adr/README.md)；API 契约见
> [ppt-speech-python/docs/api.md](ppt-speech-python/docs/api.md)。历史版本可通过 `git log -- requirements.md` 查看。
