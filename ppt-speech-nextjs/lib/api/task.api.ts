/**
 * 任务相关 API 调用。
 *
 * 所有请求地址由 `API_BASE_URL`（`NEXT_PUBLIC_API_BASE_URL`）拼接为绝对地址，
 * 浏览器直连后端（含 SSE），不走 Next rewrite 代理以避免 SSE 被缓冲（ADR-0003）。
 */

import type { ApiError } from "@/lib/types/voice";
import type {
  CreateTaskResponse,
  GetTasksSnapshotResponse,
  HealthResponse,
  TaskSnapshot,
} from "@/lib/types/task";
import { API_BASE_URL, request } from "./api";

const TASKS_ENDPOINT = "/api/v1/tasks";
const HEALTH_ENDPOINT = "/api/v1/health";

export type ApiResult<T> =
  | { data: T; ok: true }
  | { error: ApiError; ok: false };

const JSON_HEADERS: HeadersInit = { Accept: "application/json" };

/** 上传 pptx + 配置创建后台处理任务。 */
export async function createTask(
  formData: FormData,
): Promise<ApiResult<CreateTaskResponse>> {
  return request<CreateTaskResponse>(`${API_BASE_URL}${TASKS_ENDPOINT}`, {
    method: "POST",
    body: formData,
  });
}

/** 查询单个任务快照（详情页首屏回填 / 断线重连用；含创建参数）。 */
export async function getTask(taskId: string): Promise<ApiResult<TaskSnapshot>> {
  return request<TaskSnapshot>(
    `${API_BASE_URL}${TASKS_ENDPOINT}/${encodeURIComponent(taskId)}`,
    { method: "GET", headers: JSON_HEADERS },
  );
}

/** 批量快照：列表页首屏一次取回本地记录的所有任务（后端按 ids 过滤）。 */
export async function getTasksSnapshot(
  ids: string[],
): Promise<ApiResult<GetTasksSnapshotResponse>> {
  const query = ids.map((id) => encodeURIComponent(id)).join(",");
  return request<GetTasksSnapshotResponse>(
    `${API_BASE_URL}${TASKS_ENDPOINT}?ids=${query}`,
    { method: "GET", headers: JSON_HEADERS },
  );
}

/** 结果下载地址（浏览器直接访问下载，不走 fetch 以触发保存）。 */
export function getResultDownloadUrl(taskId: string): string {
  return `${API_BASE_URL}${TASKS_ENDPOINT}/${encodeURIComponent(taskId)}/result`;
}

/** 健康检查（侧边栏底部状态点用）。 */
export async function fetchHealth(): Promise<ApiResult<HealthResponse>> {
  return request<HealthResponse>(`${API_BASE_URL}${HEALTH_ENDPOINT}`, {
    method: "GET",
    headers: JSON_HEADERS,
  });
}
