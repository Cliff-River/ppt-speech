import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import NavigationBar from "@/components/NavigationBar/index";

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/tasks",
  getPathname: () => "/tasks",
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

describe("NavigationBar", () => {
  it("渲染品牌区与移动端菜单触发器", () => {
    renderWithProviders(<NavigationBar />);
    expect(screen.getByText("PPT配音平台")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open navigation menu" })).toBeInTheDocument();
  });

  it("渲染主题切换与语言选择器", () => {
    renderWithProviders(<NavigationBar />);
    expect(screen.getByRole("button", { name: "切换到暗色主题" })).toBeInTheDocument();
    expect(screen.getByLabelText("Language selection")).toBeInTheDocument();
  });

  it("渲染 GitHub 链接", () => {
    renderWithProviders(<NavigationBar />);
    expect(
      screen.getByRole("link", { name: "View source code on GitHub" }),
    ).toHaveAttribute("href", "https://github.com");
  });
});
