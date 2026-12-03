"use client";

import { useCallback, useState } from "react";
import { getResultDownloadUrl } from "@/lib/api/task.api";
import type { ApiError } from "@/lib/types/voice";

/**
 * 下载任务结果（已完成的 pptx）。
 *
 * 先 fetch 校验状态码（处理 409 未就绪 / 404 不存在 / 410 已过期），成功则
 * 以 blob + object URL 触发浏览器下载。
 */
export function useTaskResult(taskId: string) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const download = useCallback(async (): Promise<boolean> => {
    setDownloading(true);
    setError(null);
    try {
      const resp = await fetch(getResultDownloadUrl(taskId));
      if (!resp.ok) {
        let code = `http_${resp.status}`;
        let detail = resp.statusText || "下载失败";
        try {
          const body = (await resp.json()) as Partial<ApiError>;
          if (body?.code) code = body.code;
          if (body?.detail) detail = body.detail;
        } catch {
          // 非 JSON 错误体，保留默认文案
        }
        setError({ code, detail });
        return false;
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `voiceover_${taskId.slice(0, 8)}.pptx`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    } catch (err) {
      setError({
        code: "network_error",
        detail: err instanceof Error ? err.message : String(err),
      });
      return false;
    } finally {
      setDownloading(false);
    }
  }, [taskId]);

  return { download, downloading, error };
}
