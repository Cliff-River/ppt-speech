import { describe, expect, it } from "vitest";
import {
  getDefaultVoicePreviewText,
  VOICE_PREVIEW_MAX_LENGTH,
} from "./voicePreview";

describe("voicePreview", () => {
  it.each([
    ["zh-CN", "生活就像海洋，只有意志坚强的人才能到达彼岸"],
    ["en-US", "Life is like an ocean; only those with strong will can reach the other shore."],
    ["fr-FR", "La vie est comme un océan"],
    ["ja-JP", "人生は海のようなものです"],
    ["de-DE", "Das Leben ist wie ein Ozean"],
    ["es-ES", "La vida es como un océano"],
    ["ko-KR", "인생은 바다와 같습니다"],
    ["ru-RU", "Жизнь похожа на океан"],
  ])("为 %s 返回对应语言的默认文本", (locale, expected) => {
    expect(getDefaultVoicePreviewText(locale)).toContain(expected);
  });

  it("未覆盖语言或缺失 Locale 时回退到英文", () => {
    const english = getDefaultVoicePreviewText("en-US");
    expect(getDefaultVoicePreviewText("ar-SA")).toBe(english);
    expect(getDefaultVoicePreviewText(null)).toBe(english);
    expect(getDefaultVoicePreviewText(undefined)).toBe(english);
  });

  it("试听文本上限与后端契约为 500 字符", () => {
    expect(VOICE_PREVIEW_MAX_LENGTH).toBe(500);
  });
});
