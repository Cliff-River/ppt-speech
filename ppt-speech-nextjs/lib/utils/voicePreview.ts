import type { PreviewWord } from "@/lib/types/voice";

export const VOICE_PREVIEW_MAX_LENGTH = 500;

const DEFAULT_PREVIEW_TEXT: Record<string, string> = {
  zh: "生活就像海洋，只有意志坚强的人才能到达彼岸",
  en: "Life is like an ocean; only those with strong will can reach the other shore.",
  fr: "La vie est comme un océan : seules les personnes dotées d’une forte volonté peuvent atteindre l’autre rive.",
  ja: "人生は海のようなものです。意志の強い人だけが、向こう岸にたどり着けます。",
  de: "Das Leben ist wie ein Ozean: Nur Menschen mit starkem Willen erreichen das andere Ufer.",
  es: "La vida es como un océano: solo quienes tienen una voluntad firme pueden llegar a la otra orilla.",
  ko: "인생은 바다와 같습니다. 강한 의지를 가진 사람만이 저편에 도달할 수 있습니다.",
  ru: "Жизнь похожа на океан: только люди с сильной волей могут достичь другого берега.",
};

/** 按语音 Locale 返回对应语言的示例文案，未覆盖的语言使用英文。 */
export function getDefaultVoicePreviewText(locale: string | null | undefined): string {
  const language = locale?.split("-")[0].toLowerCase();
  return DEFAULT_PREVIEW_TEXT[language ?? ""] ?? DEFAULT_PREVIEW_TEXT.en;
}

/** 播放面板的最小渲染单元：词片段带时间轴索引，空白/标点片段不带。 */
export interface PreviewSegment {
  text: string;
  /** 对应 `words` 的下标；`null` 表示为词间空白或标点。 */
  wordIndex: number | null;
}

/**
 * 把 Edge 返回的词序列映射回原文，切成「词片段 + 非词片段」。
 *
 * 按顺序从上一个匹配结束位置向后查找，避免同一文本中的重复词错位；
 * 标点与空白保留在非词片段中，因此渲染结果与原文完全一致。
 *
 * @returns 片段数组；词表为空或任一词无法在原文中定位时返回 `null`
 *          （调用方据此降级为字符比例）。
 */
export function buildPreviewSegments(
  text: string,
  words: PreviewWord[],
): PreviewSegment[] | null {
  if (words.length === 0) return null;

  const segments: PreviewSegment[] = [];
  let cursor = 0;

  for (let index = 0; index < words.length; index += 1) {
    const word = words[index].text;
    if (!word) return null;

    const found = text.indexOf(word, cursor);
    if (found < 0) return null;

    if (found > cursor) {
      segments.push({ text: text.slice(cursor, found), wordIndex: null });
    }
    segments.push({ text: word, wordIndex: index });
    cursor = found + word.length;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), wordIndex: null });
  }
  return segments;
}

/** 将后端返回的 Base64 音频解码为可直接播放的 Blob。 */
export function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mimeType });
}
