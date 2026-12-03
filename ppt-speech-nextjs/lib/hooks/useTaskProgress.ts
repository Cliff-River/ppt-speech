"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { subscribeProgress } from "@/lib/api/progress.sse";
import { getTask } from "@/lib/api/task.api";
import type { ProgressEvent } from "@/lib/types/task";

const MAX_LOGS = 500;

export interface UseTaskProgressResult {
  event: ProgressEvent | null;
  status: ProgressEvent["status"] | null;
  logs: string[];
  connected: boolean;
  reconnect: () => void;
}

/**
 * 单任务 SSE 订阅（详情页用）。
 *
 * - 可选 `initialEvent`：页面首屏 `getTask` 快照回填，避免 SSE 首事件到达前空白。
 * - `connected` 反映连接状态；断线时页面可提示 + 调 `reconnect`（先取快照回填再重连）。
 * - 终态后调用方应停止使用（事件不再来），本 hook 不主动关闭以便重连。
 */
export function useTaskProgress(
  taskId: string,
  initialEvent?: ProgressEvent | null,
): UseTaskProgressResult {
  const [event, setEvent] = useState<ProgressEvent | null>(initialEvent ?? null);
  const [logs, setLogs] = useState<string[]>([]);
  const [connected, setConnected] = useState(false);
  const closeRef = useRef<(() => void) | null>(null);

  const appendLog = useCallback((message: string) => {
    if (!message) return;
    setLogs((prev) => {
      // 相邻去重：后端可能在终态前重复推送同一条 message（如“处理完成”）。
      if (prev.length > 0 && prev[prev.length - 1] === message) return prev;
      const next = [...prev, message];
      return next.length > MAX_LOGS ? next.slice(next.length - MAX_LOGS) : next;
    });
  }, []);

  const connect = useCallback(() => {
    closeRef.current?.();
    setConnected(false);
    const close = subscribeProgress(taskId, {
      onOpen: () => setConnected(true),
      onEvent: (e) => {
        setEvent(e);
        appendLog(e.message);
      },
      onError: () => setConnected(false),
    });
    closeRef.current = close;
    return close;
  }, [taskId, appendLog]);

  useEffect(() => {
    // 放入微任务：避免在 effect 同步体中直接触发 setState（react-hooks/set-state-in-effect）。
    // alive 守卫防止卸载后微任务仍打开连接造成泄漏。
    let alive = true;
    queueMicrotask(() => {
      if (alive) connect();
    });
    return () => {
      alive = false;
      closeRef.current?.();
      closeRef.current = null;
    };
  }, [connect]);

  const reconnect = useCallback(() => {
    // 先取快照回填（断线期间可能错过事件），再重连 SSE。
    getTask(taskId)
      .then((res) => {
        if (res.ok) {
          setEvent(res.data);
          appendLog(res.data.message);
        }
      })
      .finally(() => {
        connect();
      });
  }, [taskId, connect, appendLog]);

  return {
    event,
    status: event?.status ?? null,
    logs,
    connected,
    reconnect,
  };
}
