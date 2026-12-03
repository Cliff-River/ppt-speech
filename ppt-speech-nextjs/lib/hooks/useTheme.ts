"use client";

import { useCallback } from "react";
import { useTheme as useHeroUITheme } from "@heroui/react";

export type Theme = "light" | "dark" | "system";

export interface UseThemeResult {
  /** 用户意图（可能为 "system"） */
  theme: string;
  /** 实际应用到 DOM 的主题（SSR/首次渲染前为 undefined） */
  resolvedTheme: string | undefined;
  setTheme: (theme: Theme) => void;
  /** 在亮色 / 暗色之间切换；若当前为 system 则按解析值翻转 */
  toggle: () => void;
}

/**
 * 主题切换 Hook。
 *
 * 复用 HeroUI v3 自带的 `useTheme`（读写 localStorage `heroui-theme`、
 * 跟随系统、向 <html> 应用 `class` + `data-theme`），在此之上提供
 * `toggle` 便捷方法。不造轮子（见 requirements §0.2 / §19.2）。
 */
export function useTheme(defaultTheme: Theme = "system"): UseThemeResult {
  const { theme, resolvedTheme, setTheme } = useHeroUITheme(defaultTheme);

  const toggle = useCallback(() => {
    const current = resolvedTheme ?? theme;
    setTheme(current === "dark" ? "light" : "dark");
  }, [resolvedTheme, theme, setTheme]);

  return { theme, resolvedTheme, setTheme, toggle };
}
