import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { triggerBlobDownload } from "./download";

describe("triggerBlobDownload", () => {
  const createObjectURL = vi.fn(() => "blob:preview");
  const revokeObjectURL = vi.fn();

  let capturedAnchor: HTMLAnchorElement | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    capturedAnchor = null;
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL,
    });
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    // click 执行时锚点尚未被移除，从 DOM 取回以断言 download/href。
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
      capturedAnchor = document.querySelector("a");
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("用指定文件名触发下载，并在 1s 后回收 object URL", () => {
    const blob = new Blob(["mp3"], { type: "audio/mpeg" });
    triggerBlobDownload(blob, "preview-zh-CN-XiaoxiaoNeural-20260101.mp3");

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(capturedAnchor?.download).toBe(
      "preview-zh-CN-XiaoxiaoNeural-20260101.mp3",
    );
    expect(capturedAnchor?.href).toContain("blob:preview");
    // click 执行后锚点已从 DOM 移除
    expect(document.querySelector("a")).toBeNull();

    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:preview");
  });
});
