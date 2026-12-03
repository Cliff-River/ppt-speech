import { describe, expect, it, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import AdvancedOptions from "@/components/CreateTaskPage/AdvancedOptions";

function renderAdvanced(props: Partial<React.ComponentProps<typeof AdvancedOptions>> = {}) {
  return renderWithProviders(
    <AdvancedOptions
      speechRate="+0%"
      onSpeechRateChange={() => {}}
      autoAdvance
      onAutoAdvanceChange={() => {}}
      autoAdvanceDelay={2}
      onAutoAdvanceDelayChange={() => {}}
      rateInvalid={false}
      {...props}
    />,
  );
}

function expand() {
  fireEvent.click(screen.getByText("高级选项"));
}

describe("AdvancedOptions", () => {
  it("展开后渲染语速、自动翻页与翻页停留滑块", () => {
    renderAdvanced({ autoAdvance: true });
    expand();
    expect(screen.getByText("语速")).toBeInTheDocument();
    expect(screen.getByText("自动翻页")).toBeInTheDocument();
    expect(screen.getByText("翻页停留时间")).toBeInTheDocument();
    expect(screen.getByText("负值减慢，正值加快")).toBeInTheDocument();
  });

  it("autoAdvance 为 false 时不渲染翻页停留滑块", () => {
    renderAdvanced({ autoAdvance: false });
    expand();
    expect(screen.queryByText("翻页停留时间")).not.toBeInTheDocument();
  });

  it("rateInvalid 为 true 时渲染错误提示", () => {
    renderAdvanced({ rateInvalid: true, speechRate: "abc" });
    expand();
    expect(screen.getByText("语速格式应为 ±数字%，如 -10%")).toBeInTheDocument();
  });

  it("点击语速预设触发 onSpeechRateChange", () => {
    const onSpeechRateChange = vi.fn();
    renderAdvanced({ onSpeechRateChange });
    expand();
    fireEvent.click(screen.getByText("+10%"));
    expect(onSpeechRateChange).toHaveBeenCalledWith("+10%");
  });

  it("修改语速输入框触发 onSpeechRateChange", () => {
    const onSpeechRateChange = vi.fn();
    renderAdvanced({ onSpeechRateChange });
    expand();
    fireEvent.change(screen.getByLabelText("语速"), { target: { value: "-5%" } });
    expect(onSpeechRateChange).toHaveBeenCalledWith("-5%");
  });

  it("切换自动翻页开关触发 onAutoAdvanceChange", () => {
    const onAutoAdvanceChange = vi.fn();
    renderAdvanced({ autoAdvance: true, onAutoAdvanceChange });
    expand();
    fireEvent.click(screen.getByRole("switch"));
    expect(onAutoAdvanceChange).toHaveBeenCalledWith(false);
  });

  it("disabled 时输入框与预设禁用", () => {
    renderAdvanced({ disabled: true });
    expand();
    expect(screen.getByLabelText("语速")).toBeDisabled();
  });

  it("渲染全部 5 个语速预设", () => {
    renderAdvanced();
    expand();
    ["-20%", "-10%", "+0%", "+10%", "+20%"].forEach((p) => {
      expect(screen.getByText(p)).toBeInTheDocument();
    });
  });
});
