import { beforeEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useRecentVoices } from "./useRecentVoices";

const KEY = "ppt_speech_recent_voices";

describe("useRecentVoices", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("初始读取 localStorage，损坏值降级为空", () => {
    window.localStorage.setItem(KEY, "not-json");
    const { result } = renderHook(() => useRecentVoices());
    expect(result.current.voices).toEqual([]);
  });

  it("add 最新在前、去重、最多 5 条并持久化", () => {
    const { result } = renderHook(() => useRecentVoices());
    act(() => {
      for (let i = 0; i < 6; i++) result.current.add(`v${i}`);
    });
    expect(result.current.voices).toEqual(["v5", "v4", "v3", "v2", "v1"]);
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual([
      "v5",
      "v4",
      "v3",
      "v2",
      "v1",
    ]);
    act(() => result.current.add("v3")); // 已存在 → 移到最前
    expect(result.current.voices).toEqual(["v3", "v5", "v4", "v2", "v1"]);
  });

  it("add 空串无变化", () => {
    const { result } = renderHook(() => useRecentVoices());
    act(() => result.current.add(""));
    expect(result.current.voices).toEqual([]);
  });
});
