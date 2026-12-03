/**
 * SSE 进度订阅：单任务流（详情页）与多任务流（列表页）。
 *
 * 浏览器直连后端（URL 用 `API_BASE_URL` 拼绝对地址），避免被 Next.js 缓冲
 * （ADR-0003）。`EventSource` 只支持 GET、无自定义 header，后端进度接口为
 * GET 无鉴权，可直接使用。
 */

import type { ProgressEvent } from "@/lib/types/task";
import { API_BASE_URL } from "./api";

const TASKS_ENDPOINT = "/api/v1/tasks";

/** SSE 订阅回调。 */
export interface ProgressHandlers {
  /** 收到一条进度事件（已解析为 ProgressEvent）。 */
  onEvent: (event: ProgressEvent) => void;
  /** 连接错误（含断线）。终态后由调用方决定是否关闭/重连。 */
  onError?: (error: Event) => void;
  /** 连接建立。 */
  onOpen?: () => void;
}

/**
 * 把 SSE `data:` 行的 JSON 字符串解析为 ProgressEvent。
 *
 * 纯函数，可独立测试：单/多任务流共用。解析失败或缺少 task_id 返回 null
 * （心跳注释行不会触发 onmessage，这里只处理 data 载荷）。
 */
export function parseProgressEvent(raw: string): ProgressEvent | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof (parsed as ProgressEvent).task_id !== "string"
    ) {
      return null;
    }
    return parsed as ProgressEvent;
  } catch {
    return null;
  }
}

function openEventSource(url: string, handlers: ProgressHandlers): () => void {
  // SSR / 无 EventSource 环境（如单测未 mock）下安全降级为空订阅。
  if (typeof EventSource === "undefined") {
    return () => {};
  }

  const es = new EventSource(url, { withCredentials: false });

  es.onmessage = (ev: MessageEvent) => {
    const event = parseProgressEvent(typeof ev.data === "string" ? ev.data : "");
    if (event) handlers.onEvent(event);
  };
  if (handlers.onError) es.onerror = handlers.onError;
  if (handlers.onOpen) es.onopen = handlers.onOpen;

  return () => {
    es.onmessage = null;
    es.onerror = null;
    es.onopen = null;
    es.close();
  };
}

/** 单任务 SSE：详情页用 `GET /api/v1/tasks/{task_id}/progress`。 */
export function subscribeProgress(
  taskId: string,
  handlers: ProgressHandlers,
): () => void {
  const url = `${API_BASE_URL}${TASKS_ENDPOINT}/${encodeURIComponent(taskId)}/progress`;
  return openEventSource(url, handlers);
}

/** 多任务 SSE：列表页用 `GET /api/v1/tasks/progress?ids=<...>`。ids 变化时由调用方重订阅。 */
export function subscribeTasksProgress(
  ids: string[],
  handlers: ProgressHandlers,
): () => void {
  const query = ids.map((id) => encodeURIComponent(id)).join(",");
  const url = `${API_BASE_URL}${TASKS_ENDPOINT}/progress?ids=${query}`;
  return openEventSource(url, handlers);
}
