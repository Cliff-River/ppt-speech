import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

// 根路径重定向到任务列表（默认页）
export default async function HomePage() {
  const locale = await getLocale();
  redirect({ href: "/tasks", locale });
}
