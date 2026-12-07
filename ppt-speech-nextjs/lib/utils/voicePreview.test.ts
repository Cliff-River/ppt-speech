import { describe, expect, it } from "vitest";
import {
  base64ToBlob,
  buildPreviewSegments,
  getDefaultVoicePreviewText,
  VOICE_PREVIEW_MAX_LENGTH,
} from "./voicePreview";

const words = (...texts: string[]) =>
  texts.map((text, index) => ({
    text,
    offset_ms: index * 300,
    duration_ms: 300,
  }));

const rejoin = (text: string, segments: ReturnType<typeof buildPreviewSegments>) =>
  (segments ?? []).map((segment) => segment.text).join("");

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

describe("buildPreviewSegments", () => {
  it("英文按单词切分并保留标点与空格", () => {
    const text = "Life is like an ocean.";
    const segments = buildPreviewSegments(
      text,
      words("Life", "is", "like", "an", "ocean"),
    );

    expect(rejoin(text, segments)).toBe(text);
    expect(segments?.filter((segment) => segment.wordIndex !== null)).toHaveLength(5);
    expect(segments?.[segments.length - 1]).toEqual({ text: ".", wordIndex: null });
  });

  it("中文按词切分，逗号留在非词片段", () => {
    const text = "生活就像海洋，只有意志坚强的人才能到达彼岸";
    const segments = buildPreviewSegments(
      text,
      words("生活", "就像", "海洋", "只有", "意志", "坚强", "的人", "才能", "到达", "彼岸"),
    );

    expect(rejoin(text, segments)).toBe(text);
    expect(segments?.[2]).toEqual({ text: "海洋", wordIndex: 2 });
    expect(segments?.[3]).toEqual({ text: "，", wordIndex: null });
  });

  it("重复词按顺序定位，不会跳到第一处", () => {
    const text = "the cat and the dog";
    const segments = buildPreviewSegments(text, words("the", "cat", "and", "the", "dog"));

    expect(rejoin(text, segments)).toBe(text);
    const matched = segments?.filter((segment) => segment.wordIndex !== null) ?? [];
    expect(matched.map((segment) => segment.text)).toEqual([
      "the",
      "cat",
      "and",
      "the",
      "dog",
    ]);
  });

  it("词表为空时返回 null（触发降级）", () => {
    expect(buildPreviewSegments("你好", [])).toBeNull();
  });

  it("任一词无法在原文定位时返回 null", () => {
    expect(buildPreviewSegments("你好", words("你好", "世界"))).toBeNull();
  });

  it("多行文本保留换行片段", () => {
    const text = "第一行\n第二行";
    const segments = buildPreviewSegments(text, words("第一行", "第二行"));

    expect(rejoin(text, segments)).toBe(text);
    expect(segments?.[1]).toEqual({ text: "\n", wordIndex: null });
  });
});

describe("base64ToBlob", () => {
  it("解码为指定 MIME 类型的 Blob", async () => {
    const blob = base64ToBlob(btoa("mp3"), "audio/mpeg");

    expect(blob.type).toBe("audio/mpeg");
    expect(await blob.text()).toBe("mp3");
  });
});
