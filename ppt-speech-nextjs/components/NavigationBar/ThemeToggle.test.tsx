import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import ThemeToggle from "@/components/NavigationBar/ThemeToggle";

const mocks = vi.hoisted(() => ({
  theme: {
    resolvedTheme: "light" as string | undefined,
    toggle: vi.fn(),
  },
}));

vi.mock("@/lib/hooks/useTheme", () => ({
  useTheme: () => mocks.theme,
}));

describe("ThemeToggle", () => {
  beforeEach(() => {
    mocks.theme.resolvedTheme = "light";
    mocks.theme.toggle.mockReset();
  });

  it("亮色主题下显示月亮图标与暗色切换提示", () => {
    renderWithProviders(<ThemeToggle />);
    const btn = screen.getByRole("button", { name: "切换到暗色主题" });
    expect(btn).toBeInTheDocument();
  });

  it("暗色主题下显示太阳图标与亮色切换提示", () => {
    mocks.theme.resolvedTheme = "dark";
    renderWithProviders(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "切换到亮色主题" })).toBeInTheDocument();
  });

  it("点击触发 toggle", () => {
    renderWithProviders(<ThemeToggle />);
    fireEvent.click(screen.getByRole("button", { name: "切换到暗色主题" }));
    expect(mocks.theme.toggle).toHaveBeenCalled();
  });

  it("resolvedTheme 为 undefined 时走亮色分支", () => {
    mocks.theme.resolvedTheme = undefined;
    renderWithProviders(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "切换到暗色主题" })).toBeInTheDocument();
  });
});
