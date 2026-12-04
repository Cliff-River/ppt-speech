import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";

// 捕获 useServerInsertedHTML 注册的注入回调，在测试中手动执行以检查其返回的脚本元素
let captured: (() => ReactNode) | null = null;
vi.mock("next/navigation", () => ({
  useServerInsertedHTML: (cb: () => ReactNode) => {
    captured = cb;
  },
}));

import ThemeScript from "@/components/providers/ThemeScript";

describe("ThemeScript", () => {
  it("通过 useServerInsertedHTML 注入含 heroui-theme 的内联脚本", () => {
    captured = null;
    render(<ThemeScript />);
    expect(captured).not.toBeNull();

    const node = captured!() as {
      type: string;
      props: { dangerouslySetInnerHTML?: { __html: string } };
    };
    expect(node.type).toBe("script");
    const html = node.props.dangerouslySetInnerHTML?.__html ?? "";
    expect(html).toContain("heroui-theme");
    expect(html).toContain("data-theme");
    expect(html).toContain("prefers-color-scheme");
  });

  it("组件自身不渲染 script 到 React 树（避免 React 19 script-in-component 警告）", () => {
    const { container } = render(<ThemeScript />);
    expect(container.querySelector("script")).toBeNull();
  });
});
