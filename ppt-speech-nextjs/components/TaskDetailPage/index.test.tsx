import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import TaskDetailPage from "@/components/TaskDetailPage/index";
import type { ProgressEvent, TaskSnapshot } from "@/lib/types/task";

const mocks = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() },
  progress: {
    event: null as ProgressEvent | null,
    logs: [] as string[],
    connected: true,
    reconnect: vi.fn(),
  },
  result: {
    download: vi.fn(),
    downloading: false,
    error: null as { code: string; detail?: string } | null,
  },
  draft: { draft: null, save: vi.fn(), clear: vi.fn() },
}));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => mocks.router,
  usePathname: () => "/tasks",
  getPathname: () => "/tasks",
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
vi.mock("@/lib/hooks/useTaskProgress", () => ({ useTaskProgress: () => mocks.progress }));
vi.mock("@/lib/hooks/useTaskResult", () => ({ useTaskResult: () => mocks.result }));
vi.mock("@/lib/hooks/useCreateFormDraft", () => ({ useCreateFormDraft: () => mocks.draft }));

function makeInitial(over: Partial<TaskSnapshot> = {}): TaskSnapshot {
  return {
    task_id: "t-1",
    status: "PROCESSING",
    stage: "SYNTHESIZING",
    slide_idx: 3,
    total_slides: 10,
    percent: 42,
    eta_seconds: 20,
    message: "",
    timestamp: 1_700_000_000_000,
    error: null,
    result_ready: false,
    voice_name: "zh-CN-XiaoxiaoNeural",
    speech_rate: "+0%",
    auto_advance: true,
    auto_advance_delay: 2,
    original_filename: "demo.pptx",
    ...over,
  };
}

describe("TaskDetailPage", () => {
  beforeEach(() => {
    mocks.router.push.mockReset();
    mocks.progress.event = null;
    mocks.progress.logs = [];
    mocks.progress.connected = true;
    mocks.progress.reconnect.mockReset();
    mocks.result.download.mockReset();
    mocks.result.downloading = false;
    mocks.result.error = null;
    mocks.draft.save.mockReset();
  });

  it("completed：渲染下载卡片，点击下载调用 download", async () => {
    mocks.result.download.mockResolvedValue(true);
    renderWithProviders(
      <TaskDetailPage
        taskId="t-1"
        initialEvent={makeInitial({ status: "COMPLETED", stage: "COMPLETED", percent: 100, result_ready: true })}
      />,
    );
    expect(screen.getByText("配音完成")).toBeInTheDocument();
    expect(screen.getByText("下载结果")).toBeInTheDocument();
    fireEvent.click(screen.getByText("下载结果"));
    expect(mocks.result.download).toHaveBeenCalled();
  });

  it("completed + 下载错误：渲染本地化错误文案", () => {
    const cases: { code: string; detail?: string; expected: string }[] = [
      { code: "http_409", expected: "结果尚未就绪" },
      { code: "http_410", expected: "结果已过期，请重新提交" },
      { code: "http_404", expected: "结果尚未就绪" },
      { code: "other", detail: "自定义错误", expected: "自定义错误" },
      { code: "other", expected: "请求失败，请稍后重试" },
    ];
    for (const c of cases) {
      mocks.result.error = { code: c.code, detail: c.detail };
      const { unmount } = renderWithProviders(
        <TaskDetailPage
          taskId="t-1"
          initialEvent={makeInitial({ status: "COMPLETED", result_ready: true })}
        />,
      );
      expect(screen.getByText(c.expected)).toBeInTheDocument();
      unmount();
    }
  });

  it("failed：渲染失败卡片，点击重试保存草稿并导航", () => {
    renderWithProviders(
      <TaskDetailPage
        taskId="t-1"
        initialEvent={makeInitial({ status: "FAILED", stage: "FAILED", error: "出错了" })}
      />,
    );
    expect(screen.getByText("任务失败")).toBeInTheDocument();
    expect(screen.getByText("出错了")).toBeInTheDocument();
    fireEvent.click(screen.getByText("重试"));
    expect(mocks.draft.save).toHaveBeenCalled();
    expect(mocks.router.push).toHaveBeenCalledWith("/new");
  });

  it("pending：渲染排队提示卡片", () => {
    renderWithProviders(
      <TaskDetailPage
        taskId="t-1"
        initialEvent={makeInitial({ status: "PENDING", stage: "VALIDATING", percent: 0 })}
      />,
    );
    expect(screen.getAllByText("排队中").length).toBeGreaterThan(0);
    expect(screen.getByText("任务已提交，排队等待处理…")).toBeInTheDocument();
  });

  it("processing 且断开连接：渲染进度、阶段、日志与重连横幅", () => {
    mocks.progress.connected = false;
    mocks.progress.logs = ["log line 1"];
    renderWithProviders(<TaskDetailPage taskId="t-1" initialEvent={makeInitial()} />);
    expect(screen.getByText("进度")).toBeInTheDocument();
    expect(screen.getByText("42%")).toBeInTheDocument();
    expect(screen.getAllByText("合成语音").length).toBeGreaterThan(0);
    expect(screen.getByText("log line 1")).toBeInTheDocument();
    expect(screen.getByText("进度连接已断开")).toBeInTheDocument();
    fireEvent.click(screen.getByText("重新连接进度"));
    expect(mocks.progress.reconnect).toHaveBeenCalled();
  });

  it("返回列表链接存在", () => {
    renderWithProviders(<TaskDetailPage taskId="t-1" initialEvent={makeInitial()} />);
    expect(screen.getByText("返回列表")).toBeInTheDocument();
  });

  it("event 覆盖 initialEvent 展示实时进度", () => {
    mocks.progress.event = {
      task_id: "t-1",
      status: "PROCESSING",
      stage: "EMBEDDING",
      slide_idx: 5,
      total_slides: 10,
      percent: 60,
      eta_seconds: 10,
      message: "live",
      timestamp: 1_700_000_000_000,
      error: null,
      result_ready: false,
    };
    renderWithProviders(<TaskDetailPage taskId="t-1" initialEvent={makeInitial()} />);
    expect(screen.getByText("幻灯片: 5/10")).toBeInTheDocument();
    expect(screen.getByText("60%")).toBeInTheDocument();
  });
});
