import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import AboutPage from "./page";

vi.mock("@/i18n/navigation", () => ({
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

describe("AboutPage", () => {
  it("渲染 Hero 标题与两个 CTA", () => {
    renderWithProviders(<AboutPage />);
    expect(
      screen.getByRole("heading", { level: 2, name: "开源免费的 PPT 配音平台" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /查看源码/ })).toHaveAttribute(
      "href",
      "https://github.com",
    );
    expect(screen.getByRole("link", { name: /立即开始/ })).toHaveAttribute("href", "/new");
  });

  it("GitHub 链接在新窗口打开且带 noopener noreferrer", () => {
    renderWithProviders(<AboutPage />);
    const link = screen.getByRole("link", { name: /查看源码/ });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("渲染 6 个分节标题", () => {
    renderWithProviders(<AboutPage />);
    for (const title of [
      "它解决什么问题",
      "核心功能",
      "使用流程",
      "技术栈与架构",
      "隐私与数据",
      "开源与致谢",
    ]) {
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    }
  });

  it("渲染 8 条核心功能与 4 步使用流程", () => {
    renderWithProviders(<AboutPage />);
    expect(screen.getByText("322 种 Edge TTS 音色")).toBeInTheDocument();
    expect(screen.getByText("结果一键下载，音频已嵌入幻灯片")).toBeInTheDocument();
    expect(screen.getByText("上传 PPTX")).toBeInTheDocument();
    expect(screen.getByText("下载结果")).toBeInTheDocument();
  });

  it("正文不渲染 h1（h1 由顶栏提供）", () => {
    const { container } = renderWithProviders(<AboutPage />);
    expect(container.querySelectorAll("h1")).toHaveLength(0);
  });
});
