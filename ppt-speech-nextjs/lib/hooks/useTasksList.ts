"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getTasksSnapshot } from "@/lib/api/task.api";
import { subscribeTasksProgress } from "@/lib/api/progress.sse";
import type { ProgressEvent, TaskSnapshot } from "@/lib/types/task";
import { isTerminalStatus } from "@/lib/types/task";

export interface UseTasksListResult {
  tasks: TaskSnapshot[];
  /** 本地记录但后端已不存在的 id（标记「已失效」可移除）。 */
  staleIds: string[];
  loading: boolean;
  error: string | null;
  /** 重新拉批量快照 + 重订阅 SSE（兜底一致性）。 */
  refresh: () => void;
}

/**
 * 任务列表数据源：首屏批量快照 `getTasksSnapshot(ids)` + 单条多任务 SSE
 * `subscribeTasksProgress` 增量更新，**不做轮询**（ADR-0003）。
 *
 * `ids` 变化（新建/移除）时自动重拉快照 + 重订阅；卸载时关闭连接。
 * 增量事件按 `task_id` 覆盖对应行的进度字段，保留创建参数（快照已有）。
 */
export function useTasksList(ids: string[]): UseTasksListResult {
  const [tasks, setTasks] = useState<TaskSnapshot[]>([]);
  const [staleIds, setStaleIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const closeRef = useRef<(() => void) | null>(null);

  const resubscribe = useCallback((snapshots: TaskSnapshot[]) => {
    closeRef.current?.();
    closeRef.current = null;
    const activeIds = snapshots
      .filter((t) => !isTerminalStatus(t.status))
      .map((t) => t.task_id);
    if (activeIds.length === 0) return;
    closeRef.current = subscribeTasksProgress(activeIds, {
      onEvent: (e: ProgressEvent) => {
        setTasks((prev) => {
          const idx = prev.findIndex((t) => t.task_id === e.task_id);
          if (idx === -1) return prev;
          const merged: TaskSnapshot = { ...prev[idx], ...e };
          const next = [...prev];
          next[idx] = merged;
          return next;
        });
      },
    });
  }, []);

  const load = useCallback(async () => {
    const currentIds = ids;
    setLoading(true);
    setError(null);

    if (currentIds.length === 0) {
      setTasks([]);
      setStaleIds([]);
      setLoading(false);
      closeRef.current?.();
      closeRef.current = null;
      return;
    }

    const res = await getTasksSnapshot(currentIds);
    if (!res.ok) {
      setError(res.error.detail);
      setLoading(false);
      closeRef.current?.();
      closeRef.current = null;
      return;
    }

    const fetched = res.data.tasks;
    setTasks(fetched);
    const fetchedIds = new Set(fetched.map((t) => t.task_id));
    setStaleIds(currentIds.filter((id) => !fetchedIds.has(id)));
    setLoading(false);
    resubscribe(fetched);
  }, [ids, resubscribe]);

  useEffect(() => {
    // 放入微任务：避免在 effect 同步体中直接触发 setState（react-hooks/set-state-in-effect）。
    // alive 守卫防止卸载后微任务仍发起请求造成泄漏。
    let alive = true;
    queueMicrotask(() => {
      if (alive) void load();
    });
    return () => {
      alive = false;
      closeRef.current?.();
      closeRef.current = null;
    };
  }, [ids, load]);

  return { tasks, staleIds, loading, error, refresh: load };
}
