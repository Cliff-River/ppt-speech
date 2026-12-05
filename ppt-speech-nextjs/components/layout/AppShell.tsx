"use client";

import { type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  Drawer,
  DrawerTrigger,
  DrawerBackdrop,
  DrawerContent,
  DrawerDialog,
  DrawerBody,
  ToastProvider,
} from "@heroui/react";
import { Menu, Info } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";

type TitleKey = "home" | "new" | "tasks" | "taskDetail" | "about";

function deriveTitleKey(pathname: string): TitleKey {
  if (pathname === "/") return "home";
  if (pathname === "/about") return "about";
  if (pathname.startsWith("/tasks/")) return "taskDetail";
  if (pathname === "/tasks") return "tasks";
  return "new";
}

/**
 * 应用外壳：桌面端固定侧边栏 + 顶部工具条 + 主内容区；
 * 移动端侧边栏收纳为左侧抽屉。抽屉用非受控模式（与 NavigationBar 一致），
 * 并以 pathname 作为 key：路由变化时重挂载，从而自动关闭已打开的抽屉。
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const tNav = useTranslations("nav");
  const tPages = useTranslations("pages");

  const titleKey = deriveTitleKey(pathname);
  const title =
    titleKey === "taskDetail" ? tNav("taskDetail") : tPages(`${titleKey}.title`);
  const subtitle =
    titleKey === "new" || titleKey === "tasks"
      ? tPages(`${titleKey}.subtitle`)
      : undefined;

  return (
    <div className="min-h-screen bg-background">
      {/* 桌面端侧边栏（lg 及以上可见） */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col border-r border-default-200 lg:flex">
        <Sidebar />
      </aside>

      {/* 顶栏（桌面端左侧让出 260px）+ 移动端抽屉 */}
      <TopBar
        title={title}
        subtitle={subtitle}
        actions={
          <Link
            href="/about"
            aria-current={pathname === "/about" ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
              pathname === "/about"
                ? "bg-primary/10 text-primary"
                : "text-default-600 hover:bg-default-100 hover:text-foreground",
            )}
          >
            <Info className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{tNav("about")}</span>
          </Link>
        }
        menu={
          <Drawer key={pathname}>
            <DrawerTrigger
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-default-600 transition-colors hover:bg-default-100 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden"
              aria-label="打开导航菜单"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </DrawerTrigger>
            <DrawerBackdrop>
              <DrawerContent
                placement="left"
                className="m-0 h-[100dvh] w-[260px] max-w-[85vw] rounded-none"
              >
                <DrawerDialog>
                  <DrawerBody className="h-full p-0">
                    <Sidebar />
                  </DrawerBody>
                </DrawerDialog>
              </DrawerContent>
            </DrawerBackdrop>
          </Drawer>
        }
      />

      {/* 顶栏占位，避免内容被固定顶栏遮挡 */}
      <div className="h-16 lg:pl-[260px]" aria-hidden="true" />

      {/* 主内容区 */}
      <main className="lg:pl-[260px]">
        <div className="mx-auto max-w-7xl animate-fade-in px-4 pb-16 pt-6 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>

      {/* 全局 Toast 区域：toast() / toast.error() 等命令式调用在此渲染 */}
      <ToastProvider />
    </div>
  );
}
