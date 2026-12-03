/**
 * 调用后端语音 API 的工具函数。
 */

import type { ApiError } from "@/lib/types/voice";

/**
 * 后端 API 基础地址（浏览器直连，含 SSE，不走 Next rewrite 代理以避免 SSE 被缓冲）。
 *
 * 可通过 NEXT_PUBLIC_API_BASE_URL 环境变量覆盖；未设置时回退到本地后端默认地址，
 * 避免请求打到前端自身导致 404。末尾斜杠会被去除，便于拼接以 "/" 开头的路径。
 */
const DEFAULT_API_BASE_URL = "http://127.0.0.1:8000";

function resolveBaseUrl(): string {
  // v8 ignore next: SSR / 非 Node 环境分支，jsdom 单测下 process 始终存在无法覆盖
  if (typeof process === "undefined") return DEFAULT_API_BASE_URL;
  const env = (process.env as Record<string, string | undefined>)
    .NEXT_PUBLIC_API_BASE_URL;
  const value = env && env.trim();
  return value ? value.replace(/\/+$/, "") : DEFAULT_API_BASE_URL;
}

export const API_BASE_URL = resolveBaseUrl();

/**
 * 统一的请求封装：处理非 2xx 响应，解析 JSON，并返回结构化错误。
 */
export async function request<T>(
  input: string,
  init?: RequestInit,
): Promise<{ data: T; ok: true } | { error: ApiError; ok: false }> {
  try {
    const response = await fetch(input, init);
    const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
    const isJson = contentType.includes("application/json");

    if (!response.ok) {
      if (isJson) {
        const body = (await response.json()) as Partial<ApiError>;
        return {
          ok: false,
          error: {
            code: body.code ?? `http_${response.status}`,
            detail:
              body.detail ??
              (response.statusText || `HTTP ${response.status}`),
          },
        };
      }
      return {
        ok: false,
        error: {
          code: `http_${response.status}`,
          detail: response.statusText || `HTTP ${response.status}`,
        },
      };
    }

    const data = (isJson ? await response.json() : (await response.text()) as unknown) as T;
    return { ok: true, data };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      error: {
        code: "network_error",
        detail: message,
      },
    };
  }
}
