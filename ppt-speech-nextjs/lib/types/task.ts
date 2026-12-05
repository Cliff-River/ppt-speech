/**
 * 任务相关类型定义。
 *
 * 与后端 `GET /api/v1/tasks*` 与 SSE 进度流的返回结构保持一致
 * （见 `ppt-speech-python/docs/api.md` 与 `docs/spec.md` §4.3）。
 */

export type TaskStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";

export type TaskStage =
  | "VALIDATING"
  | "READING_NOTES"
  | "SYNTHESIZING"
  | "EMBEDDING"
  | "SETTING_TRANSITION"
  | "SAVING"
  | "COMPLETED"
  | "FAILED";

/** 后端 SSE / 快照返回的进度事件。 */
export interface ProgressEvent {
  task_id: string;
  status: TaskStatus;
  stage: TaskStage;
  slide_idx: number;
  total_slides: number;
  percent: number;
  eta_seconds: number | null;
  message: string;
  timestamp: number;
  error: string | null;
  result_ready: boolean;
}

/** POST /api/v1/tasks 成功响应。 */
export interface CreateTaskResponse {
  task_id: string;
  status: TaskStatus;
  progress_url: string;
  result_url: string;
}

/**
 * 任务快照：在 ProgressEvent 基础上补创建参数。
 *
 * 后端返回（GET 详情 / 批量列表 / SSE 首事件），供「重试/再做一份」精确预填
 * 创建页配置（ADR-0003）。
 */
export interface TaskSnapshot extends ProgressEvent {
  voice_name: string;
  speech_rate: string;
  auto_advance: boolean;
  auto_advance_delay: number;
  original_filename: string;
}

/** GET /api/v1/tasks?ids= 响应。 */
export interface GetTasksSnapshotResponse {
  tasks: TaskSnapshot[];
}

/** GET /api/v1/health 响应。 */
export interface HealthResponse {
  status: "ok" | "degraded";
  redis: boolean;
  version: string;
}

/** 终态判断（与后端 TaskStatus.is_terminal 语义一致）。 */
export const TERMINAL_STATUSES: ReadonlySet<TaskStatus> = new Set([
  "COMPLETED",
  "FAILED",
]);

export function isTerminalStatus(status: TaskStatus | string | null | undefined): boolean {
  return status != null && TERMINAL_STATUSES.has(status as TaskStatus);
}
