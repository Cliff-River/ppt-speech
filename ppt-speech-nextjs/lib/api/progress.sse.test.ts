import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  parseProgressEvent,
  subscribeProgress,
  subscribeTasksProgress,
} from "./progress.sse";

vi.mock("./api", () => ({
  API_BASE_URL: "http://test",
}));

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  url: string;
  withCredentials: boolean;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  onopen: (() => void) | null = null;
  closed = false;

  constructor(url: string, opts?: EventSourceInit) {
    this.url = url;
    this.withCredentials = opts?.withCredentials ?? false;
    FakeEventSource.instances.push(this);
  }

  close() {
    this.closed = true;
  }

  // 测试辅助：模拟收到一条 data 消息
  emit(data: string) {
    this.onmessage?.({ data } as MessageEvent);
  }
  emitOpen() {
    this.onopen?.();
  }
  emitError() {
    this.onerror?.({} as Event);
  }
}

describe("progress.sse.ts", () => {
  beforeEach(() => {
    FakeEventSource.instances = [];
    vi.stubGlobal("EventSource", FakeEventSource);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("parseProgressEvent", () => {
    it("解析合法 JSON 为 ProgressEvent", () => {
      const evt = parseProgressEvent(
        JSON.stringify({ task_id: "t-1", status: "PROCESSING", percent: 50 }),
      );
      expect(evt).not.toBeNull();
      expect(evt?.task_id).toBe("t-1");
      expect(evt?.percent).toBe(50);
    });

    it("非法 JSON 返回 null", () => {
      expect(parseProgressEvent("{bad")).toBeNull();
    });

    it("缺少 task_id 返回 null", () => {
      expect(parseProgressEvent(JSON.stringify({ status: "PENDING" }))).toBeNull();
    });

    it("非对象返回 null", () => {
      expect(parseProgressEvent("123")).toBeNull();
      expect(parseProgressEvent("null")).toBeNull();
    });
  });

  describe("subscribeProgress", () => {
    it("用正确 URL 建立连接，onmessage 触发 onEvent", () => {
      const onEvent = vi.fn();
      const close = subscribeProgress("t-1", { onEvent });
      expect(FakeEventSource.instances).toHaveLength(1);
      expect(FakeEventSource.instances[0].url).toBe(
        "http://test/api/v1/tasks/t-1/progress",
      );
      expect(FakeEventSource.instances[0].withCredentials).toBe(false);

      FakeEventSource.instances[0].emit(
        JSON.stringify({ task_id: "t-1", status: "PROCESSING" }),
      );
      expect(onEvent).toHaveBeenCalledTimes(1);
      expect(onEvent.mock.calls[0][0].task_id).toBe("t-1");

      close();
      expect(FakeEventSource.instances[0].closed).toBe(true);
    });

    it("非法 data 不触发 onEvent", () => {
      const onEvent = vi.fn();
      const close = subscribeProgress("t-1", { onEvent });
      FakeEventSource.instances[0].emit("garbage");
      expect(onEvent).not.toHaveBeenCalled();
      close();
    });

    it("非字符串 data 降级为空串解析，不触发 onEvent", () => {
      const onEvent = vi.fn();
      const close = subscribeProgress("t-1", { onEvent });
      FakeEventSource.instances[0].onmessage?.({ data: 123 } as MessageEvent);
      expect(onEvent).not.toHaveBeenCalled();
      close();
    });

    it("onopen / onerror 回调透传", () => {
      const onOpen = vi.fn();
      const onError = vi.fn();
      const close = subscribeProgress("t-1", {
        onEvent: vi.fn(),
        onOpen,
        onError,
      });
      FakeEventSource.instances[0].emitOpen();
      FakeEventSource.instances[0].emitError();
      expect(onOpen).toHaveBeenCalled();
      expect(onError).toHaveBeenCalled();
      close();
    });
  });

  describe("subscribeTasksProgress", () => {
    it("用 ids 拼接 URL", () => {
      const close = subscribeTasksProgress(["a,b", "c"], { onEvent: vi.fn() });
      expect(FakeEventSource.instances[0].url).toBe(
        "http://test/api/v1/tasks/progress?ids=a%2Cb,c",
      );
      close();
    });
  });

  it("EventSource 未定义时返回空清理函数（SSR 安全）", () => {
    vi.unstubAllGlobals(); // 移除 EventSource
    const close = subscribeProgress("t-1", { onEvent: vi.fn() });
    expect(FakeEventSource.instances).toHaveLength(0);
    expect(() => close()).not.toThrow();
  });
});
