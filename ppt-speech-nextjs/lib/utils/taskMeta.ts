import type { TaskStage, TaskStatus } from "@/lib/types/task";

/** 状态 → i18n key（相对根命名空间，如 "task.status.pending"）。 */
export const STATUS_LABEL_KEY: Record<TaskStatus, string> = {
  PENDING: "task.status.pending",
  PROCESSING: "task.status.processing",
  COMPLETED: "task.status.completed",
  FAILED: "task.status.failed",
};

/** 阶段 → i18n key（相对根命名空间，如 "progress.stages.synthesizing"）。 */
export const STAGE_LABEL_KEY: Record<TaskStage, string> = {
  VALIDATING: "progress.stages.validating",
  READING_NOTES: "progress.stages.readingNotes",
  SYNTHESIZING: "progress.stages.synthesizing",
  EMBEDDING: "progress.stages.embedding",
  SETTING_TRANSITION: "progress.stages.settingTransition",
  SAVING: "progress.stages.saving",
  COMPLETED: "progress.stages.completed",
  FAILED: "progress.stages.failed",
};

/** 状态 → HeroUI Chip color（accent/default/success/danger）。 */
export function statusColor(
  status: TaskStatus,
): "success" | "danger" | "accent" | "default" {
  switch (status) {
    case "COMPLETED":
      return "success";
    case "FAILED":
      return "danger";
    case "PROCESSING":
      return "accent";
    default:
      return "default";
  }
}

function getBrowserLocale(): string | undefined {
  return typeof navigator !== "undefined" && navigator.language
    ? navigator.language
    : undefined;
}

/**
 * 格式化剩余时间（秒）为区域感知的相对时间文案（如 "in 12 seconds" / "1 分後"）。
 * null / 非法值 → 空串。
 */
export function formatEta(seconds: number | null, locale?: string): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "";
  const total = Math.round(seconds);
  const loc = locale ?? getBrowserLocale();
  try {
    const rtf = new Intl.RelativeTimeFormat(loc, { numeric: "auto" });
    if (total < 60) return rtf.format(total, "second");
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return rest > 0
      ? `${rtf.format(minutes, "minute")} ${rtf.format(rest, "second")}`
      : rtf.format(minutes, "minute");
  } catch {
    return `${total}s`;
  }
}

/**
 * 将后端 epoch 秒时间戳格式化为本地日期时间字符串。
 */
export function formatDateTime(timestampSeconds: number): string {
  if (!timestampSeconds || !Number.isFinite(timestampSeconds)) return "";
  return new Date(timestampSeconds * 1000).toLocaleString();
}
