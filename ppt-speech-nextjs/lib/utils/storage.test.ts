import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readJSON, removeItem, writeJSON } from "./storage";

describe("storage utils", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("writeJSON 后 readJSON 可解析读回", () => {
    writeJSON("k", { a: 1 });
    expect(readJSON("k", null)).toEqual({ a: 1 });
  });

  it("缺失 key 返回 fallback", () => {
    expect(readJSON("missing", { x: 9 })).toEqual({ x: 9 });
    expect(readJSON("missing", [])).toEqual([]);
  });

  it("非法 JSON 返回 fallback（不抛错）", () => {
    window.localStorage.setItem("bad", "{not json");
    expect(readJSON("bad", "fb")).toBe("fb");
  });

  it("removeItem 删除后 readJSON 返回 fallback", () => {
    writeJSON("k", [1, 2]);
    removeItem("k");
    expect(readJSON("k", [])).toEqual([]);
  });

  it("writeJSON 写入失败时静默不抛", () => {
    const spy = vi
      .spyOn(window.localStorage, "setItem")
      .mockImplementationOnce(() => {
        throw new Error("QuotaExceededError");
      });
    expect(() => writeJSON("k", 1)).not.toThrow();
    expect(spy).toHaveBeenCalled();
  });

  it("removeItem 删除失败时静默不抛", () => {
    const spy = vi
      .spyOn(window.localStorage, "removeItem")
      .mockImplementationOnce(() => {
        throw new Error("denied");
      });
    expect(() => removeItem("k")).not.toThrow();
    expect(spy).toHaveBeenCalled();
  });

  it("localStorage 不可用时安全降级（SSR 分支）", () => {
    const original = window.localStorage;
    Object.defineProperty(window, "localStorage", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    try {
      expect(readJSON("k", "fb")).toBe("fb");
      expect(() => writeJSON("k", 1)).not.toThrow();
      expect(() => removeItem("k")).not.toThrow();
    } finally {
      Object.defineProperty(window, "localStorage", {
        value: original,
        configurable: true,
        writable: true,
      });
    }
  });
});
