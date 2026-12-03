import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import Logo from "@/components/NavigationBar/Logo";

describe("Logo", () => {
  it("渲染品牌标题与指向首页的链接", () => {
    renderWithProviders(<Logo />);
    expect(screen.getByText("PPT配音平台")).toBeInTheDocument();
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/");
  });
});
