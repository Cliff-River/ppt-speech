import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Voice } from "@/lib/types/voice";
import { useVoicesList } from "./useVoicesList";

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

describe("useVoicesList", () => {
  describe("initial state", () => {
    it("should return all voices and default filters on mount", () => {
      const { result } = renderHook(() => useVoicesList(mockVoices));

      expect(result.current.filteredVoices).toEqual(mockVoices);
      expect(result.current.filters).toEqual({
        keyword: "",
        gender: null,
        language: null,
        region: null,
        category: null,
        personality: null,
        multilingualOnly: false,
      });
      expect(typeof result.current.setFilters).toBe("function");
      expect(typeof result.current.resetFilters).toBe("function");
    });

    it("should derive available filter options from the source voices", () => {
      const { result } = renderHook(() => useVoicesList(mockVoices));

      expect(result.current.availableOptions).toEqual({
        genders: ["Female", "Male"],
        languages: ["zh", "en"],
        regions: ["CN", "US"],
        categories: ["General", "News"],
        personalities: [
          "Conversational",
          "Friendly",
          "Positive",
          "Professional",
          "Reliable",
        ],
      });
    });

    it("should handle an empty voice list", () => {
      const { result } = renderHook(() => useVoicesList([]));

      expect(result.current.filteredVoices).toEqual([]);
      expect(result.current.availableOptions.genders).toEqual([]);
    });

    it("should apply initialFilters when provided", () => {
      const { result } = renderHook(() =>
        useVoicesList(mockVoices, { initialFilters: { gender: "Male" } }),
      );

      expect(result.current.filters.gender).toBe("Male");
      expect(shortNames(result.current.filteredVoices)).toEqual([
        "en-US-GuyNeural",
      ]);
    });
  });

  describe("setFilters", () => {
    it("should update filtered results according to the new condition", () => {
      const { result } = renderHook(() => useVoicesList(mockVoices));

      act(() => {
        result.current.setFilters({ keyword: "jenny" });
      });

      expect(shortNames(result.current.filteredVoices)).toEqual([
        "en-US-JennyNeural",
      ]);
    });

    it("should merge the patch without dropping previously set conditions", () => {
      const { result } = renderHook(() => useVoicesList(mockVoices));

      act(() => {
        result.current.setFilters({ gender: "Female" });
      });
      expect(shortNames(result.current.filteredVoices)).toEqual([
        "zh-CN-XiaoxiaoNeural",
        "en-US-JennyNeural",
      ]);

      // 再设置 region 时，gender 条件应继续生效（AND 叠加而非覆盖）
      act(() => {
        result.current.setFilters({ region: "US" });
      });

      expect(result.current.filters).toMatchObject({
        gender: "Female",
        region: "US",
      });
      expect(shortNames(result.current.filteredVoices)).toEqual([
        "en-US-JennyNeural",
      ]);
    });

    it("should clear a condition when it is set back to its unrestricted value", () => {
      const { result } = renderHook(() =>
        useVoicesList(mockVoices, { initialFilters: { gender: "Male" } }),
      );

      act(() => {
        result.current.setFilters({ gender: null });
      });

      expect(result.current.filters.gender).toBeNull();
      expect(result.current.filteredVoices).toEqual(mockVoices);
    });

    it("should filter to multilingual voices when multilingualOnly is set", () => {
      const voices: Voice[] = [
        { ...mockVoices[0], Multilingual: false },
        {
          ...mockVoices[1],
          ShortName: "en-US-AvaMultilingualNeural",
          Multilingual: true,
        },
      ];
      const { result } = renderHook(() => useVoicesList(voices));

      act(() => {
        result.current.setFilters({ multilingualOnly: true });
      });

      expect(shortNames(result.current.filteredVoices)).toEqual([
        "en-US-AvaMultilingualNeural",
      ]);

      act(() => {
        result.current.resetFilters();
      });

      expect(result.current.filteredVoices).toEqual(voices);
    });
  });

  describe("cascade options", () => {
    it("availableOptions 随筛选级联：选 language=zh 后地区/性别收窄，语言自身仍全量", () => {
      const { result } = renderHook(() => useVoicesList(mockVoices));

      act(() => {
        result.current.setFilters({ language: "zh" });
      });

      // 语言自身豁免：仍可切换到 en
      expect(result.current.availableOptions.languages).toEqual(["zh", "en"]);
      // mock 中 zh 只有 zh-CN-Xiaoxiao（Female / CN）
      expect(result.current.availableOptions.regions).toEqual(["CN"]);
      expect(result.current.availableOptions.genders).toEqual(["Female"]);
    });
  });

  describe("resetFilters", () => {
    it("should clear all conditions back to defaults", () => {
      const { result } = renderHook(() => useVoicesList(mockVoices));

      act(() => {
        result.current.setFilters({
          keyword: "guy",
          gender: "Male",
          region: "US",
        });
      });
      expect(shortNames(result.current.filteredVoices)).toEqual([
        "en-US-GuyNeural",
      ]);

      act(() => {
        result.current.resetFilters();
      });

      expect(result.current.filters).toEqual({
        keyword: "",
        gender: null,
        language: null,
        region: null,
        category: null,
        personality: null,
        multilingualOnly: false,
      });
      expect(result.current.filteredVoices).toEqual(mockVoices);
    });

    it("should restore the initialFilters provided at mount", () => {
      const { result } = renderHook(() =>
        useVoicesList(mockVoices, { initialFilters: { language: "zh" } }),
      );

      act(() => {
        result.current.setFilters({ language: "en", gender: "Male" });
      });
      expect(shortNames(result.current.filteredVoices)).toEqual([
        "en-US-GuyNeural",
      ]);

      act(() => {
        result.current.resetFilters();
      });

      expect(result.current.filters).toMatchObject({
        language: "zh",
        gender: null,
      });
      expect(shortNames(result.current.filteredVoices)).toEqual([
        "zh-CN-XiaoxiaoNeural",
      ]);
    });
  });

  describe("reactivity and memoization", () => {
    it("should recompute filtered voices when the voices prop changes", () => {
      const { result, rerender } = renderHook(
        ({ voices }) => useVoicesList(voices),
        { initialProps: { voices: mockVoices } },
      );

      expect(result.current.filteredVoices).toHaveLength(3);

      rerender({ voices: mockVoices.slice(0, 1) });

      expect(shortNames(result.current.filteredVoices)).toEqual([
        "zh-CN-XiaoxiaoNeural",
      ]);
    });

    it("should keep a stable filteredVoices reference across unrelated rerenders", () => {
      const { result, rerender } = renderHook(() => useVoicesList(mockVoices));

      const firstResult = result.current.filteredVoices;
      rerender();
      expect(result.current.filteredVoices).toBe(firstResult);

      act(() => {
        result.current.setFilters({ gender: "Female" });
      });
      expect(result.current.filteredVoices).not.toBe(firstResult);
    });

    it("should keep stable setFilters / resetFilters references across rerenders", () => {
      const { result, rerender } = renderHook(() => useVoicesList(mockVoices));

      const { setFilters, resetFilters } = result.current;
      rerender();

      expect(result.current.setFilters).toBe(setFilters);
      expect(result.current.resetFilters).toBe(resetFilters);
    });
  });
});
