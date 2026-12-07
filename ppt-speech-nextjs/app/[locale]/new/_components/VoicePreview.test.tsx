import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import type { Voice } from "@/lib/types/voice";
import VoicePreview from "./VoicePreview";

const mocks = vi.hoisted(() => ({
  previewVoice: vi.fn(),
  play: vi.fn(),
  pause: vi.fn(),
  createObjectURL: vi.fn(),
  revokeObjectURL: vi.fn(),
}));

vi.mock("@/lib/api/voice.api", () => ({ previewVoice: mocks.previewVoice }));

class MockAudio {
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  play = mocks.play;
  pause = mocks.pause;

  constructor(public url: string) {}
}

const VOICE: Voice = {
  Name: "Microsoft Server Speech Text to Speech Voice (zh-CN, XiaoxiaoNeural)",
  ShortName: "zh-CN-XiaoxiaoNeural",
  Gender: "Female",
  Locale: "zh-CN",
  SuggestedCodec: "audio-24khz-48kbitrate-mono-mp3",
  FriendlyName: "晓晓",
  Status: "GA",
  VoiceTag: { ContentCategories: ["News"], VoicePersonalities: ["Friendly"] },
  Language: "zh",
};

describe("VoicePreview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("Audio", MockAudio);
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: mocks.createObjectURL.mockReturnValue("blob:preview"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: mocks.revokeObjectURL,
    });
    mocks.previewVoice.mockResolvedValue({
      ok: true,
      data: new Blob(["mp3"], { type: "audio/mpeg" }),
    });
    mocks.play.mockResolvedValue(undefined);
  });

  it("按当前语音语言填充默认文本并显示音色", () => {
    renderWithProviders(<VoicePreview voice={VOICE} speechRate="+0%" rateInvalid={false} />);
    expect(screen.getByLabelText("试听文本")).toHaveValue(
      "生活就像海洋，只有意志坚强的人才能到达彼岸",
    );
    expect(screen.getByText("当前语音：晓晓")).toBeInTheDocument();
  });

  it("点击试听发送当前文本、语音和语速并播放返回的音频", async () => {
    renderWithProviders(<VoicePreview voice={VOICE} speechRate="-10%" rateInvalid={false} />);
    fireEvent.change(screen.getByLabelText("试听文本"), { target: { value: "你好，世界" } });
    fireEvent.click(screen.getByRole("button", { name: "试听" }));

    await waitFor(() => expect(mocks.play).toHaveBeenCalledTimes(1));
    expect(mocks.previewVoice).toHaveBeenCalledWith(
      { text: "你好，世界", voiceName: VOICE.ShortName, speechRate: "-10%" },
      expect.any(AbortSignal),
    );
    expect(mocks.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(await screen.findByRole("button", { name: "停止播放" })).toBeInTheDocument();
  });

  it("播放中可停止并释放音频 URL", async () => {
    renderWithProviders(<VoicePreview voice={VOICE} speechRate="+0%" rateInvalid={false} />);
    fireEvent.click(screen.getByRole("button", { name: "试听" }));
    fireEvent.click(await screen.findByRole("button", { name: "停止播放" }));

    expect(mocks.pause).toHaveBeenCalledTimes(1);
    expect(mocks.revokeObjectURL).toHaveBeenCalledWith("blob:preview");
    expect(screen.getByRole("button", { name: "试听" })).toBeInTheDocument();
  });

  it("合成失败时显示后端错误", async () => {
    mocks.previewVoice.mockResolvedValue({
      ok: false,
      error: { code: "tts_unavailable", detail: "语音服务暂不可用" },
    });
    renderWithProviders(<VoicePreview voice={VOICE} speechRate="+0%" rateInvalid={false} />);
    fireEvent.click(screen.getByRole("button", { name: "试听" }));

    expect(await screen.findByText("语音服务暂不可用")).toBeInTheDocument();
    expect(mocks.play).not.toHaveBeenCalled();
  });

  it("浏览器拒绝播放时显示失败提示", async () => {
    mocks.play.mockRejectedValue(new Error("NotAllowedError"));
    renderWithProviders(<VoicePreview voice={VOICE} speechRate="+0%" rateInvalid={false} />);
    fireEvent.click(screen.getByRole("button", { name: "试听" }));

    expect(await screen.findByText("音频无法播放，请再试一次")).toBeInTheDocument();
  });

  it("无语音时禁用试听", () => {
    renderWithProviders(<VoicePreview voice={null} speechRate="+0%" rateInvalid={false} />);
    expect(screen.getByRole("button", { name: "试听" })).toBeDisabled();
  });

  it("语速非法时禁用试听", () => {
    renderWithProviders(<VoicePreview voice={VOICE} speechRate="1.0" rateInvalid />);
    expect(screen.getByRole("button", { name: "试听" })).toBeDisabled();
  });

  it("空白文本时禁用试听", () => {
    renderWithProviders(<VoicePreview voice={VOICE} speechRate="+0%" rateInvalid={false} />);
    fireEvent.change(screen.getByLabelText("试听文本"), { target: { value: "   " } });
    expect(screen.getByRole("button", { name: "试听" })).toBeDisabled();
  });

  it("卸载时中止未完成请求并停止播放", async () => {
    const { unmount } = renderWithProviders(
      <VoicePreview voice={VOICE} speechRate="+0%" rateInvalid={false} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "试听" }));
    await screen.findByRole("button", { name: "停止播放" });
    const signal = mocks.previewVoice.mock.calls[0][1] as AbortSignal;

    unmount();

    expect(signal.aborted).toBe(true);
    expect(mocks.pause).toHaveBeenCalled();
    expect(mocks.revokeObjectURL).toHaveBeenCalledWith("blob:preview");
  });
});
