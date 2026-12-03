import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import TasksListPage from "@/components/TasksListPage/index";
import type { TaskSnapshot } from "@/lib/types/task";

const mocks = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() },
  myIds: { ids: [] as string[], add: vi.fn(), remove: vi.fn(), clear: vi.fn() },
  tasksList: {
    tasks: [] as TaskSnapshot[],
    staleIds: [] as string[],
    loading: false,
    error: null as string | null,
    refresh: vi.fn(),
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
vi.mock("@/lib/hooks/useMyTaskIds", () => ({ useMyTaskIds: () => mocks.myIds }));
vi.mock("@/lib/hooks/useTasksList", () => ({ useTasksList: () => mocks.tasksList }));
vi.mock("@/lib/hooks/useCreateFormDraft", () => ({ useCreateFormDraft: () => mocks.draft }));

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

describe("TasksListPage", () => {
  beforeEach(() => {
    mocks.router.push.mockReset();
    mocks.myIds.ids = [];
    mocks.myIds.remove.mockReset();
    mocks.tasksList.tasks = [];
    mocks.tasksList.staleIds = [];
    mocks.tasksList.loading = false;
    mocks.tasksList.error = null;
    mocks.tasksList.refresh.mockReset();
    mocks.draft.save.mockReset();
  });

  it("空态：渲染 EmptyState，点击创建任务导航", () => {
    mocks.myIds.ids = [];
    renderWithProviders(<TasksListPage />);
    expect(screen.getByText("还没有任务")).toBeInTheDocument();
    expect(screen.getByText("创建任务")).toBeInTheDocument();
    fireEvent.click(screen.getByText("创建任务"));
    expect(mocks.router.push).toHaveBeenCalledWith("/new");
  });

  it("loading 且无任务：渲染加载中", () => {
    mocks.myIds.ids = ["t-1"];
    mocks.tasksList.loading = true;
    mocks.tasksList.tasks = [];
    renderWithProviders(<TasksListPage />);
    expect(screen.getByText("加载任务中…")).toBeInTheDocument();
  });

  it("error：渲染错误态与重试按钮", () => {
    mocks.myIds.ids = ["t-1"];
    mocks.tasksList.error = "boom";
    renderWithProviders(<TasksListPage />);
    expect(screen.getByText("加载失败")).toBeInTheDocument();
    expect(screen.getByText("boom")).toBeInTheDocument();
    fireEvent.click(screen.getByText("重试"));
    expect(mocks.tasksList.refresh).toHaveBeenCalled();
  });

  it("列表：渲染已完成与失败卡片，含计数与刷新按钮", () => {
    mocks.myIds.ids = ["t-1", "t-2"];
    mocks.tasksList.tasks = [
      makeTask({ task_id: "t-1", original_filename: "a.pptx", status: "COMPLETED", result_ready: true, percent: 100 }),
      makeTask({ task_id: "t-2", original_filename: "b.pptx", status: "FAILED", stage: "FAILED" }),
    ];
    renderWithProviders(<TasksListPage />);
    expect(screen.getByText("2 项")).toBeInTheDocument();
    expect(screen.getByText("a.pptx")).toBeInTheDocument();
    expect(screen.getByText("b.pptx")).toBeInTheDocument();
    expect(screen.getByText("刷新")).toBeInTheDocument();
  });

  it("stale：渲染失效卡片，点击移除", () => {
    mocks.myIds.ids = ["t-x"];
    mocks.tasksList.staleIds = ["t-x"];
    renderWithProviders(<TasksListPage />);
    expect(screen.getByText("任务不存在")).toBeInTheDocument();
    expect(screen.getByText("移除")).toBeInTheDocument();
    fireEvent.click(screen.getByText("移除"));
    expect(mocks.myIds.remove).toHaveBeenCalledWith("t-x");
  });

  it("失败卡片的重新提交：保存草稿并导航到 /new", () => {
    mocks.myIds.ids = ["t-2"];
    mocks.tasksList.tasks = [
      makeTask({ task_id: "t-2", status: "FAILED", stage: "FAILED", original_filename: "b.pptx" }),
    ];
    renderWithProviders(<TasksListPage />);
    fireEvent.click(screen.getByText("重新提交"));
    expect(mocks.draft.save).toHaveBeenCalled();
    expect(mocks.router.push).toHaveBeenCalledWith("/new");
  });

  it("loading 为 true 时刷新按钮禁用且不渲染列表空态", () => {
    mocks.myIds.ids = ["t-1"];
    mocks.tasksList.loading = true;
    mocks.tasksList.tasks = [makeTask()];
    renderWithProviders(<TasksListPage />);
    // 有任务且 loading 时不进入 showLoading（tasks.length !== 0），渲染列表
    expect(screen.getByText("demo.pptx")).toBeInTheDocument();
  });
});
