import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import HomePage from "./page";
import type { Voice } from "@/lib/types/voice";
import type { TaskSnapshot } from "@/lib/types/task";

const mocks = vi.hoisted(() => ({
  ids: [] as string[],
  tasks: [] as TaskSnapshot[],
  voices: [] as Voice[],
  loading: false,
  error: null as { code: string; detail: string } | null,
  hydrated: true,
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [k: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@heroui/react", () => ({
  useIsHydrated: () => mocks.hydrated,
}));

vi.mock("@/lib/hooks/useMyTaskIds", () => ({
  useMyTaskIds: () => ({ ids: mocks.ids, add: vi.fn(), remove: vi.fn(), clear: vi.fn() }),
}));

vi.mock("@/lib/hooks/useTasksList", () => ({
  useTasksList: () => ({
    tasks: mocks.tasks,
    staleIds: [],
    loading: false,
    error: null,
    refresh: vi.fn(),
  }),
}));

vi.mock("@/lib/hooks/useVoiceSource", () => ({
  useVoiceSource: () => ({
    voices: mocks.voices,
    loading: mocks.loading,
    error: mocks.error,
    refresh: vi.fn(),
  }),
}));

function makeVoice(shortName: string, multilingual: boolean): Voice {
  return {
    Name: shortName,
    ShortName: shortName,
    Gender: "Female",
    Locale: "zh-CN",
    SuggestedCodec: "mp3",
    FriendlyName: shortName,
    Status: "GA",
    VoiceTag: { ContentCategories: [], VoicePersonalities: [] },
    Language: "zh",
    Multilingual: multilingual,
  };
}

function makeTask(id: string, status: TaskSnapshot["status"]): TaskSnapshot {
  return {
    task_id: id,
    status,
    stage: "SYNTHESIZING",
    slide_idx: 0,
    total_slides: 1,
    percent: 10,
    eta_seconds: null,
    message: "",
    timestamp: 0,
    error: null,
    result_ready: false,
    voice_name: "zh-CN-XiaoxiaoNeural",
    speech_rate: "+0%",
    auto_advance: false,
    auto_advance_delay: 0,
    original_filename: "demo.pptx",
  };
}

describe("HomePage", () => {
  beforeEach(() => {
    mocks.ids = [];
    mocks.tasks = [];
    mocks.voices = [];
    mocks.loading = false;
    mocks.error = null;
    mocks.hydrated = true;
  });

  it("渲染 Hero 标题、简介与两个入口", () => {
    renderWithProviders(<HomePage />);
    expect(
      screen.getByRole("heading", { level: 2, name: "开源免费的 PPT 配音平台" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/无需注册、无额度限制/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "快速开始" })).toHaveAttribute("href", "/new");
    expect(screen.getByRole("link", { name: "了解更多" })).toHaveAttribute("href", "/about");
  });

  it("渲染四个指标数值（任务数 / 进行中 / 语音 / 多语言）", () => {
    mocks.ids = ["a", "b", "c"];
    mocks.tasks = [
      makeTask("a", "PROCESSING"),
      makeTask("b", "PENDING"),
      makeTask("c", "COMPLETED"),
    ];
    mocks.voices = [
      makeVoice("zh-CN-XiaoxiaoNeural", false),
      makeVoice("zh-CN-YunxiNeural", false),
      makeVoice("en-US-JennyNeural", false),
      makeVoice("en-US-AvaMultilingualNeural", true),
    ];

    renderWithProviders(<HomePage />);

    expect(screen.getByText("历史任务")).toBeInTheDocument();
    expect(screen.getByText("进行中")).toBeInTheDocument();
    expect(screen.getByText("可用语音")).toBeInTheDocument();
    expect(screen.getByText("多语言语音")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
  });

  it("任务数为 0 时显示空态引导，有任务时不显示", () => {
    const { unmount } = renderWithProviders(<HomePage />);
    expect(
      screen.getByText("还没有任务？上传一份 PPTX 即可生成第一个配音版本"),
    ).toBeInTheDocument();
    unmount();

    mocks.ids = ["a"];
    renderWithProviders(<HomePage />);
    expect(
      screen.queryByText("还没有任务？上传一份 PPTX 即可生成第一个配音版本"),
    ).not.toBeInTheDocument();
  });

  it("语音加载失败时显示「—」与重试", () => {
    mocks.error = { code: "voices_failed", detail: "boom" };
    renderWithProviders(<HomePage />);
    expect(screen.getAllByText("—")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "重试" })).toBeInTheDocument();
  });

  it("语音加载中显示骨架占位", () => {
    mocks.loading = true;
    renderWithProviders(<HomePage />);
    expect(screen.queryByText("—")).not.toBeInTheDocument();
  });

  it("水合前任务指标为加载占位（不渲染 localStorage 派生值）", () => {
    mocks.hydrated = false;
    mocks.ids = ["a"];
    const { container } = renderWithProviders(<HomePage />);
    expect(container.querySelectorAll(".loading-dots").length).toBeGreaterThanOrEqual(2);
  });

  it("页面不含「概览」文案，且不渲染 h1（h1 由顶栏提供）", () => {
    const { container } = renderWithProviders(<HomePage />);
    expect(screen.queryByText(/概览/)).not.toBeInTheDocument();
    expect(container.querySelectorAll("h1")).toHaveLength(0);
    expect(container.querySelector("h2")).not.toBeNull();
  });
});
