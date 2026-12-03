import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import LanguageSelector from "@/components/NavigationBar/LanguageSelector";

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

describe("LanguageSelector", () => {
  it("渲染语言选择器并显示当前语言（简体中文）", () => {
    renderWithProviders(<LanguageSelector />);
    expect(screen.getByLabelText("Language selection")).toBeInTheDocument();
    expect(screen.getAllByText("简体中文").length).toBeGreaterThan(0);
  });

  it("英文 locale 下显示 English", () => {
    renderWithProviders(<LanguageSelector />, { locale: "en" });
    expect(screen.getAllByText("English").length).toBeGreaterThan(0);
  });
});
