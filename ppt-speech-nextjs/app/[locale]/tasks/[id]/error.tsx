"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@heroui/react";
import { Link } from "@/i18n/navigation";
import { RefreshCw } from "lucide-react";

/** 详情页分段错误兜底：服务端取快照失败等。 */
export default function TaskDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations();
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl border border-default-200 bg-content1 px-6 py-12 text-center">
      <p className="font-medium text-foreground">{t("taskDetail.error.title")}</p>
      <p className="text-sm text-default-500">{t("taskDetail.error.hint")}</p>
      <div className="mt-1 flex items-center gap-3">
        <Button variant="secondary" size="sm" className="gap-1.5" onPress={reset}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {t("taskDetail.error.retry")}
        </Button>
        <Link
          href="/tasks"
          className="text-sm text-default-500 transition-colors hover:text-foreground"
        >
          {t("taskDetail.back")}
        </Link>
      </div>
    </div>
  );
}
