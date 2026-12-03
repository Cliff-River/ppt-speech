import type { ReactNode } from "react";

interface TopBarProps {
  title?: string;
  subtitle?: string;
  /** 移动端菜单触发器（通常为 <DrawerTrigger>），桌面端隐藏 */
  menu?: ReactNode;
  /** 右侧操作区 */
  actions?: ReactNode;
}

/** 顶部工具条：玻璃拟态，含移动端菜单入口 + 页面标题 + 右侧操作。 */
export default function TopBar({ title, subtitle, menu, actions }: TopBarProps) {
  return (
    <header className="glass fixed inset-x-0 top-0 z-50 h-16 border-b border-default-200/60 lg:left-[260px]">
      <div className="mx-auto flex h-full max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        {menu}
        {(title || subtitle) && (
          <div className="min-w-0">
            {title && (
              <h1 className="truncate text-base font-semibold sm:text-lg">{title}</h1>
            )}
            {subtitle && (
              <p className="hidden truncate text-xs text-muted-foreground sm:block">
                {subtitle}
              </p>
            )}
          </div>
        )}
        {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
