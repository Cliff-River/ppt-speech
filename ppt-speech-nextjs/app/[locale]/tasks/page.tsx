"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Button, Spinner, useIsHydrated } from "@heroui/react";
import { FilePlus2, FileQuestion, RefreshCw } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { useMyTaskIds } from "@/lib/hooks/useMyTaskIds";
import { useTasksList } from "@/lib/hooks/useTasksList";
import { useCreateFormDraft } from "@/lib/hooks/useCreateFormDraft";
import type { CreateFormDraft } from "@/lib/hooks/useCreateFormDraft";
import type { TaskSnapshot } from "@/lib/types/task";
import TaskCard from "./_components/TaskCard";

/** 任务列表页：本地任务 ID 集合 + 批量快照 + 多任务 SSE 实时更新。 */
export default function TasksPage() {
  const t = useTranslations();
  const router = useRouter();
  const isHydrated = useIsHydrated();
  const { ids, remove } = useMyTaskIds();
  const { tasks, staleIds, loading, error, refresh } = useTasksList(ids);
  const { save: saveDraft } = useCreateFormDraft();

  const sorted = useMemo(
    () => [...tasks].sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0)),
    [tasks],
  );

  // localStorage 仅客户端可用：水合前渲染稳定的 loading 壳，避免 SSR/客户端首屏不一致。
  if (!isHydrated) return <LoadingState />;

  const handleRetry = (task: TaskSnapshot) => {
    const draft: CreateFormDraft = {
      voice_name: task.voice_name,
      speech_rate: task.speech_rate,
      auto_advance: task.auto_advance,
      auto_advance_delay: task.auto_advance_delay,
    };
    saveDraft(draft);
    router.push("/new");
  };

  const isEmpty = ids.length === 0;
  const showLoading = loading && tasks.length === 0 && !isEmpty;

  return (
    <div className="space-y-5">
      {!isEmpty ? (
        <div className="flex items-center justify-between">
          <p className="text-sm text-default-500">
            {t("taskList.count", { count: sorted.length })}
          </p>
          <Button
            variant="tertiary"
            size="sm"
            className="gap-1.5"
            onPress={refresh}
            isDisabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            {t("common.refresh")}
          </Button>
        </div>
      ) : null}

      {isEmpty ? (
        <EmptyState onNew={() => router.push("/new")} />
      ) : showLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {sorted.map((task) => (
            <TaskCard
              key={task.task_id}
              task={task}
              onRetry={handleRetry}
              onRemove={remove}
            />
          ))}
          {staleIds.map((id) => (
            <StaleCard key={id} taskId={id} onRemove={remove} />
          ))}
        </div>
      )}
    </div>
  );
}

function EmptyState({ onNew }: { onNew: () => void }) {
  const t = useTranslations();
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-default-300 bg-content1 px-6 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-default-100 text-default-500">
        <FilePlus2 className="h-7 w-7" aria-hidden="true" />
      </div>
      <div>
        <p className="font-medium text-foreground">{t("taskList.empty.title")}</p>
        <p className="mt-1 text-sm text-default-500">{t("taskList.empty.hint")}</p>
      </div>
      <Button variant="primary" onPress={onNew} className="gap-1.5">
        <FilePlus2 className="h-4 w-4" aria-hidden="true" />
        {t("taskList.empty.cta")}
      </Button>
    </div>
  );
}

function LoadingState() {
  const t = useTranslations();
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-default-500">
      <Spinner />
      <p className="text-sm">{t("taskList.loading")}</p>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const t = useTranslations();
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <p className="font-medium text-danger">{t("taskList.error.title")}</p>
      {message ? <p className="max-w-md text-sm text-default-500">{message}</p> : null}
      <Button variant="secondary" size="sm" className="gap-1.5" onPress={onRetry}>
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        {t("common.retry")}
      </Button>
    </div>
  );
}

function StaleCard({ taskId, onRemove }: { taskId: string; onRemove: (id: string) => void }) {
  const t = useTranslations();
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-warning-200 bg-warning-50 p-4">
      <div className="flex items-start gap-3">
        <FileQuestion className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-medium text-warning-foreground">{t("taskList.stale.title")}</p>
          <p className="mt-0.5 truncate text-xs text-default-500" title={taskId}>
            {t("taskList.stale.hint")}
          </p>
        </div>
      </div>
      <div className="flex justify-end">
        <Button
          variant="tertiary"
          size="sm"
          className="gap-1.5"
          onPress={() => onRemove(taskId)}
        >
          {t("taskList.stale.remove")}
        </Button>
      </div>
    </div>
  );
}
