"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchHealth } from "@/lib/api/task.api";
import type { HealthResponse } from "@/lib/types/task";

/**
 * 后端健康检查（侧边栏底部状态点用）。
 *
 * 默认每 30s 轮询一次；传 0 关闭轮询。
 */
export function useHealth(pollIntervalMs = 30_000) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const res = await fetchHealth();
    setHealth(res.ok ? res.data : null);
    setLoading(false);
  }, []);

  useEffect(() => {
    // 放入微任务：避免在 effect 同步体中直接触发 setState（react-hooks/set-state-in-effect）。
    queueMicrotask(() => {
      void refresh();
    });
    if (pollIntervalMs <= 0) return undefined;
    const timer = setInterval(refresh, pollIntervalMs);
    return () => clearInterval(timer);
  }, [refresh, pollIntervalMs]);

  return {
    health,
    loading,
    refresh,
    online: health?.status === "ok",
  };
}
