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

/** 首页指标卡：渐变图标芯片 + 数值 + 说明；玻璃质感 + 悬浮上浮。 */
export default function StatCard({ icon: Icon, label, hint, value, href }: StatCardProps) {
  const content = (
    <>
      <div className="relative z-10 flex items-center gap-2.5">
        <span className="icon-chip">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="text-sm font-medium text-default-500">{label}</span>
      </div>
      <div className="relative z-10 mt-3 text-3xl font-bold tabular-nums text-foreground">
        {value}
      </div>
      <p className="relative z-10 mt-1 text-xs text-default-500">{hint}</p>
    </>
  );

  const className = "stat-card block";

  if (href) {
    return (
      <Link
        href={href}
        className={`${className} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
      >
        {content}
      </Link>
    );
  }

  return <div className={className}>{content}</div>;
}
