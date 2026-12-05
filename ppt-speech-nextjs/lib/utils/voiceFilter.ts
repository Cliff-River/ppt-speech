/**
 * 声音列表筛选的纯函数逻辑（与 React 无关，可独立测试与复用）。
 *
 * 筛选条件之间为 AND 关系：每次都从传入的原始声音列表出发，
 * 一次性应用全部条件，避免多个条件先后设置时互相覆盖。
 */

import { PINNED_LANGUAGE_ORDER } from "@/lib/constants/voiceFilters";
import type { Voice, VoiceFilters } from "@/lib/types/voice";

/** 默认筛选条件：不限制任何条件。 */
export const DEFAULT_VOICE_FILTERS: VoiceFilters = {
  keyword: "",
  gender: null,
  language: null,
  region: null,
  category: null,
  personality: null,
  multilingualOnly: false,
};

/** 筛选项 UI 可选用的取值，全部从声音源数据中派生。 */
export interface VoiceFilterOptions {
  genders: string[];
  languages: string[];
  regions: string[];
  categories: string[];
  personalities: string[];
}

/** 后端数据中个别标签带有多余空白（如 " Novel"），统一去除。 */
const normalizeTag = (tag: string): string => tag.trim();

const toSortedUnique = (values: Iterable<string>): string[] =>
  Array.from(new Set(Array.from(values).filter((value) => value !== ""))).sort((a, b) =>
    a.localeCompare(b),
  );

type LanguageCode = (typeof PINNED_LANGUAGE_ORDER)[number];

/** 置顶语种优先，其余按字母序。 */
const byPinnedLanguage = (a: string, b: string): number => {
  const ia = PINNED_LANGUAGE_ORDER.indexOf(a as LanguageCode);
  const ib = PINNED_LANGUAGE_ORDER.indexOf(b as LanguageCode);
  if (ia !== -1 || ib !== -1) {
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  }
  return a.localeCompare(b);
};

/**
 * Locale 拆段：语言 + 地区。
 *
 * 地区取从末尾找到的第一个 2 位字母/3 位数字区域码，从而兼容
 * `zh-CN-liaoning`（方言后缀）与 `iu-Latn-CA`（书写系统段）等变体。
 */
export function splitLocale(locale: string): { language: string; region: string } {
  const [language, ...rest] = locale.split("-");
  const region = [...rest].reverse().find((seg) => /^([A-Z]{2}|\d{3})$/.test(seg)) ?? "";
  return { language, region };
}

/** 数据层字段优先；老数据/旧接口缺字段时回退到命名匹配。 */
export const isMultilingualVoice = (voice: Voice): boolean =>
  voice.Multilingual ?? /multilingual/i.test(voice.ShortName);

/**
 * 判断单个声音是否满足关键字：大小写不敏感，匹配
 * ShortName / Name / FriendlyName / Locale 中任意一个字段即可。
 */
function matchesKeyword(voice: Voice, normalizedKeyword: string): boolean {
  return [voice.ShortName, voice.Name, voice.FriendlyName, voice.Locale].some((field) =>
    field.toLocaleLowerCase().includes(normalizedKeyword),
  );
}

/**
 * 根据筛选条件过滤声音列表。
 *
 * 始终从 `voices` 原始列表计算，不修改入参数组。
 */
export function filterVoices(voices: Voice[], filters: VoiceFilters): Voice[] {
  const keyword = filters.keyword.trim().toLocaleLowerCase();
  const gender = filters.gender?.trim() || null;
  const language = filters.language?.trim() || null;
  const region = filters.region?.trim() || null;
  // 分类/风格数据本身可能带空白（如 " Novel"），两边都做 trim 后再比较
  const category = filters.category?.trim() || null;
  const personality = filters.personality?.trim() || null;

  return voices.filter((voice) => {
    if (keyword && !matchesKeyword(voice, keyword)) {
      return false;
    }
    if (gender !== null && voice.Gender !== gender) {
      return false;
    }
    if (language !== null && voice.Language !== language) {
      return false;
    }
    if (region !== null && splitLocale(voice.Locale).region !== region) {
      return false;
    }
    if (
      category !== null &&
      !voice.VoiceTag.ContentCategories.map(normalizeTag).includes(category)
    ) {
      return false;
    }
    if (
      personality !== null &&
      !voice.VoiceTag.VoicePersonalities.map(normalizeTag).includes(personality)
    ) {
      return false;
    }
    if (filters.multilingualOnly && !isMultilingualVoice(voice)) {
      return false;
    }
    return true;
  });
}

/**
 * 从声音列表中派生下拉筛选项的全部可选值（去重、排序；标签做 trim）。
 *
 * 语言按「中 / 英 / 法 / 日置顶 + 其余字母序」排序；地区按字母序。
 */
export function getVoiceFilterOptions(voices: Voice[]): VoiceFilterOptions {
  const genders = new Set<string>();
  const languages = new Set<string>();
  const regions = new Set<string>();
  const categories = new Set<string>();
  const personalities = new Set<string>();

  for (const voice of voices) {
    genders.add(voice.Gender);
    languages.add(voice.Language);
    regions.add(splitLocale(voice.Locale).region);
    voice.VoiceTag.ContentCategories.forEach((tag) => {
      categories.add(normalizeTag(tag));
    });
    voice.VoiceTag.VoicePersonalities.forEach((tag) => {
      personalities.add(normalizeTag(tag));
    });
  }

  return {
    genders: toSortedUnique(genders),
    languages: toSortedUnique(languages).sort(byPinnedLanguage),
    regions: toSortedUnique(regions),
    categories: toSortedUnique(categories),
    personalities: toSortedUnique(personalities),
  };
}

/** 五个可级联的维度键。`multilingualOnly` 对所有维度始终生效，不参与「自我豁免」。 */
type CascadeDimension = "gender" | "language" | "region" | "category" | "personality";

/**
 * 级联筛选项：每个维度的可选值 = 「应用了其它所有维度筛选（含关键字与多语言）后」
 * 从剩余语音中派生。这样选了 language=zh 后，性别/地区/风格下拉只列出仍有语音命中的选项，
 * 避免弹出一堆选了即「无结果」的空选项。
 *
 * - 维度自身被豁免：选了 zh 后「语言」下拉仍列出全部语种，方便切换。
 * - 当前已选值若因级联不再出现在选项里，触发器仍保留显示（受控 value 优先），符合常见级联行为。
 */
export function getDependentFilterOptions(
  voices: Voice[],
  filters: VoiceFilters,
): VoiceFilterOptions {
  const optionsFor = (dimension: CascadeDimension): VoiceFilterOptions => {
    const cleared: VoiceFilters = { ...filters, [dimension]: null };
    return getVoiceFilterOptions(filterVoices(voices, cleared));
  };

  return {
    genders: optionsFor("gender").genders,
    languages: optionsFor("language").languages,
    regions: optionsFor("region").regions,
    categories: optionsFor("category").categories,
    personalities: optionsFor("personality").personalities,
  };
}
