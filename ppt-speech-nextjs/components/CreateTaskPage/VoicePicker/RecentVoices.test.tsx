import { describe, expect, it, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import RecentVoices from "@/components/CreateTaskPage/VoicePicker/RecentVoices";
import type { RecentVoiceItem } from "@/components/CreateTaskPage/VoicePicker/RecentVoices";

const items: RecentVoiceItem[] = [
  { shortName: "zh-CN-XiaoxiaoNeural", label: "晓晓" },
  { shortName: "en-US-JennyNeural", label: "Jenny" },
];

describe("RecentVoices", () => {
  it("items 为空时不渲染", () => {
    const { container } = renderWithProviders(
      <RecentVoices items={[]} selected={null} onSelect={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("渲染最近使用标题与芯片", () => {
    renderWithProviders(<RecentVoices items={items} selected={null} onSelect={() => {}} />);
    expect(screen.getByText("最近使用")).toBeInTheDocument();
    expect(screen.getByText("晓晓")).toBeInTheDocument();
    expect(screen.getByText("Jenny")).toBeInTheDocument();
  });

  it("点击芯片调用 onSelect", () => {
    const onSelect = vi.fn();
    renderWithProviders(<RecentVoices items={items} selected={null} onSelect={onSelect} />);
    fireEvent.click(screen.getByText("晓晓"));
    expect(onSelect).toHaveBeenCalledWith("zh-CN-XiaoxiaoNeural");
  });

  it("键盘 Enter / 空格触发 onSelect", () => {
    const onSelect = vi.fn();
    renderWithProviders(<RecentVoices items={items} selected={null} onSelect={onSelect} />);
    const chip = screen.getByText("Jenny").closest("[role='button']") as HTMLElement;
    fireEvent.keyDown(chip, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith("en-US-JennyNeural");
    onSelect.mockClear();
    fireEvent.keyDown(chip, { key: " " });
    expect(onSelect).toHaveBeenCalledWith("en-US-JennyNeural");
    onSelect.mockClear();
    fireEvent.keyDown(chip, { key: "ArrowDown" });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("选中项应用 primary 变体（不抛错）", () => {
    renderWithProviders(
      <RecentVoices items={items} selected="zh-CN-XiaoxiaoNeural" onSelect={() => {}} />,
    );
    expect(screen.getByText("晓晓")).toBeInTheDocument();
  });
});
