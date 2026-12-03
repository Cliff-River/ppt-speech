import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import LogStream from "@/components/TaskDetailPage/LogStream";

describe("LogStream", () => {
  it("无日志时显示空态文案", () => {
    renderWithProviders(<LogStream logs={[]} />);
    expect(screen.getByText("处理日志")).toBeInTheDocument();
    expect(screen.getByText("暂无日志")).toBeInTheDocument();
  });

  it("渲染每条日志并保持顺序", () => {
    renderWithProviders(<LogStream logs={["第一步", "第二步"]} />);
    expect(screen.getByText("第一步")).toBeInTheDocument();
    expect(screen.getByText("第二步")).toBeInTheDocument();
    expect(screen.queryByText("暂无日志")).not.toBeInTheDocument();
  });
});
