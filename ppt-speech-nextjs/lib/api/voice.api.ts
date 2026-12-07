/**
 * 语音相关 API 调用。
 *
 * 语音列表在客户端进程内缓存 5 分钟：首页与新建任务页共享同一份数据，
 * 避免每次进入页面都重复拉取数百条音色。用户主动「重试」时用
 * `force: true` 绕过缓存。
 */

import type {
  ApiError,
  ListVoicesResponse,
  PreviewWord,
  Voice,
  VoicePreviewResponse,
} from "@/lib/types/voice";
import { base64ToBlob } from "@/lib/utils/voicePreview";
import { API_BASE_URL, request } from "./api";

const VOICES_ENDPOINT = "/api/v1/voices";
const VOICE_PREVIEW_ENDPOINT = "/api/v1/voices/preview";
const VOICES_CACHE_TTL_MS = 5 * 60 * 1000;

type FetchVoicesResult = { data: Voice[]; ok: true } | { error: ApiError; ok: false };

/** 可直接播放的试听音频及其词时间轴。 */
export interface PreviewSpeech {
  blob: Blob;
  words: PreviewWord[];
  durationMs: number;
  boundary: "word" | "none";
}

type PreviewVoiceResult = { data: PreviewSpeech; ok: true } | { error: ApiError; ok: false };

interface PreviewVoiceParams {
  text: string;
  voiceName: string;
  speechRate: string;
}

interface VoicesCacheEntry {
  data: Voice[];
  expiresAt: number;
}

let cache: VoicesCacheEntry | null = null;
let inflight: Promise<FetchVoicesResult> | null = null;

/** 清空语音列表缓存（测试用；用户主动刷新走 `force`）。 */
export function clearVoicesCache(): void {
  cache = null;
  inflight = null;
}

async function loadVoices(init: RequestInit): Promise<FetchVoicesResult> {
  const url = `${API_BASE_URL}${VOICES_ENDPOINT}`;
  const mergedHeaders: HeadersInit = {
    Accept: "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  const result = await request<ListVoicesResponse>(url, {
    method: "GET",
    ...init,
    headers: mergedHeaders,
  });
  if (!result.ok) return result;
  return { ok: true, data: result.data.voices ?? [] };
}

/**
 * 拉取后端可用语音列表（带 5 分钟缓存）。
 *
 * @param options 标准 RequestInit；额外支持 `force` 绕过缓存。
 * @see {@link https://developer.mozilla.org/docs/Web/API/fetch fetch}
 */
export async function fetchVoices(
  options?: RequestInit & { force?: boolean },
): Promise<FetchVoicesResult> {
  const { force, ...init } = options ?? {};

  if (!force) {
    if (cache && cache.expiresAt > Date.now()) {
      return { ok: true, data: cache.data };
    }
    if (inflight) return inflight;
  }

  const promise = loadVoices(init);
  if (!force) inflight = promise;

  try {
    const result = await promise;
    if (result.ok) {
      cache = { data: result.data, expiresAt: Date.now() + VOICES_CACHE_TTL_MS };
    }
    return result;
  } finally {
    if (inflight === promise) inflight = null;
  }
}

/** 使用指定语音与语速合成短文本，返回音频 Blob 与逐词时间轴。 */
export async function previewVoice(
  params: PreviewVoiceParams,
  signal?: AbortSignal,
): Promise<PreviewVoiceResult> {
  const formData = new FormData();
  formData.append("text", params.text);
  formData.append("voice_name", params.voiceName);
  formData.append("speech_rate", params.speechRate);

  try {
    const response = await fetch(`${API_BASE_URL}${VOICE_PREVIEW_ENDPOINT}`, {
      method: "POST",
      headers: { Accept: "application/json" },
      body: formData,
      signal,
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as Partial<ApiError> | null;
      return {
        ok: false,
        error: {
          code: body?.code ?? `http_${response.status}`,
          detail: body?.detail ?? (response.statusText || `HTTP ${response.status}`),
        },
      };
    }

    const body = (await response.json()) as VoicePreviewResponse;
    return {
      ok: true,
      data: {
        blob: base64ToBlob(body.audio_base64, body.content_type || "audio/mpeg"),
        words: body.words ?? [],
        durationMs: body.duration_ms ?? 0,
        boundary: body.boundary === "word" ? "word" : "none",
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: {
        code: "network_error",
        detail: err instanceof Error ? err.message : String(err),
      },
    };
  }
}
