import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import GitHubLink from "@/components/NavigationBar/GitHubLink";

describe("GitHubLink", () => {
  it("渲染指向 GitHub 的链接", () => {
    renderWithProviders(<GitHubLink />);
    const link = screen.getByRole("link", { name: "View source code on GitHub" });
    expect(link).toHaveAttribute("href", "https://github.com");
    expect(link).toHaveAttribute("target", "_blank");
  });
});
