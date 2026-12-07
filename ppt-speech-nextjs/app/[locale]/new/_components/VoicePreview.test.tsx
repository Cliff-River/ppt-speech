import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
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

const frames: FrameRequestCallback[] = [];
/** 共享播放进度，测试直接改写以模拟音频播放位置。 */
const mediaState = { currentTime: 0, duration: 0 };

class MockAudio {
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  play = mocks.play;
  pause = mocks.pause;

  get currentTime() {
    return mediaState.currentTime;
  }

  get duration() {
    return mediaState.duration;
  }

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
    frames.length = 0;
    mediaState.currentTime = 0;
    mediaState.duration = 0;
    vi.stubGlobal("Audio", MockAudio);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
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

  it("播放时文本框灰显，朗读光标随进度移动", async () => {
    renderWithProviders(<VoicePreview voice={VOICE} speechRate="+0%" rateInvalid={false} />);
    fireEvent.change(screen.getByLabelText("试听文本"), {
      target: { value: "一二三四五六七八九十" },
    });
    fireEvent.click(screen.getByRole("button", { name: "试听" }));
    await screen.findByRole("button", { name: "停止播放" });

    // 播放中文本框被只读灰底面板替换，完整文本与朗读光标可见
    expect(screen.queryByRole("textbox", { name: "试听文本" })).not.toBeInTheDocument();
    expect(screen.getByTestId("preview-karaoke").textContent).toBe("一二三四五六七八九十");
    expect(screen.getByTestId("preview-caret")).toBeInTheDocument();

    // 播放到一半时，光标移动到文本中部
    mediaState.duration = 10;
    mediaState.currentTime = 5;
    const frame = frames.pop();
    await act(async () => {
      frame?.(0);
    });
    expect(screen.getByTestId("preview-spoken").textContent).toBe("一二三四五");

    // 停止后恢复可编辑文本框并保留原文
    fireEvent.click(screen.getByRole("button", { name: "停止播放" }));
    expect(screen.getByRole("textbox", { name: "试听文本" })).toHaveValue(
      "一二三四五六七八九十",
    );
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
