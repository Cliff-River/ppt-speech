import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import type { Voice } from "@/lib/types/voice";
import { getDefaultVoicePreviewText } from "@/lib/utils/voicePreview";
import VoicePreview from "./VoicePreview";

const mocks = vi.hoisted(() => ({
  previewVoice: vi.fn(),
  triggerBlobDownload: vi.fn(),
  play: vi.fn(),
  pause: vi.fn(),
  createObjectURL: vi.fn(),
  revokeObjectURL: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
}));

vi.mock("@/lib/api/voice.api", () => ({ previewVoice: mocks.previewVoice }));
vi.mock("@/lib/utils/download", () => ({
  triggerBlobDownload: mocks.triggerBlobDownload,
}));

const frames: FrameRequestCallback[] = [];
/** 共享播放进度，测试直接改写以模拟音频播放位置。 */
const mediaState = { currentTime: 0, duration: 0 };

class MockAudio {
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  play = mocks.play;
  pause = mocks.pause;
  addEventListener = mocks.addEventListener;
  removeEventListener = mocks.removeEventListener;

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

const EN_VOICE: Voice = {
  ...VOICE,
  Name: "Microsoft Server Speech Text to Speech Voice (en-NZ, MitchellNeural)",
  ShortName: "en-NZ-MitchellNeural",
  Locale: "en-NZ",
  FriendlyName: "Mitchell",
  Language: "en",
};

const EN_DEFAULT_TEXT = getDefaultVoicePreviewText(EN_VOICE.Locale);

/**
 * 下载按钮被 Tooltip.Trigger 包裹，而该 wrapper 也带 `role="button"`，
 * 直接按 role 查询会命中两个元素；这里从按钮文本定位真实 <button>。
 */
function getDownloadButton(): HTMLButtonElement {
  const button = screen.getByText("生成并下载").closest("button");
  if (!button) throw new Error("未找到生成并下载按钮");
  return button;
}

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
      data: {
        blob: new Blob(["mp3"], { type: "audio/mpeg" }),
        words: [],
        durationMs: 0,
        boundary: "none",
      },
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

  it("语音列表异步加载完成后，默认文本切换为所选语音的语言", async () => {
    // 模拟进入页面时草稿已回填选中语音名，但语音列表尚未返回：voice 为 null。
    const { rerender } = renderWithProviders(
      <VoicePreview voice={null} speechRate="+0%" rateInvalid={false} />,
    );
    expect(screen.getByLabelText("试听文本")).toHaveValue(
      "生活就像海洋，只有意志坚强的人才能到达彼岸",
    );

    // 语音列表加载完成，拿到 English 语音信息（key 未变，组件不重挂载）。
    rerender(<VoicePreview voice={EN_VOICE} speechRate="+0%" rateInvalid={false} />);
    await waitFor(() =>
      expect(screen.getByLabelText("试听文本")).toHaveValue(EN_DEFAULT_TEXT),
    );
  });

