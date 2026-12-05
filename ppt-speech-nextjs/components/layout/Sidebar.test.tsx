import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import Sidebar from "@/components/layout/Sidebar";

const mocks = vi.hoisted(() => ({ pathname: "/tasks" }));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => mocks.pathname,
  getPathname: () => mocks.pathname,
  redirect: vi.fn(),
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [k: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/hooks/useTheme", () => ({
  useTheme: () => ({ resolvedTheme: "light", toggle: vi.fn() }),
}));

describe("Sidebar", () => {
  beforeEach(() => {
    mocks.pathname = "/tasks";
  });

  it("渲染主导航三项（首页 / 新建任务 / 任务列表）", () => {
    renderWithProviders(<Sidebar />);
    expect(screen.getByRole("link", { name: "首页" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "新建任务" })).toHaveAttribute("href", "/new");
    expect(screen.getByRole("link", { name: "任务列表" })).toHaveAttribute("href", "/tasks");
    expect(screen.queryByRole("link", { name: "关于" })).not.toBeInTheDocument();
  });

  it("当前路由为 / 时首页高亮", () => {
    mocks.pathname = "/";
    renderWithProviders(<Sidebar />);
    expect(screen.getByRole("link", { name: "首页" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "新建任务" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "任务列表" })).not.toHaveAttribute("aria-current");
  });

  it("当前路由为 /tasks 时任务列表项高亮", () => {
    mocks.pathname = "/tasks";
    renderWithProviders(<Sidebar />);
    expect(screen.getByRole("link", { name: "任务列表" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "新建任务" })).not.toHaveAttribute("aria-current");
  });

  it("当前路由为 /new 时新建任务项高亮", () => {
    mocks.pathname = "/new";
    renderWithProviders(<Sidebar />);
    expect(screen.getByRole("link", { name: "新建任务" })).toHaveAttribute("aria-current", "page");
  });

  it("详情路由 /tasks/x 时任务列表项高亮（startsWith）", () => {
    mocks.pathname = "/tasks/abc";
    renderWithProviders(<Sidebar />);
    expect(screen.getByRole("link", { name: "任务列表" })).toHaveAttribute("aria-current", "page");
  });

  it("渲染底部工具区（语言/主题/GitHub）", () => {
    renderWithProviders(<Sidebar />);
    expect(screen.getByLabelText("Language selection")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "切换到暗色主题" })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View source code on GitHub" }),
    ).toBeInTheDocument();
  });
});
