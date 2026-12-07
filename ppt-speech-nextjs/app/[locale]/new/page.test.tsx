import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import NewTaskPage from "./page";
import { toast } from "@heroui/react";
import type { Voice, ApiError, VoiceFilters } from "@/lib/types/voice";
import type { VoiceFilterOptions } from "@/lib/utils/voiceFilter";
import type { CreateFormDraft } from "@/lib/hooks/useCreateFormDraft";
import type { CreateTaskResponse } from "@/lib/types/task";
import { DEFAULT_VOICE_FILTERS, getVoiceFilterOptions } from "@/lib/utils/voiceFilter";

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

const pptxFile = new File(["content"], "demo.pptx", {
  type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
});

const mocks = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() },
  source: {
    voices: [] as Voice[],
    loading: false,
    error: null as ApiError | null,
    refresh: vi.fn(),
  },
  list: {
    filteredVoices: [] as Voice[],
    filters: {
      keyword: "",
      gender: null,
      language: null,
      region: null,
      category: null,
      personality: null,
      multilingualOnly: false,
    } as VoiceFilters,
    availableOptions: {
      genders: [],
      languages: [],
      regions: [],
      categories: [],
      personalities: [],
    } as VoiceFilterOptions,
    setFilters: vi.fn(),
    resetFilters: vi.fn(),
  },
  recent: { voices: [] as string[], add: vi.fn() },
  create: {
    submitting: false,
    error: null as string | null,
    submit: vi.fn<() => Promise<CreateTaskResponse | null>>(),
    reset: vi.fn(),
  },
  draft: {
    draft: null as CreateFormDraft | null,
    save: vi.fn(),
    clear: vi.fn(),
  },
}));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => mocks.router,
  usePathname: () => "/new",
  getPathname: () => "/new",
  redirect: vi.fn(),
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
vi.mock("@/lib/hooks/useVoiceSource", () => ({ useVoiceSource: () => mocks.source }));
vi.mock("@/lib/hooks/useVoicesList", () => ({ useVoicesList: () => mocks.list }));
vi.mock("@/lib/hooks/useRecentVoices", () => ({ useRecentVoices: () => mocks.recent }));
vi.mock("@/lib/hooks/useCreateTask", () => ({ useCreateTask: () => mocks.create }));
vi.mock("@/lib/hooks/useCreateFormDraft", () => ({ useCreateFormDraft: () => mocks.draft }));

function selectFile(file: File) {
  const input = document.querySelector("input[type='file']") as HTMLInputElement;
  fireEvent.change(input, { target: { files: [file] } });
}

describe("NewTaskPage", () => {
  beforeEach(() => {
    mocks.router.push.mockReset();
    mocks.source.voices = [VOICE];
    mocks.source.loading = false;
    mocks.source.error = null;
    mocks.source.refresh.mockReset();
    mocks.list.filteredVoices = [VOICE];
    mocks.list.filters = { ...DEFAULT_VOICE_FILTERS };
    mocks.list.availableOptions = getVoiceFilterOptions([VOICE]);
    mocks.recent.voices = [];
    mocks.recent.add.mockReset();
    mocks.create.submitting = false;
    mocks.create.error = null;
    mocks.create.submit.mockReset();
    mocks.create.submit.mockResolvedValue(null);
    mocks.draft.draft = null;
    mocks.draft.save.mockReset();
    mocks.draft.clear.mockReset();
  });

  it("初始态渲染上传区、语音选择与提交按钮", () => {
    renderWithProviders(<NewTaskPage />);
    expect(screen.getByText("拖拽文件到此处，或点击选择")).toBeInTheDocument();
    expect(screen.getByText("语音选择")).toBeInTheDocument();
    expect(screen.getByText("语音试听")).toBeInTheDocument();
    expect(screen.getByText("提交任务")).toBeInTheDocument();
    expect(screen.getByText("高级选项")).toBeInTheDocument();
  });

  it("语音加载中时列表显示加载中", () => {
    mocks.source.loading = true;
    mocks.source.voices = [];
    renderWithProviders(<NewTaskPage />);
    expect(screen.getByText("加载中…")).toBeInTheDocument();
  });

  it("选择合法 pptx 文件后提交按钮可用", async () => {
    mocks.draft.draft = { voice_name: VOICE.ShortName };
    renderWithProviders(<NewTaskPage />);
    selectFile(pptxFile);
    await waitFor(() => {
      expect(screen.getByText("demo.pptx")).toBeInTheDocument();
    });
    expect(screen.getByText("提交任务")).not.toBeDisabled();
  });

  it("选择非 pptx 文件显示错误提示", () => {
    const bad = new File(["x"], "notes.txt", { type: "text/plain" });
    renderWithProviders(<NewTaskPage />);
    selectFile(bad);
    expect(screen.getByRole("alert")).toHaveTextContent("仅支持 .pptx 格式的文件");
  });

  it("提交中按钮显示提交中文案", () => {
    mocks.draft.draft = { voice_name: VOICE.ShortName };
    mocks.create.submitting = true;
    renderWithProviders(<NewTaskPage />);
    selectFile(pptxFile);
    expect(screen.getByText("提交中…")).toBeInTheDocument();
  });

  it("提交成功：写入最近、清空草稿并跳转详情", async () => {
    mocks.draft.draft = { voice_name: VOICE.ShortName };
    const res: CreateTaskResponse = {
      task_id: "t-9",
      status: "PENDING",
      progress_url: "/progress",
      result_url: "/result",
    };
    mocks.create.submit.mockResolvedValue(res);
    renderWithProviders(<NewTaskPage />);
    selectFile(pptxFile);
    fireEvent.click(screen.getByText("提交任务"));
    await waitFor(() => {
      expect(mocks.create.submit).toHaveBeenCalled();
    });
    expect(mocks.recent.add).toHaveBeenCalledWith(VOICE.ShortName);
    expect(mocks.draft.clear).toHaveBeenCalled();
    expect(mocks.router.push).toHaveBeenCalledWith("/tasks/t-9");
  });

  it("提交失败：弹出错误 toast 且不跳转", async () => {
    mocks.draft.draft = { voice_name: VOICE.ShortName };
    mocks.create.submit.mockResolvedValue(null);
    mocks.create.error = "后端错误";
    const toastSpy = vi.spyOn(toast, "danger").mockImplementation(() => "");
    renderWithProviders(<NewTaskPage />);
    selectFile(pptxFile);
    fireEvent.click(screen.getByText("提交任务"));
    await waitFor(() => {
      expect(mocks.create.submit).toHaveBeenCalled();
    });
    expect(toastSpy).toHaveBeenCalledWith("后端错误");
    expect(mocks.router.push).not.toHaveBeenCalled();
    toastSpy.mockRestore();
  });

  it("提交失败且无错误信息时使用通用失败文案", async () => {
    mocks.draft.draft = { voice_name: VOICE.ShortName };
    mocks.create.submit.mockResolvedValue(null);
    mocks.create.error = null;
    const toastSpy = vi.spyOn(toast, "danger").mockImplementation(() => "");
    renderWithProviders(<NewTaskPage />);
    selectFile(pptxFile);
    fireEvent.click(screen.getByText("提交任务"));
    await waitFor(() => {
      expect(toastSpy).toHaveBeenCalled();
    });
    expect(toastSpy).toHaveBeenCalledWith("创建任务失败");
    toastSpy.mockRestore();
  });
});
