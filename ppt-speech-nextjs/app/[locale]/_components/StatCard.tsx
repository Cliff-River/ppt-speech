"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  hint: string;
  /** `null` 表示数据尚未就绪，渲染骨架占位 */
  value: ReactNode;
  /** 提供时整张卡片可点击 */
  href?: string;
}

/** 首页指标卡：图标 + 数值 + 说明；可用骨架占位。 */
export default function StatCard({ icon: Icon, label, hint, value, href }: StatCardProps) {
  const content = (
    <>
      <div className="flex items-center gap-2 text-default-500">
        <Icon className="h-4 w-4" aria-hidden="true" />
        <span className="text-sm">{label}</span>
      </div>
      <div className="mt-2 text-2xl font-semibold text-foreground">{value}</div>
      <p className="mt-1 text-xs text-default-500">{hint}</p>
    </>
  );

  const className =
    "block rounded-2xl border border-default-200 bg-content1 p-4 transition-colors";

  if (href) {
    return (
      <Link href={href} className={`${className} card-hover hover:bg-default-50`}>
        {content}
      </Link>
    );
  }

  return <div className={className}>{content}</div>;
}
