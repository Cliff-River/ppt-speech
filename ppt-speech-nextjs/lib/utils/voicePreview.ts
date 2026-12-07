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
