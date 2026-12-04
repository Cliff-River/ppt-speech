"use client";

/**
 * 防 hydration 闪烁的内联主题脚本。
 *
 * 在 React 水合之前，根据 localStorage `heroui-theme`（与 HeroUI `useTheme`
 * 共用同一存储键）或系统偏好，尽早为 <html> 设置 `class` 与 `data-theme`，
 * 避免首屏先亮后暗的闪烁（FOUC）。
 *
 * 实现要点（React 19 + Next.js App Router）：
 * - 不能在 React 组件树里渲染原生 <script>，也不能用 next/script 的
 *   beforeInteractive——客户端导航（如切换语言）时根布局会在客户端重渲染，
 *   React 19 会报错 "Encountered a script tag while rendering React component"，
 *   且该脚本在客户端不会执行（React 设计行为，见 react#34008）。
 * - 改用 useServerInsertedHTML：把 <script> 注入 SSR 输出流，但放在 React
 *   组件树之外——客户端渲染时 React 看不到它，无警告；脚本仍在水合前执行。
 * - 组件自身 return null，React 树中不留下任何 script 元素。
 * - <html> 需配合 suppressHydrationWarning，因为脚本在水合前修改了其属性。
 */
import { useServerInsertedHTML } from "next/navigation";

const THEME_SCRIPT = `(function () {
  try {
    var stored = localStorage.getItem('heroui-theme');
    var theme;
    if (stored === 'light' || stored === 'dark') {
      theme = stored;
    } else {
      theme = window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    }
    var root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    root.setAttribute('data-theme', theme);
  } catch (e) {}
})();`;

export default function ThemeScript() {
  useServerInsertedHTML(() => (
    <script
      id="theme-init"
      dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
    />
  ));
  return null;
}
