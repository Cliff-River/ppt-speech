import { beforeEach, describe, expect, it } from "vitest";
import {
  addMyTaskId,
  clearMyTaskIds,
  getMyTaskIds,
  MY_TASK_IDS_KEY,
  removeMyTaskId,
} from "./taskHistory";

describe("taskHistory (localStorage)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("初始为空数组", () => {
    expect(getMyTaskIds()).toEqual([]);
  });

  it("addMyTaskId 新增并最新在前，去重", () => {
    expect(addMyTaskId("a")).toEqual(["a"]);
    expect(addMyTaskId("b")).toEqual(["b", "a"]);
    expect(addMyTaskId("a")).toEqual(["b", "a"]); // 已存在不重复、不变序
    expect(getMyTaskIds()).toEqual(["b", "a"]);
  });

  it("addMyTaskId 空串无变化", () => {
    addMyTaskId("a");
    expect(addMyTaskId("")).toEqual(["a"]);
  });

  it("removeMyTaskId 移除指定项", () => {
    addMyTaskId("a");
    addMyTaskId("b");
    expect(removeMyTaskId("a")).toEqual(["b"]);
    expect(getMyTaskIds()).toEqual(["b"]);
  });

  it("clearMyTaskIds 清空", () => {
    addMyTaskId("a");
    clearMyTaskIds();
    expect(getMyTaskIds()).toEqual([]);
    expect(window.localStorage.getItem(MY_TASK_IDS_KEY)).toBeNull();
  });

  it("存储值损坏时 sanitize 返回空数组", () => {
    window.localStorage.setItem(MY_TASK_IDS_KEY, "not-an-array");
    expect(getMyTaskIds()).toEqual([]);

    window.localStorage.setItem(
      MY_TASK_IDS_KEY,
      JSON.stringify(["ok", 123, null, ""]),
    );
    expect(getMyTaskIds()).toEqual(["ok"]);
  });
});
