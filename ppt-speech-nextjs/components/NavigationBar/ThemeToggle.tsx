"use client";

import { Moon, Sun } from "lucide-react";
import { useIsHydrated } from "@heroui/react";
import { useTheme } from "@/lib/hooks/useTheme";

/**
 * 亮/暗主题切换按钮。
 *
 * 用 HeroUI 的 `useIsHydrated`（基于 useSyncExternalStore）保证服务端与
 * 客户端首屏渲染一致，避免 `resolvedTheme` 导致 hydration 不匹配；水合后
 * 再显示与当前主题相反的图标。
 */
export default function ThemeToggle() {
  const { resolvedTheme, toggle } = useTheme();
  const isHydrated = useIsHydrated();
  const isDark = isHydrated && resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "切换到亮色主题" : "切换到暗色主题"}
      title={isDark ? "切换到亮色主题" : "切换到暗色主题"}
      className="inline-flex h-10 w-10 items-center justify-center rounded-full text-default-600 transition-colors hover:bg-default-100 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {isDark ? (
        <Sun className="h-5 w-5" aria-hidden="true" />
      ) : (
        <Moon className="h-5 w-5" aria-hidden="true" />
      )}
    </button>
  );
}
