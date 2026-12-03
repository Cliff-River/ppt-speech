import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useTheme } from "./useTheme";
import { useTheme as useHeroUITheme } from "@heroui/react";

vi.mock("@heroui/react", () => ({
  useTheme: vi.fn(),
}));

describe("useTheme", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function setup(theme: string, resolvedTheme: string | undefined) {
    const setTheme = vi.fn();
    vi.mocked(useHeroUITheme).mockReturnValue({
      theme,
      resolvedTheme,
      setTheme,
    } as ReturnType<typeof useHeroUITheme>);
    const { result } = renderHook(() => useTheme());
    return { result, setTheme };
  }

  it("resolvedTheme 为 dark 时 toggle 切到 light", () => {
    const { result, setTheme } = setup("dark", "dark");
    act(() => result.current.toggle());
    expect(setTheme).toHaveBeenCalledWith("light");
  });

  it("resolvedTheme 为 light 时 toggle 切到 dark", () => {
    const { result, setTheme } = setup("light", "light");
    act(() => result.current.toggle());
    expect(setTheme).toHaveBeenCalledWith("dark");
  });

  it("resolvedTheme 未定义时按 theme 判断（system → dark）", () => {
    const { result, setTheme } = setup("system", undefined);
    act(() => result.current.toggle());
    expect(setTheme).toHaveBeenCalledWith("dark");
  });
});
