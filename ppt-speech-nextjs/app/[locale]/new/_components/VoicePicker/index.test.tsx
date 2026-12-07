import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import VoicePicker from "./index";
import type { Voice } from "@/lib/types/voice";
import { DEFAULT_VOICE_FILTERS, getVoiceFilterOptions } from "@/lib/utils/voiceFilter";

const voices: Voice[] = [
  {
    Name: "n",
    ShortName: "zh-CN-XiaoxiaoNeural",
    Gender: "Female",
    Locale: "zh-CN",
    SuggestedCodec: "mp3",
    FriendlyName: "晓晓",
    Status: "GA",
    VoiceTag: { ContentCategories: ["News"], VoicePersonalities: ["Friendly"] },
    Language: "zh",
  },
];

const baseProps = {
  source: { voices, loading: false, error: null as string | null },
  list: {
    filteredVoices: voices,
    filters: DEFAULT_VOICE_FILTERS,
    availableOptions: getVoiceFilterOptions(voices),
    setFilters: () => {},
    resetFilters: () => {},
  },
  selectedVoice: null as string | null,
  defaultVoice: "zh-CN-XiaoxiaoNeural" as string | null,
  onSelect: () => {},
  recentItems: [] as { shortName: string; label: string }[],
};

describe("VoicePicker", () => {
  it("渲染语音选择区标题与占位提示", () => {
    renderWithProviders(<VoicePicker {...baseProps} />);
    expect(screen.getByText("语音选择")).toBeInTheDocument();
    expect(screen.getByText("请选择一个语音用于配音")).toBeInTheDocument();
  });

  it("渲染筛选区与语音列表", () => {
    renderWithProviders(<VoicePicker {...baseProps} />);
    expect(screen.getByLabelText("搜索")).toBeInTheDocument();
    expect(screen.getByLabelText("重置筛选")).toBeInTheDocument();
    expect(screen.getByText("晓晓")).toBeInTheDocument();
  });

  it("筛选区位于列表区之前（左右分栏容器）", () => {
    renderWithProviders(<VoicePicker {...baseProps} />);
    const layout = screen.getByTestId("voice-split-layout");
    const search = screen.getByLabelText("搜索");
    const listItem = screen.getByText("晓晓");
    expect(
      layout.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_CONTAINED_BY,
    ).toBeTruthy();
    expect(
      search.compareDocumentPosition(listItem) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("试听插槽渲染在筛选面板之前", () => {
    renderWithProviders(
      <VoicePicker {...baseProps} preview={<p>试听占位</p>} />,
    );
    const slot = screen.getByTestId("voice-preview-slot");
    const search = screen.getByLabelText("搜索");
    expect(
      slot.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("有最近使用项时渲染最近使用区", () => {
    renderWithProviders(
      <VoicePicker
        {...baseProps}
        recentItems={[{ shortName: "zh-CN-XiaoxiaoNeural", label: "晓晓" }]}
      />,
    );
    expect(screen.getByText("最近使用")).toBeInTheDocument();
  });

  it("source loading 时列表显示加载中", () => {
    renderWithProviders(
      <VoicePicker {...baseProps} source={{ voices: [], loading: true, error: null }} />,
    );
    expect(screen.getByText("加载中…")).toBeInTheDocument();
  });
});
