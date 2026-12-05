import { describe, expect, it, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import VoiceList from "./VoiceList";
import type { Voice } from "@/lib/types/voice";

function makeVoice(over: Partial<Voice> = {}): Voice {
  return {
    Name: "Microsoft Server Speech Text to Speech Voice (zh-CN, XiaoxiaoNeural)",
    ShortName: "zh-CN-XiaoxiaoNeural",
    Gender: "Female",
    Locale: "zh-CN",
    SuggestedCodec: "audio-24khz-48kbitrate-mono-mp3",
    FriendlyName: "晓晓",
    Status: "GA",
    VoiceTag: { ContentCategories: ["News"], VoicePersonalities: ["Friendly", "Warm"] },
    Language: "zh",
    ...over,
  };
}

describe("VoiceList", () => {
  it("loading 时渲染加载中", () => {
    renderWithProviders(
      <VoiceList voices={[]} selectedVoice={null} onSelect={() => {}} loading />,
    );
    expect(screen.getByText("加载中…")).toBeInTheDocument();
  });

  it("error 时渲染错误信息", () => {
    renderWithProviders(
      <VoiceList voices={[]} selectedVoice={null} onSelect={() => {}} error="拉取失败" />,
    );
    expect(screen.getByText("拉取失败")).toBeInTheDocument();
  });

  it("空列表渲染空态", () => {
    renderWithProviders(
      <VoiceList voices={[]} selectedVoice={null} onSelect={() => {}} />,
    );
    expect(screen.getByText("没有符合条件的语音")).toBeInTheDocument();
  });

  it("渲染语音列表，选中项与默认标记、个性标签", () => {
    const onSelect = vi.fn();
    const voices = [
      makeVoice({ ShortName: "zh-CN-XiaoxiaoNeural", FriendlyName: "晓晓" }),
      makeVoice({
        ShortName: "en-US-JennyNeural",
        FriendlyName: "Jenny",
        Gender: "Female",
        Locale: "en-US",
        Language: "en",
        VoiceTag: { ContentCategories: [], VoicePersonalities: [] },
      }),
    ];
    renderWithProviders(
      <VoiceList
        voices={voices}
        selectedVoice="zh-CN-XiaoxiaoNeural"
        defaultVoice="zh-CN-XiaoxiaoNeural"
        onSelect={onSelect}
      />,
    );
    expect(screen.getByText("晓晓")).toBeInTheDocument();
    expect(screen.getByText("Jenny")).toBeInTheDocument();
    expect(screen.getByText("默认")).toBeInTheDocument();
    expect(screen.getByText("Friendly")).toBeInTheDocument();
    expect(screen.getByText("Warm")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Jenny"));
    expect(onSelect).toHaveBeenCalledWith("en-US-JennyNeural");
  });

  it("多语言语音渲染「多语言」标识，普通语音不渲染", () => {
    const voices = [
      makeVoice({
        ShortName: "en-US-AvaMultilingualNeural",
        FriendlyName: "Ava",
        Multilingual: true,
      }),
      makeVoice({ ShortName: "zh-CN-YunxiNeural", FriendlyName: "云希", Multilingual: false }),
    ];
    renderWithProviders(
      <VoiceList voices={voices} selectedVoice={null} onSelect={() => {}} />,
    );
    expect(screen.getAllByText("多语言")).toHaveLength(1);
  });

  it("选中项 aria-pressed 为 true", () => {
    const voices = [makeVoice()];
    renderWithProviders(
      <VoiceList voices={voices} selectedVoice="zh-CN-XiaoxiaoNeural" onSelect={() => {}} />,
    );
    const btn = screen.getByRole("button", { name: /晓晓/ });
    expect(btn).toHaveAttribute("aria-pressed", "true");
  });

  it("超过分页大小时显示加载更多，点击后加载全部", () => {
    const voices: Voice[] = Array.from({ length: 51 }, (_, i) =>
      makeVoice({ ShortName: `voice-${i}`, FriendlyName: `voice ${i}` }),
    );
    renderWithProviders(<VoiceList voices={voices} selectedVoice={null} onSelect={() => {}} />);
    expect(screen.getByText("加载更多")).toBeInTheDocument();
    fireEvent.click(screen.getByText("加载更多"));
    expect(screen.queryByText("加载更多")).not.toBeInTheDocument();
    expect(screen.getByText("voice 50")).toBeInTheDocument();
  });
});
