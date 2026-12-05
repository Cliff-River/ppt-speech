"use client";

import { useTranslations } from "next-intl";
import { FilePlus2, LayoutDashboard, ListTodo } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import Logo from "@/components/NavigationBar/Logo";
import LanguageSelector from "@/components/NavigationBar/LanguageSelector";
import ThemeToggle from "@/components/NavigationBar/ThemeToggle";
import GitHubLink from "@/components/NavigationBar/GitHubLink";

interface NavItem {
  href: string;
  labelKey: "home" | "new" | "tasks";
  icon: typeof FilePlus2;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", labelKey: "home", icon: LayoutDashboard },
  { href: "/new", labelKey: "new", icon: FilePlus2 },
  { href: "/tasks", labelKey: "tasks", icon: ListTodo },
];

/**
 * 侧边栏（桌面端固定 / 移动端抽屉内容共用）。
 * 含品牌区、主导航、底部工具区（语言 / 主题 / GitHub）。
 */
export default function Sidebar() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      {/* 品牌区 */}
      <div className="flex h-16 items-center gap-2 border-b border-default-200 px-5">
        <Logo />
      </div>

      {/* 主导航 */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="主导航">
        {NAV_ITEMS.map(({ href, labelKey, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "sidebar-active"
                  : "text-default-700 hover:bg-default-100 hover:text-foreground",
              )}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{t(labelKey)}</span>
            </Link>
          );
        })}
      </nav>

      {/* 底部工具区 */}
      <div className="flex items-center justify-between gap-2 border-t border-default-200 p-3">
        <LanguageSelector />
        <ThemeToggle />
        <GitHubLink />
      </div>
    </div>
  );
}
