import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import ThemeScript from "@/components/providers/ThemeScript";

describe("ThemeScript", () => {
  it("渲染内联主题脚本，包含 heroui-theme 存储键", () => {
    const { container } = render(<ThemeScript />);
    const script = container.querySelector("script");
    expect(script).not.toBeNull();
    expect(script?.innerHTML).toContain("heroui-theme");
    expect(script?.innerHTML).toContain("data-theme");
    expect(script?.innerHTML).toContain("prefers-color-scheme");
  });
});
