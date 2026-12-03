import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { request } from "./api";

function fakeResp(opts: {
  ok: boolean;
  status: number;
  statusText?: string;
  contentType?: string;
  jsonBody?: unknown;
  textBody?: string;
  jsonThrows?: boolean;
}): Response {
  const {
    ok,
    status,
    statusText = ok ? "OK" : "Error",
    contentType = "application/json",
    jsonBody,
    textBody = "plain",
    jsonThrows = false,
  } = opts;
  return {
    ok,
    status,
    statusText,
    headers: {
      get: (k: string) =>
        k.toLowerCase() === "content-type" ? contentType : null,
    },
    json: async () =>
      jsonThrows ? Promise.reject(new Error("no json")) : jsonBody,
    text: async () => textBody,
  } as unknown as Response;
}

describe("api request 封装", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("JSON 成功响应解析为 data", async () => {
    fetchMock.mockResolvedValue(
      fakeResp({ ok: true, status: 200, jsonBody: { id: 1 } }),
    );
    const res = await request<{ id: number }>("/x");
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data.id).toBe(1);
  });

  it("JSON 错误体提供 code/detail 时原样透传", async () => {
    fetchMock.mockResolvedValue(
      fakeResp({
        ok: false,
        status: 400,
        jsonBody: { code: "validation_error", detail: "文件过大" },
      }),
    );
    const res = await request("/x");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("validation_error");
      expect(res.error.detail).toBe("文件过大");
    }
  });

  it("JSON 错误体缺 code/detail 时回退到 http_<status>", async () => {
    fetchMock.mockResolvedValue(
      fakeResp({ ok: false, status: 500, statusText: "", jsonBody: {} }),
    );
    const res = await request("/x");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("http_500");
      expect(res.error.detail).toBe("HTTP 500");
    }
  });

  it("非 JSON 错误体走 statusText 文案", async () => {
    fetchMock.mockResolvedValue(
      fakeResp({
        ok: false,
        status: 404,
        statusText: "Not Found",
        contentType: "text/plain",
      }),
    );
    const res = await request("/x");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("http_404");
      expect(res.error.detail).toBe("Not Found");
    }
  });

  it("非 JSON 成功响应解析为文本", async () => {
    fetchMock.mockResolvedValue(
      fakeResp({
        ok: true,
        status: 200,
        contentType: "text/plain",
        textBody: "hi",
      }),
    );
    const res = await request<string>("/x");
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data).toBe("hi");
  });

  it("fetch 抛错返回 network_error", async () => {
    fetchMock.mockRejectedValue(new Error("ECONNREFUSED"));
    const res = await request("/x");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("network_error");
  });

  it("非 JSON 错误且 statusText 为空时回退 HTTP <status>", async () => {
    fetchMock.mockResolvedValue(
      fakeResp({
        ok: false,
        status: 404,
        statusText: "",
        contentType: "text/plain",
      }),
    );
    const res = await request("/x");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.detail).toBe("HTTP 404");
  });

  it("fetch 抛出非 Error 值时用 String 兜底", async () => {
    fetchMock.mockRejectedValue("boom");
    const res = await request("/x");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.detail).toBe("boom");
  });

  it("content-type 头缺失时按非 JSON 文本处理", async () => {
    fetchMock.mockResolvedValue(
      fakeResp({
        ok: true,
        status: 200,
        contentType: null as unknown as string,
        textBody: "raw",
      }),
    );
    const res = await request<string>("/x");
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data).toBe("raw");
  });
});
