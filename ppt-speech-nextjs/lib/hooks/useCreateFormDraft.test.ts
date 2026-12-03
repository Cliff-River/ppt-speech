import { beforeEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useCreateFormDraft } from "./useCreateFormDraft";

const KEY = "ppt_speech_create_draft";

describe("useCreateFormDraft", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("初始读取已有草稿", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify({ voice_name: "x", speech_rate: "-10%" }),
    );
    const { result } = renderHook(() => useCreateFormDraft());
    expect(result.current.draft).toEqual({
      voice_name: "x",
      speech_rate: "-10%",
    });
  });

  it("save 更新 state 并持久化；clear 清除", () => {
    const { result } = renderHook(() => useCreateFormDraft());
    expect(result.current.draft).toBeNull();
    const draft = {
      voice_name: "zh-CN-Xiaoxiao",
      speech_rate: "+0%",
      auto_advance: true,
      auto_advance_delay: 4,
    };
    act(() => result.current.save(draft));
    expect(result.current.draft).toEqual(draft);
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual(draft);
    act(() => result.current.clear());
    expect(result.current.draft).toBeNull();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });
});
