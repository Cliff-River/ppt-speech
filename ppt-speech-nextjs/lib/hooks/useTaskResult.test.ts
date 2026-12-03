import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useTaskResult } from "./useTaskResult";

function fakeResp(
  ok: boolean,
  status: number,
  body: unknown,
  isJson = true,
): Response {
  return {
    ok,
    status,
    statusText: ok ? "OK" : "Error",
    json: async () => (isJson ? body : Promise.reject(new Error("no json"))),
    blob: async () => new Blob([typeof body === "string" ? body : "x"]),
  } as unknown as Response;
}

describe("useTaskResult", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    // hook 内用 setTimeout(1000) 延迟 revokeObjectURL；用 fake timers 避免
    // 定时器在同 worker 后续测试中触发导致崩溃。
    vi.useFakeTimers();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn(() => "blob:mock"),
      revokeObjectURL: vi.fn(),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function flushDownload(
    result: { current: ReturnType<typeof useTaskResult> },
  ) {
    let ok = false;
    await act(async () => {
      ok = await result.current.download();
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    return ok;
  }

  it("下载成功：返回 true，downloading 收敛", async () => {
    fetchMock.mockResolvedValue(fakeResp(true, 200, "data"));
    const { result } = renderHook(() => useTaskResult("task-1234"));
    expect(await flushDownload(result)).toBe(true);
    expect(result.current.downloading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("409 未就绪：解析 JSON 错误体", async () => {
    fetchMock.mockResolvedValue(
      fakeResp(false, 409, { code: "not_ready", detail: "仍在生成" }),
    );
    const { result } = renderHook(() => useTaskResult("task-1234"));
    expect(await flushDownload(result)).toBe(false);
    expect(result.current.error?.code).toBe("not_ready");
    expect(result.current.error?.detail).toBe("仍在生成");
  });

  it("网络异常：network_error", async () => {
    fetchMock.mockRejectedValue(new Error("ECONNREFUSED"));
    const { result } = renderHook(() => useTaskResult("task-1234"));
    expect(await flushDownload(result)).toBe(false);
    expect(result.current.error?.code).toBe("network_error");
  });

  it("非 JSON 错误体：回退默认 code 与 statusText 文案", async () => {
    fetchMock.mockResolvedValue(
      fakeResp(false, 404, null, false),
    );
    const { result } = renderHook(() => useTaskResult("task-1234"));
    expect(await flushDownload(result)).toBe(false);
    expect(result.current.error?.code).toBe("http_404");
    expect(result.current.error?.detail).toBe("Error");
  });

  it("JSON 错误体仅有 code 无 detail：detail 回退 statusText", async () => {
    fetchMock.mockResolvedValue(
      fakeResp(false, 410, { code: "expired" }),
    );
    const { result } = renderHook(() => useTaskResult("task-1234"));
    expect(await flushDownload(result)).toBe(false);
    expect(result.current.error?.code).toBe("expired");
    expect(result.current.error?.detail).toBe("Error");
  });
});
