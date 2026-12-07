import { describe, it, expect, beforeEach, vi } from "vitest";
import { clearVoicesCache, fetchVoices, previewVoice } from "./voice.api";
import type { Voice, ApiError } from "@/lib/types/voice";

// 模拟 request 函数
vi.mock("./api", () => ({
  API_BASE_URL: "",
  request: vi.fn(),
}));

import { request } from "./api";

const mockVoices: Voice[] = [
  {
    Name: "Microsoft Server Speech Text to Speech Voice (zh-CN, XiaoxiaoNeural)",
    ShortName: "zh-CN-XiaoxiaoNeural",
    Gender: "Female",
    Locale: "zh-CN",
    SuggestedCodec: "audio-24khz-48kbitrate-mono-mp3",
    FriendlyName: "Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)",
    Status: "GA",
    VoiceTag: {
      ContentCategories: ["News", "Novel"],
      VoicePersonalities: ["Warm", "Friendly"],
    },
    Language: "Chinese (Mandarin, simplified)",
  },
  {
    Name: "Microsoft Server Speech Text to Speech Voice (en-US, JennyNeural)",
    ShortName: "en-US-JennyNeural",
    Gender: "Female",
    Locale: "en-US",
    SuggestedCodec: "audio-24khz-48kbitrate-mono-mp3",
    FriendlyName: "Microsoft Jenny Online (Natural) - English (US)",
    Status: "GA",
    VoiceTag: {
      ContentCategories: ["News", "Conversation"],
      VoicePersonalities: ["Professional", "Friendly"],
    },
    Language: "English (US)",
  },
];

