/**
 * 语音筛选项的展示常量。
 */

/** 语言下拉中置顶的常用语种（按此顺序展示，其余按字母序）。 */
export const PINNED_LANGUAGE_ORDER = ["zh", "en", "fr", "ja"] as const;

/** 置顶语种的母语显示名；不参与 i18n 翻译，避免四个 locale 反复维护。 */
export const LANGUAGE_DISPLAY_NAMES: Record<string, string> = {
  zh: "中文",
  en: "English",
  fr: "Français",
  ja: "日本語",
};
