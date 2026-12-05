"use client";

import { useTranslations } from "next-intl";
import { Chip } from "@heroui/react";
import type { TaskStatus } from "@/lib/types/task";
import { STATUS_LABEL_KEY, statusColor } from "@/lib/utils/taskMeta";

interface TaskStatusBadgeProps {
  status: TaskStatus;
}

/** 任务状态徽章：颜色 + 本地化文案。 */
export default function TaskStatusBadge({ status }: TaskStatusBadgeProps) {
  const t = useTranslations();
  return (
    <Chip variant="soft" color={statusColor(status)} size="sm">
      {t(STATUS_LABEL_KEY[status])}
    </Chip>
  );
}
