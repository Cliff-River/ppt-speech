import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useHealth } from "./useHealth";
import { fetchHealth } from "@/lib/api/task.api";

vi.mock("@/lib/api/task.api", () => ({
  fetchHealth: vi.fn(),
}));

describe("useHealth", () => {
  beforeEach(() => {
    vi.mocked(fetchHealth).mockReset();
  });

  it("成功时 health 与 online 正确，loading 收敛为 false", async () => {
    vi.mocked(fetchHealth).mockResolvedValue({
      ok: true,
      data: { status: "ok", redis: true, version: "1.0.0" },
    });
    const { result } = renderHook(() => useHealth(0));
    expect(result.current.loading).toBe(true);
    await vi.waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.online).toBe(true);
    expect(result.current.health?.redis).toBe(true);
  });

  it("失败时 health 为 null、online 为 false", async () => {
    vi.mocked(fetchHealth).mockResolvedValue({
      ok: false,
      error: { code: "http_500", detail: "boom" },
    });
    const { result } = renderHook(() => useHealth(0));
    await vi.waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.health).toBeNull();
    expect(result.current.online).toBe(false);
  });

  it("pollIntervalMs > 0 时定时轮询，卸载后停止", async () => {
    vi.useFakeTimers();
    try {
      vi.mocked(fetchHealth).mockResolvedValue({
        ok: true,
        data: { status: "ok", redis: true, version: "1.0.0" },
      });
      const { unmount } = renderHook(() => useHealth(1000));
      // 首次 refresh 被放入微任务以避免 effect 同步体里 setState，先刷新。
      await act(async () => {});
      expect(fetchHealth).toHaveBeenCalledTimes(1);
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(fetchHealth).toHaveBeenCalledTimes(2);
      unmount();
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(fetchHealth).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
