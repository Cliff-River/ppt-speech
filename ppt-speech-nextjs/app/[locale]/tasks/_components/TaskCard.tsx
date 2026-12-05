"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button, useIsHydrated } from "@heroui/react";
import { Download, RefreshCw, Trash2 } from "lucide-react";
import type { TaskSnapshot } from "@/lib/types/task";
import { getResultDownloadUrl } from "@/lib/api/task.api";
import {
  STAGE_LABEL_KEY,
  formatDateTime,
  formatEta,
} from "@/lib/utils/taskMeta";
import TaskStatusBadge from "@/components/ui/TaskStatusBadge";

interface TaskCardProps {
  task: TaskSnapshot;
  onRetry: (task: TaskSnapshot) => void;
  onRemove: (taskId: string) => void;
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/** 单个任务卡片：点击进入详情；含下载 / 重试 / 移除操作。 */
export default function TaskCard({ task, onRetry, onRemove }: TaskCardProps) {
  const t = useTranslations();
  const router = useRouter();
  const isHydrated = useIsHydrated();

  const percent = clampPercent(task.percent);
  // 时间/时区相关格式化推迟到水合后，避免 SSR 与客户端首屏不一致。
  const eta = isHydrated ? formatEta(task.eta_seconds) : "";
  const createdAt = isHydrated ? formatDateTime(task.timestamp) : "";
  const showSlides = task.total_slides > 0;

  const openDetail = () => router.push(`/tasks/${task.task_id}`);

  return (
    <div
      onClick={openDetail}
      className="group flex cursor-pointer flex-col gap-3 rounded-2xl border border-default-200 bg-content1 p-4 transition-shadow hover:shadow-md"
    >
      {/* 标题行：文件名 + 状态 */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-foreground" title={task.original_filename}>
            {task.original_filename}
          </p>
          <p className="mt-0.5 truncate text-xs text-default-500">
            {t("taskList.meta.voice")}: {task.voice_name}
          </p>
        </div>
        <TaskStatusBadge status={task.status} />
      </div>

      {/* 进度条 + 百分比 */}
      <div className="flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-default-200">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className="w-10 shrink-0 text-right text-sm font-medium tabular-nums text-foreground">
          {percent}%
        </span>
      </div>

      {/* 元信息：阶段 / 幻灯片 / ETA / 创建时间 */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-default-500">
        <span>{t(STAGE_LABEL_KEY[task.stage])}</span>
        {showSlides ? (
          <span>
            {t("taskList.meta.slides")}: {task.slide_idx}/{task.total_slides}
          </span>
        ) : null}
        {eta ? <span>{t("taskList.meta.eta")}: {eta}</span> : null}
        <span className="ml-auto">
          {t("taskList.meta.createdAt")} {createdAt}
        </span>
      </div>

      {/* 操作区：阻止冒泡，避免触发卡片跳转 */}
      <div
        className="flex items-center justify-end gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        {task.result_ready ? (
          <Button
            variant="secondary"
            size="sm"
            className="gap-1.5"
            onPress={() =>
              window.open(getResultDownloadUrl(task.task_id), "_blank", "noopener,noreferrer")
            }
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {t("task.download")}
          </Button>
        ) : null}
        {task.status === "FAILED" ? (
          <Button
            variant="secondary"
            size="sm"
            className="gap-1.5"
            onPress={() => onRetry(task)}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t("taskList.actions.retry")}
          </Button>
        ) : null}
        <Button
          variant="tertiary"
          size="sm"
          className="gap-1.5"
          onPress={() => onRemove(task.task_id)}
          aria-label={t("taskList.actions.remove")}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">{t("taskList.actions.remove")}</span>
        </Button>
      </div>
    </div>
  );
}
