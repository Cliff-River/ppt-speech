import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import TopBar from "@/components/layout/TopBar";

describe("TopBar", () => {
  it("渲染标题与副标题", () => {
    renderWithProviders(<TopBar title="任务列表" subtitle="查看所有任务" />);
    expect(screen.getByText("任务列表")).toBeInTheDocument();
    expect(screen.getByText("查看所有任务")).toBeInTheDocument();
  });

  it("仅标题时不渲染副标题块", () => {
    renderWithProviders(<TopBar title="仅标题" />);
    expect(screen.getByText("仅标题")).toBeInTheDocument();
  });

  it("无标题无副标题时不渲染标题容器", () => {
    const { container } = renderWithProviders(
      <TopBar menu={<button>menu</button>} actions={<button>action</button>} />,
    );
    expect(screen.getByText("menu")).toBeInTheDocument();
    expect(screen.getByText("action")).toBeInTheDocument();
    expect(container.querySelector("h1")).toBeNull();
  });

  it("渲染右侧操作区", () => {
    renderWithProviders(<TopBar title="T" actions={<span>右侧操作</span>} />);
    expect(screen.getByText("右侧操作")).toBeInTheDocument();
  });
});
