/**
 * 新建任务页的常量与纯函数校验逻辑。
 *
 * 与后端 create_task 接口的字段约束保持一致：speech_rate 为百分比字符串，
 * auto_advance_delay 为秒数（范围 0–10）。
 */

/** 允许上传的扩展名（小写，含点）。 */
export const ACCEPTED_EXT = ".pptx";

/** 单文件大小上限：100 MB。 */
export const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024;

/** 语速预设（SegmentedControl 选项），含默认值 +0%。 */
export const SPEECH_RATE_PRESETS = ["-20%", "-10%", "+0%", "+10%", "+20%"] as const;

/** 默认语速。 */
export const DEFAULT_SPEECH_RATE = "+0%";

/** 语速字符串格式：可选正负号 + 数字 + 百分号，如 "-10%"、"+5%"。 */
export const SPEECH_RATE_REGEX = /^[+-]?\d+%$/;

/** 默认是否自动翻页。 */
export const DEFAULT_AUTO_ADVANCE = true;

/** 默认翻页停留秒数。 */
export const DEFAULT_AUTO_ADVANCE_DELAY = 2.0;

/** 翻页停留秒数范围与步长（Slider 约束）。 */
export const AUTO_ADVANCE_DELAY_MIN = 0;
export const AUTO_ADVANCE_DELAY_MAX = 10;
export const AUTO_ADVANCE_DELAY_STEP = 0.5;

/** 列表过长时的分页加载步长（VoiceList 性能优化）。 */
export const VOICE_LIST_PAGE_SIZE = 50;

/** 校验语速字符串是否符合 `[+-]?数字%`。 */
export function isValidSpeechRate(value: string): boolean {
  return SPEECH_RATE_REGEX.test(value.trim());
}

/** 判断文件是否为 .pptx（按扩展名优先，MIME 兜底）。 */
export function isPptxFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    name.endsWith(ACCEPTED_EXT) ||
    file.type ===
      "application/vnd.openxmlformats-officedocument.presentationml.presentation"
  );
}

/** 文件大小转 MB 字符串（保留 1 位小数）。 */
export function formatFileSizeMB(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

/**
 * 校验上传文件，返回错误类型标识（null 表示通过）。
 * 错误标识对应 i18n `upload.errors.*` 的键。
 */
export function validatePptxFile(file: File): "notPptx" | "tooLarge" | null {
  if (!isPptxFile(file)) return "notPptx";
  if (file.size > MAX_FILE_SIZE_BYTES) return "tooLarge";
  return null;
}
