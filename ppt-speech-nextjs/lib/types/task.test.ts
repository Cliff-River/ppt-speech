import { describe, expect, it } from "vitest";
import { isTerminalStatus, TERMINAL_STATUSES } from "./task";

describe("task types", () => {
  it("COMPLETED / FAILED 为终态", () => {
    expect(isTerminalStatus("COMPLETED")).toBe(true);
    expect(isTerminalStatus("FAILED")).toBe(true);
  });

  it("PENDING / PROCESSING 非终态", () => {
    expect(isTerminalStatus("PENDING")).toBe(false);
    expect(isTerminalStatus("PROCESSING")).toBe(false);
  });

  it("null / undefined / 空串非终态", () => {
    expect(isTerminalStatus(null)).toBe(false);
    expect(isTerminalStatus(undefined)).toBe(false);
    expect(isTerminalStatus("")).toBe(false);
  });

  it("TERMINAL_STATUSES 仅含两个终态", () => {
    expect(TERMINAL_STATUSES.size).toBe(2);
    expect([...TERMINAL_STATUSES]).toEqual(
      expect.arrayContaining(["COMPLETED", "FAILED"]),
    );
  });
});
