import { describe, expect, it } from "vitest";

import type { Voice, VoiceFilters } from "@/lib/types/voice";
import {
  DEFAULT_VOICE_FILTERS,
  filterVoices,
  getDependentFilterOptions,
  getVoiceFilterOptions,
  isMultilingualVoice,
  splitLocale,
} from "./voiceFilter";

/** 结构参考后端 voices.json，其中特意保留 " Novel" 带前导空格的脏数据。 */
const mockVoices: Voice[] = [
  {
    Name: "Microsoft Server Speech Text to Speech Voice (zh-CN, XiaoxiaoNeural)",
    ShortName: "zh-CN-XiaoxiaoNeural",
    Gender: "Female",
    Locale: "zh-CN",
    SuggestedCodec: "audio-24khz-48kbitrate-mono-mp3",
    FriendlyName:
      "Microsoft Xiaoxiao Online (Natural) - Chinese (Mandarin, Simplified)",
    Status: "GA",
    VoiceTag: {
      ContentCategories: ["General", "News"],
      VoicePersonalities: ["Friendly", "Positive"],
    },
    Language: "zh",
  },
  {
    Name: "Microsoft Server Speech Text to Speech Voice (zh-CN, YunxiNeural)",
    ShortName: "zh-CN-YunxiNeural",
    Gender: "Male",
    Locale: "zh-CN",
    SuggestedCodec: "audio-24khz-48kbitrate-mono-mp3",
    FriendlyName:
      "Microsoft Yunxi Online (Natural) - Chinese (Mandarin, Simplified)",
    Status: "GA",
    VoiceTag: {
      ContentCategories: [" Novel"],
      VoicePersonalities: ["Cute", "Sunshine"],
    },
    Language: "zh",
  },
  {
    Name: "Microsoft Server Speech Text to Speech Voice (zh-HK, HiuMaanNeural)",
    ShortName: "zh-HK-HiuMaanNeural",
    Gender: "Female",
    Locale: "zh-HK",
    SuggestedCodec: "audio-24khz-48kbitrate-mono-mp3",
    FriendlyName:
      "Microsoft HiuMaan Online (Natural) - Chinese (Cantonese, Traditional)",
    Status: "GA",
    VoiceTag: {
      ContentCategories: ["Dialect"],
      VoicePersonalities: ["Casual"],
    },
    Language: "zh",
  },
  {
    Name: "Microsoft Server Speech Text to Speech Voice (en-US, JennyNeural)",
    ShortName: "en-US-JennyNeural",
    Gender: "Female",
    Locale: "en-US",
    SuggestedCodec: "audio-24khz-48kbitrate-mono-mp3",
    FriendlyName: "Microsoft Jenny Online (Natural) - English (United States)",
    Status: "GA",
    VoiceTag: {
      ContentCategories: ["General"],
      VoicePersonalities: ["Friendly", "Conversational"],
    },
    Language: "en",
  },
  {
    Name: "Microsoft Server Speech Text to Speech Voice (en-US, GuyNeural)",
    ShortName: "en-US-GuyNeural",
    Gender: "Male",
    Locale: "en-US",
    SuggestedCodec: "audio-24khz-48kbitrate-mono-mp3",
    FriendlyName: "Microsoft Guy Online (Natural) - English (United States)",
    Status: "GA",
    VoiceTag: {
      ContentCategories: ["News"],
      VoicePersonalities: ["Professional", "Reliable"],
    },
    Language: "en",
  },
];

const shortNames = (voices: Voice[]) => voices.map((voice) => voice.ShortName);

describe("DEFAULT_VOICE_FILTERS", () => {
  it("should not restrict any condition", () => {
    expect(DEFAULT_VOICE_FILTERS).toEqual({
      keyword: "",
      gender: null,
      language: null,
      region: null,
      category: null,
      personality: null,
      multilingualOnly: false,
    });
  });
});

describe("splitLocale", () => {
  it("should split a plain locale into language and region", () => {
    expect(splitLocale("zh-CN")).toEqual({ language: "zh", region: "CN" });
  });

  it("should pick the region code from a dialect locale", () => {
    expect(splitLocale("zh-CN-liaoning")).toEqual({ language: "zh", region: "CN" });
  });

  it("should skip the script segment and still find the region", () => {
    expect(splitLocale("iu-Latn-CA")).toEqual({ language: "iu", region: "CA" });
  });

  it("should return an empty region when no region code exists", () => {
    expect(splitLocale("zh")).toEqual({ language: "zh", region: "" });
  });

  it("should support numeric region codes", () => {
    expect(splitLocale("es-419")).toEqual({ language: "es", region: "419" });
  });
});

