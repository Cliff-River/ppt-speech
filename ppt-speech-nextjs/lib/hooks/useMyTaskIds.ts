"use client";

import { useCallback, useEffect, useState } from "react";
import {
  addMyTaskId,
  clearMyTaskIds,
  getMyTaskIds,
  MY_TASK_IDS_KEY,
  removeMyTaskId,
} from "@/lib/utils/taskHistory";

/**
 * 本地任务 id 列表（localStorage `ppt_speech_my_task_ids`）的响应式封装。
 *
 * 跨标签页通过 `storage` 事件同步。供任务列表页读取 ids、新建任务页写入。
 */
export function useMyTaskIds() {
  const [ids, setIds] = useState<string[]>(() => getMyTaskIds());

  const add = useCallback((taskId: string) => {
    setIds(addMyTaskId(taskId));
  }, []);

  const remove = useCallback((taskId: string) => {
    setIds(removeMyTaskId(taskId));
  }, []);

  const clear = useCallback(() => {
    clearMyTaskIds();
    setIds([]);
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === MY_TASK_IDS_KEY) {
        setIds(getMyTaskIds());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return { ids, add, remove, clear };
}
