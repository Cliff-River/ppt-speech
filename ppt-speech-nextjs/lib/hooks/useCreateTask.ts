"use client";

import { useCallback, useState } from "react";
import { createTask } from "@/lib/api/task.api";
import type { CreateTaskResponse } from "@/lib/types/task";
import { addMyTaskId } from "@/lib/utils/taskHistory";

/**
 * 创建任务：提交表单 → 调后端 → 成功后把 task_id 写入本地历史。
 *
 * 成功返回响应体（含 task_id），调用方据此 `router.push("/tasks/[id]")`；
 * 失败返回 null 并填充 error 文案。
 */
export function useCreateTask() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(
    async (formData: FormData): Promise<CreateTaskResponse | null> => {
      setSubmitting(true);
      setError(null);
      const res = await createTask(formData);
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error.detail);
        return null;
      }
      addMyTaskId(res.data.task_id);
      return res.data;
    },
    [],
  );

  const reset = useCallback(() => setError(null), []);

  return { submitting, error, submit, reset };
}