describe("isMultilingualVoice", () => {
  it("should trust the Multilingual field when present", () => {
    expect(
      isMultilingualVoice({ ...mockVoices[0], Multilingual: true }),
    ).toBe(true);
    expect(
      isMultilingualVoice({ ...mockVoices[0], Multilingual: false }),
    ).toBe(false);
  });

  it("should fall back to ShortName matching when the field is missing", () => {
    expect(
      isMultilingualVoice({
        ...mockVoices[0],
        ShortName: "en-US-AvaMultilingualNeural",
      }),
    ).toBe(true);
    expect(isMultilingualVoice(mockVoices[0])).toBe(false);
  });
});

describe("filterVoices", () => {
  it("should return all voices when no condition is set", () => {
    expect(filterVoices(mockVoices, DEFAULT_VOICE_FILTERS)).toEqual(mockVoices);
  });

  it("should return an empty array for an empty source list", () => {
    expect(filterVoices([], DEFAULT_VOICE_FILTERS)).toEqual([]);
  });

  it("should not mutate the input voices array", () => {
    const snapshot = [...mockVoices];
    filterVoices(mockVoices, { ...DEFAULT_VOICE_FILTERS, gender: "Female" });
    expect(mockVoices).toEqual(snapshot);
  });

  describe("keyword", () => {
    it("should match ShortName case-insensitively", () => {
      const result = filterVoices(mockVoices, {
        ...DEFAULT_VOICE_FILTERS,
        keyword: "XIAOXIAO",
      });
      expect(shortNames(result)).toEqual(["zh-CN-XiaoxiaoNeural"]);
    });

    it("should match FriendlyName", () => {
      const result = filterVoices(mockVoices, {
        ...DEFAULT_VOICE_FILTERS,
        keyword: "Cantonese",
      });
      expect(shortNames(result)).toEqual(["zh-HK-HiuMaanNeural"]);
    });

    it("should match Name", () => {
      const result = filterVoices(mockVoices, {
        ...DEFAULT_VOICE_FILTERS,
        keyword: "GuyNeural",
      });
      expect(shortNames(result)).toEqual(["en-US-GuyNeural"]);
    });

    it("should match Locale case-insensitively", () => {
      const result = filterVoices(mockVoices, {
        ...DEFAULT_VOICE_FILTERS,
        keyword: "zh-hk",
      });
      expect(shortNames(result)).toEqual(["zh-HK-HiuMaanNeural"]);
    });

    it("should trim surrounding whitespace from the keyword", () => {
      const result = filterVoices(mockVoices, {
        ...DEFAULT_VOICE_FILTERS,
        keyword: "  jenny  ",
      });
      expect(shortNames(result)).toEqual(["en-US-JennyNeural"]);
    });

    it("should treat a whitespace-only keyword as no restriction", () => {
      const result = filterVoices(mockVoices, {
        ...DEFAULT_VOICE_FILTERS,
        keyword: "   ",
      });
      expect(result).toHaveLength(mockVoices.length);
    });

    it("should return an empty array when nothing matches", () => {
      const result = filterVoices(mockVoices, {
        ...DEFAULT_VOICE_FILTERS,
        keyword: "ja-JP",
      });
      expect(result).toEqual([]);
    });
  });

  describe("gender / language / region", () => {
    it("should filter by gender", () => {
      const result = filterVoices(mockVoices, {
        ...DEFAULT_VOICE_FILTERS,
        gender: "Male",
      });
      expect(shortNames(result)).toEqual([
        "zh-CN-YunxiNeural",
        "en-US-GuyNeural",
      ]);
    });

    it("should filter by language code", () => {
      const result = filterVoices(mockVoices, {
        ...DEFAULT_VOICE_FILTERS,
        language: "zh",
      });
      expect(shortNames(result)).toEqual([
        "zh-CN-XiaoxiaoNeural",
        "zh-CN-YunxiNeural",
        "zh-HK-HiuMaanNeural",
      ]);
    });

    it("should filter by region code", () => {
      const result = filterVoices(mockVoices, {
        ...DEFAULT_VOICE_FILTERS,
        region: "US",
      });
      expect(shortNames(result)).toEqual([
        "en-US-JennyNeural",
        "en-US-GuyNeural",
      ]);
    });

    it("should match every locale sharing the same region code", () => {
      const voices: Voice[] = [
        ...mockVoices,
        { ...mockVoices[0], ShortName: "zh-CN-liaoning-XiaobeiNeural", Locale: "zh-CN-liaoning" },
      ];
      const result = filterVoices(voices, {
        ...DEFAULT_VOICE_FILTERS,
        region: "CN",
      });
      expect(shortNames(result)).toEqual([
        "zh-CN-XiaoxiaoNeural",
        "zh-CN-YunxiNeural",
        "zh-CN-liaoning-XiaobeiNeural",
      ]);
    });
  });

  describe("multilingualOnly", () => {
    const voices: Voice[] = [
      { ...mockVoices[0], Multilingual: false },
      {
        ...mockVoices[3],
        ShortName: "en-US-AvaMultilingualNeural",
        Multilingual: true,
      },
    ];

    it("should keep only multilingual voices when enabled", () => {
      const result = filterVoices(voices, {
        ...DEFAULT_VOICE_FILTERS,
        multilingualOnly: true,
      });
      expect(shortNames(result)).toEqual(["en-US-AvaMultilingualNeural"]);
    });

    it("should combine with other conditions using AND", () => {
      const result = filterVoices(voices, {
        ...DEFAULT_VOICE_FILTERS,
        multilingualOnly: true,
        language: "zh",
      });
      expect(result).toEqual([]);
    });

    it("should not restrict anything when disabled", () => {
      expect(
        filterVoices(voices, { ...DEFAULT_VOICE_FILTERS, multilingualOnly: false }),
      ).toEqual(voices);
    });
  });

  describe("category / personality", () => {
    it("should filter by content category", () => {
      const result = filterVoices(mockVoices, {
        ...DEFAULT_VOICE_FILTERS,
        category: "News",
      });
      expect(shortNames(result)).toEqual([
        "zh-CN-XiaoxiaoNeural",
        "en-US-GuyNeural",
      ]);
    });

    it("should match dirty category tags after trimming whitespace", () => {
      const result = filterVoices(mockVoices, {
        ...DEFAULT_VOICE_FILTERS,
        category: "Novel",
      });
      expect(shortNames(result)).toEqual(["zh-CN-YunxiNeural"]);
    });

    it("should filter by voice personality", () => {
      const result = filterVoices(mockVoices, {
        ...DEFAULT_VOICE_FILTERS,
        personality: "Friendly",
      });
      expect(shortNames(result)).toEqual([
        "zh-CN-XiaoxiaoNeural",
        "en-US-JennyNeural",
      ]);
    });
  });

  describe("combined conditions (AND)", () => {
    it("should require every condition to match", () => {
      const filters: VoiceFilters = {
        keyword: "",
        gender: "Female",
        language: "zh",
        region: "CN",
        category: "News",
        personality: "Friendly",
        multilingualOnly: false,
      };
      expect(shortNames(filterVoices(mockVoices, filters))).toEqual([
        "zh-CN-XiaoxiaoNeural",
      ]);
    });

    it("should combine keyword, gender and category", () => {
      const result = filterVoices(mockVoices, {
        ...DEFAULT_VOICE_FILTERS,
        keyword: "neural",
        gender: "Male",
        category: "News",
      });
      expect(shortNames(result)).toEqual(["en-US-GuyNeural"]);
    });

    it("should return an empty array when combined conditions conflict", () => {
      const result = filterVoices(mockVoices, {
        ...DEFAULT_VOICE_FILTERS,
        gender: "Male",
        personality: "Friendly",
      });
      expect(result).toEqual([]);
    });
  });
});

