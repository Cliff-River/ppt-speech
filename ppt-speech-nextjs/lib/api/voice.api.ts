/**
 * 语音相关 API 调用。
 *
 * 语音列表在客户端进程内缓存 5 分钟：首页与新建任务页共享同一份数据，
 * 避免每次进入页面都重复拉取数百条音色。用户主动「重试」时用
 * `force: true` 绕过缓存。
 */

import type { ApiError, ListVoicesResponse, Voice } from "@/lib/types/voice";
import { API_BASE_URL, request } from "./api";

const VOICES_ENDPOINT = "/api/v1/voices";
const VOICES_CACHE_TTL_MS = 5 * 60 * 1000;

type FetchVoicesResult = { data: Voice[]; ok: true } | { error: ApiError; ok: false };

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
