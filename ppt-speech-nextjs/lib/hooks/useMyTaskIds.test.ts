import { beforeEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useMyTaskIds } from "./useMyTaskIds";
import { MY_TASK_IDS_KEY } from "@/lib/utils/taskHistory";

describe("useMyTaskIds", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("初始从 localStorage 读取", () => {
    window.localStorage.setItem(MY_TASK_IDS_KEY, JSON.stringify(["a", "b"]));
    const { result } = renderHook(() => useMyTaskIds());
    expect(result.current.ids).toEqual(["a", "b"]);
  });

  it("add 更新 state 并持久化（最新在前、去重）", () => {
    const { result } = renderHook(() => useMyTaskIds());
    act(() => result.current.add("x"));
    expect(result.current.ids).toEqual(["x"]);
    expect(JSON.parse(window.localStorage.getItem(MY_TASK_IDS_KEY)!)).toEqual([
      "x",
    ]);
    act(() => result.current.add("y"));
    act(() => result.current.add("x")); // 重复不改变顺序
    expect(result.current.ids).toEqual(["y", "x"]);
  });

  it("remove 与 clear", () => {
    const { result } = renderHook(() => useMyTaskIds());
    act(() => {
      result.current.add("a");
      result.current.add("b");
    });
    act(() => result.current.remove("a"));
    expect(result.current.ids).toEqual(["b"]);
    act(() => result.current.clear());
    expect(result.current.ids).toEqual([]);
    expect(window.localStorage.getItem(MY_TASK_IDS_KEY)).toBeNull();
  });

  it("跨标签 storage 事件同步", () => {
    const { result } = renderHook(() => useMyTaskIds());
    act(() => {
      window.localStorage.setItem(MY_TASK_IDS_KEY, JSON.stringify(["z"]));
      window.dispatchEvent(
        new StorageEvent("storage", { key: MY_TASK_IDS_KEY }),
      );
    });
    expect(result.current.ids).toEqual(["z"]);
  });

  it("其它 key 的 storage 事件不影响本列表", () => {
    const { result } = renderHook(() => useMyTaskIds());
    act(() => {
      window.localStorage.setItem("other", "x");
      window.dispatchEvent(new StorageEvent("storage", { key: "other" }));
    });
    expect(result.current.ids).toEqual([]);
  });
});