  it("用户已编辑文本时，语音信息就绪不覆盖其输入", async () => {
    const { rerender } = renderWithProviders(
      <VoicePreview voice={null} speechRate="+0%" rateInvalid={false} />,
    );
    fireEvent.change(screen.getByLabelText("试听文本"), {
      target: { value: "我自己输入的内容" },
    });

    rerender(<VoicePreview voice={EN_VOICE} speechRate="+0%" rateInvalid={false} />);
    // 推进微任务，确保默认文本对齐逻辑已执行完毕。
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByLabelText("试听文本")).toHaveValue("我自己输入的内容");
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

  it("播放中可停止，并保留缓存供重播", async () => {
    renderWithProviders(<VoicePreview voice={VOICE} speechRate="+0%" rateInvalid={false} />);
    fireEvent.click(screen.getByRole("button", { name: "试听" }));
    fireEvent.click(await screen.findByRole("button", { name: "停止播放" }));

    expect(mocks.pause).toHaveBeenCalledTimes(1);
    expect(mocks.revokeObjectURL).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "试听" })).toBeInTheDocument();
  });

  it("无词边界时降级为字符比例推进", async () => {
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

  it("按词时间轴逐词高亮并保留标点", async () => {
    const words = [
      { text: "生活", offset_ms: 0, duration_ms: 300 },
      { text: "就像", offset_ms: 300, duration_ms: 300 },
      { text: "海洋", offset_ms: 600, duration_ms: 300 },
    ];
    mocks.previewVoice.mockResolvedValue({
      ok: true,
      data: {
        blob: new Blob(["mp3"], { type: "audio/mpeg" }),
        words,
        durationMs: 900,
        boundary: "word",
      },
    });
    renderWithProviders(<VoicePreview voice={VOICE} speechRate="+0%" rateInvalid={false} />);
    fireEvent.change(screen.getByLabelText("试听文本"), {
      target: { value: "生活就像海洋，" },
    });
    fireEvent.click(screen.getByRole("button", { name: "试听" }));
    await screen.findByRole("button", { name: "停止播放" });

    const advanceTo = async (ms: number) => {
      mediaState.currentTime = ms / 1000;
      const frame = frames.pop();
      await act(async () => {
        frame?.(0);
      });
      return screen.getByTestId("preview-word-current").textContent;
    };

    expect(await advanceTo(0)).toBe("生活");
    expect(await advanceTo(320)).toBe("就像");
    expect(await advanceTo(650)).toBe("海洋");
    // 词间标点保留，整段文本不丢字符
    expect(screen.getByTestId("preview-karaoke").textContent).toBe("生活就像海洋，");
  });

  it("相同参数重复试听复用音频，不重复合成", async () => {
    renderWithProviders(<VoicePreview voice={VOICE} speechRate="+0%" rateInvalid={false} />);
    fireEvent.click(screen.getByRole("button", { name: "试听" }));
    fireEvent.click(await screen.findByRole("button", { name: "停止播放" }));
    fireEvent.click(screen.getByRole("button", { name: "试听" }));

    await waitFor(() => expect(mocks.play).toHaveBeenCalledTimes(2));
    expect(mocks.previewVoice).toHaveBeenCalledTimes(1);
    expect(mocks.createObjectURL).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("button", { name: "停止播放" })).toBeInTheDocument();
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

  it("点击生成并下载会合成音频并触发 MP3 下载", async () => {
    renderWithProviders(<VoicePreview voice={VOICE} speechRate="+0%" rateInvalid={false} />);
    fireEvent.click(getDownloadButton());

    await waitFor(() => expect(mocks.triggerBlobDownload).toHaveBeenCalledTimes(1));
    expect(mocks.previewVoice).toHaveBeenCalledWith(
      {
        text: "生活就像海洋，只有意志坚强的人才能到达彼岸",
        voiceName: VOICE.ShortName,
        speechRate: "+0%",
      },
      expect.any(AbortSignal),
    );
    const [blob, filename] = mocks.triggerBlobDownload.mock.calls[0] as [Blob, string];
    expect(blob).toBeInstanceOf(Blob);
    expect(filename).toMatch(/^preview-zh-CN-XiaoxiaoNeural-\d{8}-\d{6}\.mp3$/);
  });

  it("试听已合成相同音频时，下载直接复用缓存不重复合成", async () => {
    renderWithProviders(<VoicePreview voice={VOICE} speechRate="+0%" rateInvalid={false} />);
    // 先试听合成并建立缓存
    fireEvent.click(screen.getByRole("button", { name: "试听" }));
    fireEvent.click(await screen.findByRole("button", { name: "停止播放" }));
    expect(mocks.previewVoice).toHaveBeenCalledTimes(1);

    // 再下载：命中缓存，不再请求后端
    fireEvent.click(getDownloadButton());
    await waitFor(() => expect(mocks.triggerBlobDownload).toHaveBeenCalledTimes(1));
    expect(mocks.previewVoice).toHaveBeenCalledTimes(1);
  });

  it("下载合成失败时显示错误且不触发下载", async () => {
    mocks.previewVoice.mockResolvedValue({
      ok: false,
      error: { code: "tts_unavailable", detail: "语音服务暂不可用" },
    });
    renderWithProviders(<VoicePreview voice={VOICE} speechRate="+0%" rateInvalid={false} />);
    fireEvent.click(getDownloadButton());

    expect(await screen.findByText("语音服务暂不可用")).toBeInTheDocument();
    expect(mocks.triggerBlobDownload).not.toHaveBeenCalled();
  });

  it("无语音时禁用生成并下载", () => {
    renderWithProviders(<VoicePreview voice={null} speechRate="+0%" rateInvalid={false} />);
    expect(getDownloadButton()).toBeDisabled();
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
