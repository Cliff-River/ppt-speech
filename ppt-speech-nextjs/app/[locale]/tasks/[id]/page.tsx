import { notFound } from "next/navigation";
import { getTask } from "@/lib/api/task.api";
import TaskDetailView from "./_components/TaskDetailView";

/**
 * 任务详情路由（服务端）：首屏拉取快照回填客户端视图。
 * - 404（任务不存在）→ Next 原生 notFound() → 分段 not-found.tsx。
 * - 其他错误 → 抛出 → 分段 error.tsx 兜底。
 */
export default async function TaskDetailRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const res = await getTask(id);
  if (!res.ok) {
    if (res.error.code === "not_found" || res.error.code === "http_404") {
      notFound();
    }
    throw new Error(res.error.detail || "Failed to load task");
  }
  return <TaskDetailView taskId={id} initialEvent={res.data} />;
}
