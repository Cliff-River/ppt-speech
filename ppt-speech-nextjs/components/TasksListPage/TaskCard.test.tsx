import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import TaskCard from "@/components/TasksListPage/TaskCard";
import type { TaskSnapshot } from "@/lib/types/task";

const navMocks = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() },
}));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => navMocks.router,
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

function makeTask(over: Partial<TaskSnapshot> = {}): TaskSnapshot {
  return {
    task_id: "t-1",
    status: "PROCESSING",
    stage: "SYNTHESIZING",
    slide_idx: 2,
    total_slides: 10,
    percent: 35,
    eta_seconds: 30,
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

describe("TaskCard", () => {
  beforeEach(() => {
    navMocks.router.push.mockReset();
    navMocks.router.replace.mockReset();
    navMocks.router.prefetch.mockReset();
  });

  it("渲染任务基础信息与进度", () => {
    renderWithProviders(<TaskCard task={makeTask()} onRetry={() => {}} onRemove={() => {}} />);
    expect(screen.getByText("demo.pptx")).toBeInTheDocument();
    expect(screen.getByText("35%")).toBeInTheDocument();
    expect(screen.getByText("合成语音")).toBeInTheDocument();
    expect(screen.getByText("幻灯片: 2/10")).toBeInTheDocument();
  });

  it("已完成任务显示下载按钮", () => {
    renderWithProviders(
      <TaskCard
        task={makeTask({ status: "COMPLETED", stage: "COMPLETED", result_ready: true, percent: 100 })}
        onRetry={() => {}}
        onRemove={() => {}}
      />,
    );
    expect(screen.getByText("下载结果")).toBeInTheDocument();
    expect(screen.queryByText("重新提交")).not.toBeInTheDocument();
  });

  it("失败任务显示重试按钮", () => {
    renderWithProviders(
      <TaskCard task={makeTask({ status: "FAILED", stage: "FAILED" })} onRetry={() => {}} onRemove={() => {}} />,
    );
    expect(screen.getByText("重新提交")).toBeInTheDocument();
  });

  it("点击卡片导航到详情页", () => {
    renderWithProviders(<TaskCard task={makeTask()} onRetry={() => {}} onRemove={() => {}} />);
    fireEvent.click(screen.getByText("demo.pptx"));
    expect(navMocks.router.push).toHaveBeenCalledWith("/tasks/t-1");
  });

  it("点击下载按钮不触发卡片导航（stopPropagation）", () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    renderWithProviders(
      <TaskCard
        task={makeTask({ status: "COMPLETED", stage: "COMPLETED", result_ready: true })}
        onRetry={() => {}}
        onRemove={() => {}}
      />,
    );
    fireEvent.click(screen.getByText("下载结果"));
    expect(openSpy).toHaveBeenCalled();
    expect(navMocks.router.push).not.toHaveBeenCalled();
    openSpy.mockRestore();
  });

  it("点击移除按钮调用 onRemove 且不导航", () => {
    const onRemove = vi.fn();
    renderWithProviders(<TaskCard task={makeTask()} onRetry={() => {}} onRemove={onRemove} />);
    fireEvent.click(screen.getByLabelText("移除"));
    expect(onRemove).toHaveBeenCalledWith("t-1");
    expect(navMocks.router.push).not.toHaveBeenCalled();
  });

  it("total_slides 为 0 时不渲染幻灯片信息", () => {
    renderWithProviders(
      <TaskCard task={makeTask({ total_slides: 0, slide_idx: 0 })} onRetry={() => {}} onRemove={() => {}} />,
    );
    expect(screen.queryByText(/幻灯片/)).not.toBeInTheDocument();
  });

  it("重试按钮调用 onRetry", () => {
    const onRetry = vi.fn();
    const task = makeTask({ status: "FAILED", stage: "FAILED" });
    renderWithProviders(<TaskCard task={task} onRetry={onRetry} onRemove={() => {}} />);
    fireEvent.click(screen.getByText("重新提交"));
    expect(onRetry).toHaveBeenCalledWith(task);
  });
});
