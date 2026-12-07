/**
 * 语音列表相关的类型定义。
 *
 * 结构与后端 voices.json 及 /api/v1/voices 返回值保持一致。
 */

export type VoiceGender = "Female" | "Male";

export interface VoiceTag {
  ContentCategories: string[];
  VoicePersonalities: string[];
}

export interface Voice {
  Name: string;
  ShortName: string;
  Gender: VoiceGender | string;
  Locale: string;
  SuggestedCodec: string;
  FriendlyName: string;
  Status: string;
  VoiceTag: VoiceTag;
  Language: string;
  /**
   * 是否支持多语言朗读（后端派生字段）。
   * 旧数据可能缺失，此时前端回退到 ShortName 命名匹配。
   */
  Multilingual?: boolean;
}

export interface ListVoicesResponse {
  voices: Voice[];
}

export interface ApiError {
  code: string;
  detail: string;
}

/** 试听合成返回的逐词时间戳，时间单位均为毫秒。 */
export interface PreviewWord {
  text: string;
  offset_ms: number;
  duration_ms: number;
}

/** `POST /api/v1/voices/preview` 的响应：音频 Base64 + 词时间轴。 */
export interface VoicePreviewResponse {
  content_type: string;
  audio_base64: string;
  duration_ms: number;
  boundary: "word" | "none";
  words: PreviewWord[];
}

/**
 * 声音列表筛选条件。
 *
 * 所有条件之间为 AND（同时满足）关系；`null` 或空字符串表示不限制该条件。
 */
export interface VoiceFilters {
  /** 关键字：大小写不敏感地模糊匹配 ShortName / Name / FriendlyName / Locale */
  keyword: string;
  /** 性别；`null` 表示不限 */
  gender: VoiceGender | null;
  /** 语言代码（对应 Voice.Language，如 "zh"、"en"）；`null` 表示不限 */
  language: string | null;
  /** 区域代码（对应 Voice.Locale 拆出的地区段，如 "CN"、"US"）；`null` 表示不限 */
  region: string | null;
  /** 内容分类（VoiceTag.ContentCategories 中的某一项，如 "News"）；`null` 表示不限 */
  category: string | null;
  /** 语音风格（VoiceTag.VoicePersonalities 中的某一项，如 "Friendly"）；`null` 表示不限 */
  personality: string | null;
  /** 仅保留支持多语言朗读的语音 */
  multilingualOnly: boolean;
}
