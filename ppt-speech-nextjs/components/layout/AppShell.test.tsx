import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import AppShell from "@/components/layout/AppShell";

const mocks = vi.hoisted(() => ({ pathname: "/new" }));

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

describe("AppShell", () => {
  beforeEach(() => {
    mocks.pathname = "/new";
  });

  it("渲染子内容与顶栏标题（/new）", () => {
    renderWithProviders(
      <AppShell>
        <div>页面主体内容</div>
      </AppShell>,
    );
    expect(screen.getByText("页面主体内容")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "新建任务" })).toBeInTheDocument();
    expect(screen.getByText("上传 PPTX 并配置配音参数")).toBeInTheDocument();
  });

  it("/tasks 路由渲染任务列表标题与副标题", () => {
    mocks.pathname = "/tasks";
    renderWithProviders(<AppShell>children</AppShell>);
    expect(screen.getByRole("heading", { name: "任务列表" })).toBeInTheDocument();
    expect(screen.getByText("查看所有配音任务的实时状态")).toBeInTheDocument();
  });

  it("/tasks/:id 详情路由渲染任务详情标题（无副标题）", () => {
    mocks.pathname = "/tasks/abc";
    renderWithProviders(<AppShell>children</AppShell>);
    expect(screen.getByRole("heading", { name: "任务详情" })).toBeInTheDocument();
    expect(screen.queryByText("查看所有配音任务的实时状态")).not.toBeInTheDocument();
  });

  it("其它路由回退到 new 标题", () => {
    mocks.pathname = "/unknown";
    renderWithProviders(<AppShell>children</AppShell>);
    expect(screen.getByRole("heading", { name: "新建任务" })).toBeInTheDocument();
  });

  it("/ 渲染首页标题且不渲染副标题", () => {
    mocks.pathname = "/";
    renderWithProviders(<AppShell>children</AppShell>);
    expect(screen.getByRole("heading", { name: "首页" })).toBeInTheDocument();
    expect(screen.queryByText("上传 PPTX 并配置配音参数")).not.toBeInTheDocument();
  });

  it("/about 渲染关于标题，顶栏「关于」为当前项", () => {
    mocks.pathname = "/about";
    renderWithProviders(<AppShell>children</AppShell>);
    expect(screen.getByRole("heading", { name: "关于本项目" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "关于" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("非关于页时顶栏「关于」不带 aria-current", () => {
    renderWithProviders(<AppShell>children</AppShell>);
    expect(screen.getByRole("link", { name: "关于" })).not.toHaveAttribute("aria-current");
  });

  it("渲染移动端菜单触发器", () => {
    renderWithProviders(<AppShell>children</AppShell>);
    expect(screen.getByRole("button", { name: "打开导航菜单" })).toBeInTheDocument();
  });
});
