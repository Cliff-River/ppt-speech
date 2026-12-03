import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiError } from "@/lib/types/voice";
import {
  createTask,
  fetchHealth,
  getResultDownloadUrl,
  getTask,
  getTasksSnapshot,
} from "./task.api";

vi.mock("./api", () => ({
  API_BASE_URL: "http://test",
  request: vi.fn(),
}));

import { request } from "./api";

describe("task.api.ts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("createTask 用 POST + FormData 调用 request", async () => {
    vi.mocked(request).mockResolvedValue({
      ok: true,
      data: { task_id: "t-1", status: "PENDING", progress_url: "", result_url: "" },
    });
    const fd = new FormData();
    fd.append("file", new Blob(["x"]), "a.pptx");

    const result = await createTask(fd);

    expect(request).toHaveBeenCalledWith("http://test/api/v1/tasks", {
      method: "POST",
      body: fd,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.task_id).toBe("t-1");
  });

  it("createTask 失败透传 error", async () => {
    const err: ApiError = { code: "http_413", detail: "too large" };
    vi.mocked(request).mockResolvedValue({ ok: false, error: err });
    const result = await createTask(new FormData());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toEqual(err);
  });

  it("getTask 拼接 task_id 并 encode", async () => {
    vi.mocked(request).mockResolvedValue({
      ok: true,
      data: { task_id: "a b", status: "PENDING" },
    });
    await getTask("a b");
    expect(request).toHaveBeenCalledWith("http://test/api/v1/tasks/a%20b", {
      method: "GET",
      headers: { Accept: "application/json" },
    });
  });

  it("getTasksSnapshot 拼接逗号分隔的 ids 并 encode", async () => {
    vi.mocked(request).mockResolvedValue({ ok: true, data: { tasks: [] } });
    await getTasksSnapshot(["a,b", "c d"]);
    expect(request).toHaveBeenCalledWith(
      "http://test/api/v1/tasks?ids=a%2Cb,c%20d",
      { method: "GET", headers: { Accept: "application/json" } },
    );
  });

  it("getResultDownloadUrl 返回绝对地址", () => {
    expect(getResultDownloadUrl("t-1")).toBe("http://test/api/v1/tasks/t-1/result");
  });

  it("fetchHealth 调健康检查端点", async () => {
    vi.mocked(request).mockResolvedValue({
      ok: true,
      data: { status: "ok", redis: true, version: "1" },
    });
    const result = await fetchHealth();
    expect(request).toHaveBeenCalledWith("http://test/api/v1/health", {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    expect(result.ok).toBe(true);
  });
});
