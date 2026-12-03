import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useTasksList } from "./useTasksList";
import { getTasksSnapshot } from "@/lib/api/task.api";
import { subscribeTasksProgress } from "@/lib/api/progress.sse";
import type { ProgressEvent, TaskSnapshot } from "@/lib/types/task";

const sse = vi.hoisted(() => {
  const close = vi.fn();
  let handler: ((e: ProgressEvent) => void) | null = null;
  const subscribe = vi.fn((_ids: string[], h: { onEvent: typeof handler }) => {
    handler = h.onEvent;
    return close;
  });
  return {
    close,
    emit: (e: ProgressEvent) => handler?.(e),
    subscribe,
  };
});

vi.mock("@/lib/api/task.api", () => ({
  getTasksSnapshot: vi.fn(),
}));
vi.mock("@/lib/api/progress.sse", () => ({
  subscribeTasksProgress: sse.subscribe,
}));

function snapshot(
  task_id: string,
  status: TaskSnapshot["status"],
  percent = 0,
): TaskSnapshot {
  return {
    task_id,
    status,
    stage: "SYNTHESIZING",
    slide_idx: 0,
    total_slides: 5,
    percent,
    eta_seconds: null,
    message: "",
    timestamp: 1_700_000_000,
    error: null,
    result_ready: status === "COMPLETED",
    voice_name: "zh-CN-Xiaoxiao",
    speech_rate: "+0%",
    auto_advance: false,
    auto_advance_delay: 3,
    original_filename: `${task_id}.pptx`,
  };
}

function event(task_id: string, percent: number): ProgressEvent {
  return {
    task_id,
    status: "PROCESSING",
    stage: "EMBEDDING",
    slide_idx: 2,
    total_slides: 5,
    percent,
    eta_seconds: 12,
    message: `slide ${percent}%`,
    timestamp: 1_700_000_001,
    error: null,
    result_ready: false,
  };
}

describe("useTasksList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("ids 为空：不请求、不订阅，loading false", async () => {
    const ids: string[] = [];
    const { result } = renderHook(() => useTasksList(ids));
    await vi.waitFor(() => expect(result.current.loading).toBe(false));
    expect(getTasksSnapshot).not.toHaveBeenCalled();
    expect(subscribeTasksProgress).not.toHaveBeenCalled();
    expect(result.current.tasks).toEqual([]);
  });

  it("成功：回填 tasks，并仅订阅活跃 id", async () => {
    const ids = ["a", "b"];
    vi.mocked(getTasksSnapshot).mockResolvedValue({
      ok: true,
      data: {
        tasks: [
          snapshot("a", "PROCESSING", 10),
          snapshot("b", "COMPLETED", 100),
        ],
      },
    });
    const { result } = renderHook(() => useTasksList(ids));
    await vi.waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.tasks.map((t) => t.task_id)).toEqual(["a", "b"]);
    expect(subscribeTasksProgress).toHaveBeenCalledWith(
      ["a"],
      expect.any(Object),
    );
  });

  it("后端缺失的 id 归入 staleIds", async () => {
    const ids = ["a", "missing"];
    vi.mocked(getTasksSnapshot).mockResolvedValue({
      ok: true,
      data: { tasks: [snapshot("a", "PROCESSING")] },
    });
    const { result } = renderHook(() => useTasksList(ids));
    await vi.waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.staleIds).toEqual(["missing"]);
  });

  it("SSE 增量事件按 task_id 合并进度，保留创建参数", async () => {
    const ids = ["a"];
    vi.mocked(getTasksSnapshot).mockResolvedValue({
      ok: true,
      data: { tasks: [snapshot("a", "PROCESSING", 0)] },
    });
    const { result } = renderHook(() => useTasksList(ids));
    await vi.waitFor(() => expect(result.current.loading).toBe(false));
    act(() => sse.emit(event("a", 42)));
    const row = result.current.tasks.find((t) => t.task_id === "a")!;
    expect(row.percent).toBe(42);
    expect(row.voice_name).toBe("zh-CN-Xiaoxiao"); // 创建参数保留
  });

  it("SSE 事件对应未知 task_id 时不改动列表", async () => {
    const ids = ["a"];
    vi.mocked(getTasksSnapshot).mockResolvedValue({
      ok: true,
      data: { tasks: [snapshot("a", "PROCESSING", 0)] },
    });
    const { result } = renderHook(() => useTasksList(ids));
    await vi.waitFor(() => expect(result.current.loading).toBe(false));
    const before = result.current.tasks;
    act(() => sse.emit(event("unknown", 50)));
    expect(result.current.tasks).toBe(before);
  });

  it("请求失败：error 填充，不订阅", async () => {
    const ids = ["a"];
    vi.mocked(getTasksSnapshot).mockResolvedValue({
      ok: false,
      error: { code: "http_500", detail: "服务异常" },
    });
    const { result } = renderHook(() => useTasksList(ids));
    await vi.waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe("服务异常");
    expect(subscribeTasksProgress).not.toHaveBeenCalled();
  });

  it("全部终态：不订阅 SSE", async () => {
    const ids = ["a"];
    vi.mocked(getTasksSnapshot).mockResolvedValue({
      ok: true,
      data: { tasks: [snapshot("a", "COMPLETED", 100)] },
    });
    renderHook(() => useTasksList(ids));
    await vi.waitFor(() =>
      expect(getTasksSnapshot).toHaveBeenCalledWith(["a"]),
    );
    expect(subscribeTasksProgress).not.toHaveBeenCalled();
  });

  it("ids 变化触发重拉 + 重订阅", async () => {
    vi.mocked(getTasksSnapshot)
      .mockResolvedValueOnce({
        ok: true,
        data: { tasks: [snapshot("a", "PROCESSING")] },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: { tasks: [snapshot("c", "PROCESSING")] },
      });
    const { rerender } = renderHook(
      ({ ids }) => useTasksList(ids),
      {
        initialProps: { ids: ["a"] as string[] },
      },
    );
    await vi.waitFor(() =>
      expect(getTasksSnapshot).toHaveBeenCalledWith(["a"]),
    );
    rerender({ ids: ["c"] });
    await vi.waitFor(() =>
      expect(getTasksSnapshot).toHaveBeenCalledWith(["c"]),
    );
    expect(subscribeTasksProgress).toHaveBeenLastCalledWith(
      ["c"],
      expect.any(Object),
    );
  });
});