describe("getVoiceFilterOptions", () => {
  it("should derive deduplicated and sorted options from voices", () => {
    expect(getVoiceFilterOptions(mockVoices)).toEqual({
      genders: ["Female", "Male"],
      // 置顶语种优先：zh 在 en 之前
      languages: ["zh", "en"],
      regions: ["CN", "HK", "US"],
      // " Novel" 与（若存在）"Novel" 归一为同一个 "Novel"
      categories: ["Dialect", "General", "News", "Novel"],
      personalities: [
        "Casual",
        "Conversational",
        "Cute",
        "Friendly",
        "Positive",
        "Professional",
        "Reliable",
        "Sunshine",
      ],
    });
  });

  it("should return empty option groups for an empty voice list", () => {
    expect(getVoiceFilterOptions([])).toEqual({
      genders: [],
      languages: [],
      regions: [],
      categories: [],
      personalities: [],
    });
  });

  it("should put pinned languages first, then sort the rest alphabetically", () => {
    const voices: Voice[] = ["de", "ja", "en", "fr", "zh", "ar"].map((lang, i) => ({
      ...mockVoices[0],
      ShortName: `voice-${i}`,
      Language: lang,
      Locale: `${lang}-XX`,
    }));

    expect(getVoiceFilterOptions(voices).languages).toEqual([
      "zh",
      "en",
      "fr",
      "ja",
      "ar",
      "de",
    ]);
  });

  it("should skip pinned languages that are absent from the data", () => {
    const voices: Voice[] = [mockVoices[0], mockVoices[3]];

    expect(getVoiceFilterOptions(voices).languages).toEqual(["zh", "en"]);
  });

  it("should derive unique regions from locale variants", () => {
    const voices: Voice[] = [
      { ...mockVoices[0], ShortName: "a", Locale: "zh-CN-liaoning" },
      { ...mockVoices[0], ShortName: "b", Locale: "zh-CN-shaanxi" },
      { ...mockVoices[0], ShortName: "c", Locale: "iu-Latn-CA" },
    ];

    expect(getVoiceFilterOptions(voices).regions).toEqual(["CA", "CN"]);
  });
});

