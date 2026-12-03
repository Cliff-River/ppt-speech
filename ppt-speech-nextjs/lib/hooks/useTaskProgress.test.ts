import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useTaskProgress } from "./useTaskProgress";
import { subscribeProgress } from "@/lib/api/progress.sse";
import { getTask } from "@/lib/api/task.api";
import type { ProgressEvent, TaskSnapshot } from "@/lib/types/task";

const sse = vi.hoisted(() => {
  const close = vi.fn();
  let handlers: {
    onOpen?: () => void;
    onEvent?: (e: ProgressEvent) => void;
    onError?: () => void;
  } = {};
  const subscribe = vi.fn((_id: string, h: typeof handlers) => {
    handlers = h;
    return close;
  });
  return { close, getHandlers: () => handlers, subscribe };
});

vi.mock("@/lib/api/progress.sse", () => ({
  subscribeProgress: sse.subscribe,
}));
vi.mock("@/lib/api/task.api", () => ({
  getTask: vi.fn(),
}));

const baseEvent = (over: Partial<ProgressEvent> = {}): ProgressEvent => ({
  task_id: "t1",
  status: "PROCESSING",
  stage: "SYNTHESIZING",
  slide_idx: 1,
  total_slides: 10,
  percent: 50,
  eta_seconds: 30,
  message: "处理中",
  timestamp: 1_700_000_000,
  error: null,
  result_ready: false,
  ...over,
});

const baseSnapshot = (over: Partial<TaskSnapshot> = {}): TaskSnapshot => ({
  ...baseEvent(),
  voice_name: "zh-CN-XiaoxiaoNeural",
  speech_rate: "+0%",
  auto_advance: true,
  auto_advance_delay: 2.0,
  original_filename: "deck.pptx",
  ...over,
});

describe("useTaskProgress", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("挂载即订阅，initialEvent 回填", async () => {
    const initial = baseEvent({ status: "PENDING", percent: 0 });
    const { result } = renderHook(() => useTaskProgress("t1", initial));
    // connect() 被放入微任务以避免 effect 同步体里 setState，需先刷新。
    await act(async () => {});
    expect(subscribeProgress).toHaveBeenCalledWith("t1", expect.any(Object));
    expect(result.current.status).toBe("PENDING");
  });

  it("onOpen → connected；onEvent → 更新 event 与 logs", async () => {
    const { result } = renderHook(() => useTaskProgress("t1"));
    await act(async () => {});
    expect(result.current.connected).toBe(false);
    act(() => sse.getHandlers().onOpen?.());
    expect(result.current.connected).toBe(true);
    act(() => sse.getHandlers().onEvent?.(baseEvent({ message: "step1" })));
    expect(result.current.event?.percent).toBe(50);
    expect(result.current.status).toBe("PROCESSING");
    expect(result.current.logs).toEqual(["step1"]);
  });

  it("onError → connected 置 false", async () => {
    const { result } = renderHook(() => useTaskProgress("t1"));
    await act(async () => {});
    act(() => sse.getHandlers().onOpen?.());
    expect(result.current.connected).toBe(true);
    act(() => sse.getHandlers().onError?.());
    expect(result.current.connected).toBe(false);
  });

  it("卸载时关闭连接", async () => {
    const { unmount } = renderHook(() => useTaskProgress("t1"));
    // 先让微任务里的 connect 执行并写入 closeRef，卸载时才能正确关闭。
    await act(async () => {});
    unmount();
    expect(sse.close).toHaveBeenCalled();
  });

  it("reconnect 先取快照回填再重连", async () => {
    vi.mocked(getTask).mockResolvedValue({
      ok: true,
      data: baseSnapshot({ status: "COMPLETED", percent: 100 }),
    });
    const { result } = renderHook(() => useTaskProgress("t1"));
    act(() => result.current.reconnect());
    await vi.waitFor(() => expect(subscribeProgress).toHaveBeenCalledTimes(2));
    expect(getTask).toHaveBeenCalledWith("t1");
    expect(result.current.status).toBe("COMPLETED");
  });
});
