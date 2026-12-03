import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { FileQuestion } from "lucide-react";

/** 详情页分段 404：任务不存在或已过期。 */
export default async function TaskDetailNotFound() {
  const t = await getTranslations("taskDetail.notFound");
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl border border-dashed border-default-300 bg-content1 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-default-100 text-default-500">
        <FileQuestion className="h-6 w-6" aria-hidden="true" />
      </div>
      <p className="font-medium text-foreground">{t("title")}</p>
      <p className="text-sm text-default-500">{t("hint")}</p>
      <Link
        href="/tasks"
        className="mt-1 text-sm text-primary transition-colors hover:underline"
      >
        {t("back")}
      </Link>
    </div>
  );
}
