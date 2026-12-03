/**
 * 防 hydration 闪烁的内联主题脚本。
 *
 * 在 React 水合之前，根据 localStorage `heroui-theme`（与 HeroUI `useTheme`
 * 共用同一存储键）或系统偏好，尽早为 <html> 设置 `class` 与 `data-theme`，
 * 避免首屏先亮后暗的闪烁（FOUC）。
 *
 * 该组件为服务端组件，仅输出一段内联 <script>。<html> 需配合
 * `suppressHydrationWarning`，因为脚本在水合前修改了其属性。
 */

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
  return <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
}