describe("voice.api.ts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearVoicesCache();
  });

  describe("fetchVoices()", () => {
    it("should call request with correct URL and options", async () => {
      const requestMock = vi.mocked(request);
      requestMock.mockResolvedValue({
        ok: true,
        data: { voices: mockVoices },
      });

      await fetchVoices();

      expect(requestMock).toHaveBeenCalledTimes(1);
      expect(requestMock).toHaveBeenCalledWith("/api/v1/voices", {
        method: "GET",
        headers: { Accept: "application/json" },
      });
    });

    it("should return voices array on successful response", async () => {
      const requestMock = vi.mocked(request);
      requestMock.mockResolvedValue({
        ok: true,
        data: { voices: mockVoices },
      });

      const result = await fetchVoices();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data).toEqual(mockVoices);
        expect(result.data).toHaveLength(2);
        expect(result.data[0].ShortName).toBe("zh-CN-XiaoxiaoNeural");
      }
    });

    it("should return empty array when voices is undefined in response", async () => {
      const requestMock = vi.mocked(request);
      requestMock.mockResolvedValue({
        ok: true,
        data: {},
      });

      const result = await fetchVoices();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data).toEqual([]);
      }
    });

    it("should return empty array when voices is null in response", async () => {
      const requestMock = vi.mocked(request);
      requestMock.mockResolvedValue({
        ok: true,
        data: { voices: null as unknown as Voice[] },
      });

      const result = await fetchVoices();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data).toEqual([]);
      }
    });

    it("should propagate error when request fails with structured error", async () => {
      const mockError: ApiError = {
        code: "server_error",
        detail: "Internal server error",
      };
      const requestMock = vi.mocked(request);
      requestMock.mockResolvedValue({
        ok: false,
        error: mockError,
      });

      const result = await fetchVoices();

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toEqual(mockError);
      }
    });

    it("should propagate error when request fails with HTTP error", async () => {
      const mockError: ApiError = {
        code: "http_401",
        detail: "Unauthorized",
      };
      const requestMock = vi.mocked(request);
      requestMock.mockResolvedValue({
        ok: false,
        error: mockError,
      });

      const result = await fetchVoices();

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("http_401");
        expect(result.error.detail).toBe("Unauthorized");
      }
    });

    it("should merge custom RequestInit options with defaults", async () => {
      const requestMock = vi.mocked(request);
      requestMock.mockResolvedValue({
        ok: true,
        data: { voices: [] },
      });

      const customOptions: RequestInit = {
        cache: "no-store",
        headers: { Authorization: "Bearer token" },
      };

      await fetchVoices(customOptions);

      expect(requestMock).toHaveBeenCalledWith("/api/v1/voices", {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: "Bearer token",
        },
        cache: "no-store",
      });
    });

    it("should allow overriding method via custom options", async () => {
      const requestMock = vi.mocked(request);
      requestMock.mockResolvedValue({
        ok: true,
        data: { voices: [] },
      });

      // 虽然语义上不应该覆盖 GET，但我们要测试自定义选项能覆盖默认值
      const customOptions: RequestInit = {
        method: "POST",
      };

      await fetchVoices(customOptions);

      expect(requestMock).toHaveBeenCalledWith("/api/v1/voices", {
        method: "POST",
        headers: { Accept: "application/json" },
      });
    });

    it("should return empty voices array when API returns empty list", async () => {
      const requestMock = vi.mocked(request);
      requestMock.mockResolvedValue({
        ok: true,
        data: { voices: [] },
      });

      const result = await fetchVoices();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data).toEqual([]);
        expect(result.data).toHaveLength(0);
      }
    });

    it("should reuse the cached result within the TTL", async () => {
      const requestMock = vi.mocked(request);
      requestMock.mockResolvedValue({
        ok: true,
        data: { voices: mockVoices },
      });

      await fetchVoices();
      const second = await fetchVoices();

      expect(requestMock).toHaveBeenCalledTimes(1);
      expect(second).toEqual({ ok: true, data: mockVoices });
    });

    it("should bypass the cache when force is true", async () => {
      const requestMock = vi.mocked(request);
      requestMock.mockResolvedValue({
        ok: true,
        data: { voices: mockVoices },
      });

      await fetchVoices();
      await fetchVoices({ force: true });

      expect(requestMock).toHaveBeenCalledTimes(2);
      // force 是自定义字段，不应透传给底层 request
      expect(requestMock).toHaveBeenLastCalledWith("/api/v1/voices", {
        method: "GET",
        headers: { Accept: "application/json" },
      });
    });

    it("should not cache failures", async () => {
      const requestMock = vi.mocked(request);
      requestMock.mockResolvedValue({
        ok: false,
        error: { code: "voices_failed", detail: "boom" },
      });

      await fetchVoices();
      await fetchVoices();

      expect(requestMock).toHaveBeenCalledTimes(2);
    });

    it("should dedupe concurrent in-flight requests", async () => {
      const requestMock = vi.mocked(request);
      let resolveRequest!: (value: Awaited<ReturnType<typeof request>>) => void;
      requestMock.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveRequest = resolve;
          }),
      );

      const first = fetchVoices();
      const second = fetchVoices();

      expect(requestMock).toHaveBeenCalledTimes(1);

      resolveRequest({ ok: true, data: { voices: mockVoices } });
      await expect(first).resolves.toEqual({ ok: true, data: mockVoices });
      await expect(second).resolves.toEqual({ ok: true, data: mockVoices });
    });
  });

  describe("previewVoice()", () => {
    const params = {
      text: "你好",
      voiceName: "zh-CN-XiaoxiaoNeural",
      speechRate: "-10%",
    };

    it("posts form data and decodes audio with word timings", async () => {
      const controller = new AbortController();
      const payload = {
        content_type: "audio/mpeg",
        audio_base64: btoa("mp3"),
        duration_ms: 660,
        boundary: "word",
        words: [
          { text: "生活", offset_ms: 0, duration_ms: 320 },
          { text: "海洋", offset_ms: 320, duration_ms: 340 },
        ],
      };
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue(payload),
      });
      vi.stubGlobal("fetch", fetchMock);

      const result = await previewVoice(params, controller.signal);

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error("unreachable");
      expect(result.data.blob.type).toBe("audio/mpeg");
      expect(result.data.words).toEqual(payload.words);
      expect(result.data.durationMs).toBe(660);
      expect(result.data.boundary).toBe("word");

      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe("/api/v1/voices/preview");
      expect(init.method).toBe("POST");
      expect(init.headers).toEqual({ Accept: "application/json" });
      expect(init.signal).toBe(controller.signal);
      const body = init.body as FormData;
      expect(body.get("text")).toBe("你好");
      expect(body.get("voice_name")).toBe(params.voiceName);
      expect(body.get("speech_rate")).toBe(params.speechRate);
    });

    it("normalizes a missing word boundary to none", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: vi.fn().mockResolvedValue({
            audio_base64: btoa("mp3"),
            duration_ms: 0,
            boundary: "sentence",
          }),
        }),
      );

      const result = await previewVoice(params);

      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error("unreachable");
      expect(result.data.boundary).toBe("none");
      expect(result.data.words).toEqual([]);
      expect(result.data.blob.type).toBe("audio/mpeg");
    });

    it("returns a structured backend error", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 422,
          statusText: "Unprocessable Entity",
          json: vi.fn().mockResolvedValue({ code: "invalid_config", detail: "语速错误" }),
        }),
      );

      await expect(previewVoice(params)).resolves.toEqual({
        ok: false,
        error: { code: "invalid_config", detail: "语速错误" },
      });
    });

    it("falls back to the HTTP status when the error body is not JSON", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 502,
          statusText: "Bad Gateway",
          json: vi.fn().mockRejectedValue(new Error("not json")),
        }),
      );

      await expect(previewVoice(params)).resolves.toEqual({
        ok: false,
        error: { code: "http_502", detail: "Bad Gateway" },
      });
    });

    it("uses the numeric status when statusText is empty", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 500,
          statusText: "",
          json: vi.fn().mockResolvedValue(null),
        }),
      );

      await expect(previewVoice(params)).resolves.toEqual({
        ok: false,
        error: { code: "http_500", detail: "HTTP 500" },
      });
    });

    it.each([new Error("offline"), "offline"])("normalizes network error %s", async (error) => {
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(error));

      await expect(previewVoice(params)).resolves.toEqual({
        ok: false,
        error: { code: "network_error", detail: "offline" },
      });
    });
  });
});
