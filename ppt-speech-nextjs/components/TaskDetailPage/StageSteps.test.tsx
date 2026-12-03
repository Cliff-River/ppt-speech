import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import StageSteps from "@/components/TaskDetailPage/StageSteps";

const STAGE_LABELS = [
  "验证中",
  "读取备注",
  "合成语音",
  "嵌入音频",
  "设置过渡",
  "保存中",
];

describe("StageSteps", () => {
  it("渲染全部 6 个流水线阶段（处理中）", () => {
    renderWithProviders(<StageSteps stage="SYNTHESIZING" status="PROCESSING" />);
    STAGE_LABELS.forEach((label) => {
      expect(screen.getByText(label)).toBeInTheDocument();
    });
  });

  it("已完成状态下走 done 分支", () => {
    renderWithProviders(<StageSteps stage="COMPLETED" status="COMPLETED" />);
    expect(screen.getByText("保存中")).toBeInTheDocument();
  });

  it("失败状态下当前阶段走 failed 分支", () => {
    renderWithProviders(<StageSteps stage="EMBEDDING" status="FAILED" />);
    expect(screen.getByText("嵌入音频")).toBeInTheDocument();
  });

  it("排队阶段后续步骤走 pending 分支", () => {
    renderWithProviders(<StageSteps stage="VALIDATING" status="PENDING" />);
    expect(screen.getByText("保存中")).toBeInTheDocument();
  });
});