describe("getDependentFilterOptions", () => {
  const filters = (patch: Partial<VoiceFilters>): VoiceFilters => ({
    ...DEFAULT_VOICE_FILTERS,
    ...patch,
  });

  it("无筛选时与全量选项一致", () => {
    expect(getDependentFilterOptions(mockVoices, DEFAULT_VOICE_FILTERS)).toEqual(
      getVoiceFilterOptions(mockVoices),
    );
  });

  it("选 language=zh 后，其它维度只从 zh 语音派生（自身仍列出全部语种）", () => {
    const opts = getDependentFilterOptions(mockVoices, filters({ language: "zh" }));

    // 自身豁免：语言仍列出 zh / en
    expect(opts.languages).toEqual(["zh", "en"]);
    // zh 语音（Xiaoxiao/云溪/HiuMaan）的地区 = CN, HK；性别 = Female, Male
    expect(opts.regions).toEqual(["CN", "HK"]);
    expect(opts.genders).toEqual(["Female", "Male"]);
    // zh 的风格不含 en 独有的 Conversational / Professional / Reliable
    expect(opts.personalities).toEqual(["Casual", "Cute", "Friendly", "Positive", "Sunshine"]);
  });

  it("选 region=HK 后，地区自身仍全量，语言/性别只剩 HK 语音的取值", () => {
    const opts = getDependentFilterOptions(mockVoices, filters({ region: "HK" }));

    // 地区自身豁免：仍列出全部地区
    expect(opts.regions).toEqual(["CN", "HK", "US"]);
    // HK 只有 HiuMaan（zh / Female）
    expect(opts.languages).toEqual(["zh"]);
    expect(opts.genders).toEqual(["Female"]);
    expect(opts.personalities).toEqual(["Casual"]);
  });

  it("多语言开关对所有维度级联生效", () => {
    const voices: Voice[] = [
      { ...mockVoices[0], Multilingual: false },
      { ...mockVoices[3], ShortName: "en-US-AvaMultilingualNeural", Multilingual: true },
    ];
    const opts = getDependentFilterOptions(voices, filters({ multilingualOnly: true }));

    // 只剩 en-US-Ava：语言 en、地区 US、性别 Female
    expect(opts.languages).toEqual(["en"]);
    expect(opts.regions).toEqual(["US"]);
    expect(opts.genders).toEqual(["Female"]);
  });

  it("关键字也参与级联收窄（关键字不自我豁免）", () => {
    const opts = getDependentFilterOptions(mockVoices, filters({ keyword: "Jenny" }));

    // 只剩 en-US-Jenny：性别 Female、地区 US、语言 en
    expect(opts.genders).toEqual(["Female"]);
    expect(opts.regions).toEqual(["US"]);
    expect(opts.languages).toEqual(["en"]);
  });

  it("某维度无匹配时返回空数组而非报错", () => {
    const opts = getDependentFilterOptions(mockVoices, filters({ keyword: "nonexistent" }));
    expect(opts.genders).toEqual([]);
    expect(opts.regions).toEqual([]);
  });
});
