"use client";

import { useTranslations } from "next-intl";
import { Button, useIsHydrated } from "@heroui/react";
import { ArrowLeft, Download, RefreshCw } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { useTaskProgress } from "@/lib/hooks/useTaskProgress";
import { useTaskResult } from "@/lib/hooks/useTaskResult";
import { useCreateFormDraft } from "@/lib/hooks/useCreateFormDraft";
import type { CreateFormDraft } from "@/lib/hooks/useCreateFormDraft";
import { isTerminalStatus } from "@/lib/types/task";
import type { TaskSnapshot } from "@/lib/types/task";
import { STAGE_LABEL_KEY, formatDateTime, formatEta } from "@/lib/utils/taskMeta";
import TaskStatusBadge from "@/components/TasksListPage/TaskStatusBadge";
import StageSteps from "./StageSteps";
import LogStream from "./LogStream";

interface TaskDetailPageProps {
  taskId: string;
  initialEvent: TaskSnapshot;
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/** 下载错误码 → 本地化文案。 */
function downloadErrorText(code: string, detail: string, t: (k: string) => string): string {
  if (code === "http_409") return t("task.notReady");
  if (code === "http_410") return t("task.expired");
  if (code === "http_404") return t("task.notReady");
  return detail || t("error.generic");
}

/** 任务详情页：服务端快照首屏回填 + 单任务 SSE 实时进度 + 日志流 + 终态操作。 */
export default function TaskDetailPage({ taskId, initialEvent }: TaskDetailPageProps) {
  const t = useTranslations();
  const router = useRouter();
  const isHydrated = useIsHydrated();

  const { event, logs, connected, reconnect } = useTaskProgress(taskId, initialEvent);
  const { download, downloading, error: dlError } = useTaskResult(taskId);
  const { save: saveDraft } = useCreateFormDraft();

  const ev = event ?? initialEvent;
  const percent = clampPercent(ev.percent);
  const terminal = isTerminalStatus(ev.status);
  const eta = isHydrated ? formatEta(ev.eta_seconds) : "";
  const createdAt = isHydrated ? formatDateTime(ev.timestamp) : "";

  const handleRetry = () => {
    const draft: CreateFormDraft = {
      voice_name: initialEvent.voice_name,
      speech_rate: initialEvent.speech_rate,
      auto_advance: initialEvent.auto_advance,
      auto_advance_delay: initialEvent.auto_advance_delay,
    };
    saveDraft(draft);
    router.push("/new");
  };

  const showReconnect = !connected && !terminal;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <Link
        href="/tasks"
        className="inline-flex w-fit items-center gap-1.5 text-sm text-default-500 transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t("taskDetail.back")}
      </Link>

      {/* 标题 + 状态 */}
      <div className="flex flex-col gap-2 rounded-2xl border border-default-200 bg-content1 p-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground" title={initialEvent.original_filename}>
            {initialEvent.original_filename}
          </p>
          <p className="mt-1 text-xs text-default-500">
            {t("taskList.meta.voice")}: {initialEvent.voice_name}
            {createdAt ? ` · ${t("taskList.meta.createdAt")} ${createdAt}` : ""}
          </p>
        </div>
        <TaskStatusBadge status={ev.status} />
      </div>

      {/* 进度概览 */}
      <div className="rounded-2xl border border-default-200 bg-content1 p-4">
        <div className="flex items-baseline justify-between">
          <p className="text-sm text-default-500">{t("progress.percent")}</p>
          <span className="text-2xl font-semibold tabular-nums text-foreground">{percent}%</span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-default-200">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-default-500">
          <span>{t(STAGE_LABEL_KEY[ev.stage])}</span>
          {ev.total_slides > 0 ? (
            <span>{t("taskList.meta.slides")}: {ev.slide_idx}/{ev.total_slides}</span>
          ) : null}
          {eta ? <span>{t("taskList.meta.eta")}: {eta}</span> : null}
        </div>
        {showReconnect ? (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-warning-50 px-3 py-2 text-sm">
            <span className="text-warning-foreground">{t("taskDetail.disconnected.hint")}</span>
            <Button variant="tertiary" size="sm" className="gap-1.5" onPress={reconnect}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {t("task.reconnect")}
            </Button>
          </div>
        ) : null}
      </div>

      {/* 阶段步骤 */}
      <div className="rounded-2xl border border-default-200 bg-content1 p-4">
        <StageSteps stage={ev.stage} status={ev.status} />
      </div>

      {/* 日志流 */}
      <div className="rounded-2xl border border-default-200 bg-content1 p-4">
        <LogStream logs={logs} />
      </div>

      {/* 终态 / 操作卡片 */}
      {ev.result_ready ? (
        <ActionCard title={t("taskDetail.result.title")}>
          <p className="text-sm text-default-500">{t("taskDetail.result.hint")}</p>
          {dlError ? (
            <p className="mt-2 text-sm text-danger">
              {downloadErrorText(dlError.code, dlError.detail || "", t)}
            </p>
          ) : null}
          <Button
            variant="primary"
            className="mt-3 w-fit gap-1.5"
            isPending={downloading}
            onPress={download}
          >
            {({ isPending }) => (
              <span className="inline-flex items-center gap-1.5">
                <Download className="h-4 w-4" aria-hidden="true" />
                {isPending ? t("task.downloading") : t("task.download")}
              </span>
            )}
          </Button>
        </ActionCard>
      ) : ev.status === "FAILED" ? (
        <ActionCard title={t("taskDetail.failed.title")} tone="danger">
          {ev.error ? <p className="text-sm text-danger">{ev.error}</p> : null}
          <p className="mt-1 text-sm text-default-500">{t("taskDetail.failed.hint")}</p>
          <Button
            variant="secondary"
            className="mt-3 w-fit gap-1.5"
            onPress={handleRetry}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t("common.retry")}
          </Button>
        </ActionCard>
      ) : ev.status === "PENDING" ? (
        <ActionCard title={t("task.status.pending")}>
          <p className="text-sm text-default-500">{t("taskDetail.pending.hint")}</p>
        </ActionCard>
      ) : null}
    </div>
  );
}

interface ActionCardProps {
  title: string;
  tone?: "default" | "danger";
  children: React.ReactNode;
}

function ActionCard({ title, tone = "default", children }: ActionCardProps) {
  const border = tone === "danger" ? "border-danger-200 bg-danger-50" : "border-default-200 bg-content1";
  const titleColor = tone === "danger" ? "text-danger" : "text-foreground";
  return (
    <div className={`rounded-2xl border p-4 ${border}`}>
      <p className={`font-medium ${titleColor}`}>{title}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}
