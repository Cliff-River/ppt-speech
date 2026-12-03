import { describe, expect, it } from "vitest";
import {
  STAGE_LABEL_KEY,
  STATUS_LABEL_KEY,
  formatDateTime,
  formatEta,
  statusColor,
} from "@/lib/utils/taskMeta";
import type { TaskStage, TaskStatus } from "@/lib/types/task";

describe("statusColor", () => {
  it("映射各状态到 Chip color", () => {
    expect(statusColor("COMPLETED")).toBe("success");
    expect(statusColor("FAILED")).toBe("danger");
    expect(statusColor("PROCESSING")).toBe("accent");
    expect(statusColor("PENDING")).toBe("default");
  });
});

describe("STATUS_LABEL_KEY / STAGE_LABEL_KEY", () => {
  const ALL_STATUSES: TaskStatus[] = ["PENDING", "PROCESSING", "COMPLETED", "FAILED"];
  const ALL_STAGES: TaskStage[] = [
    "VALIDATING",
    "READING_NOTES",
    "SYNTHESIZING",
    "EMBEDDING",
    "SETTING_TRANSITION",
    "SAVING",
    "COMPLETED",
    "FAILED",
  ];

  it("覆盖全部状态", () => {
    ALL_STATUSES.forEach((s) => {
      expect(STATUS_LABEL_KEY[s]).toBeTruthy();
      expect(STATUS_LABEL_KEY[s].startsWith("task.status.")).toBe(true);
    });
  });

  it("覆盖全部阶段，且指向 progress.stages.* 命名空间", () => {
    ALL_STAGES.forEach((s) => {
      expect(STAGE_LABEL_KEY[s]).toBeTruthy();
      expect(STAGE_LABEL_KEY[s].startsWith("progress.stages.")).toBe(true);
    });
  });
});

describe("formatEta", () => {
  it("非法值返回空串", () => {
    expect(formatEta(null)).toBe("");
    expect(formatEta(-1)).toBe("");
    expect(formatEta(NaN)).toBe("");
  });

  it("小于 60 秒按秒格式化", () => {
    const out = formatEta(12, "en");
    expect(out).toContain("12");
    expect(out).toMatch(/second/i);
  });

  it("大于 60 秒拆分时分", () => {
    const out = formatEta(80, "en");
    expect(out).toContain("20");
    expect(out).toMatch(/minute/i);
    expect(out).toMatch(/second/i);
  });

  it("整分钟不显示秒", () => {
    const out = formatEta(120, "en");
    expect(out).toMatch(/minute/i);
    expect(out).not.toMatch(/in 0 second/i);
  });
});

describe("formatDateTime", () => {
  it("合法时间戳返回非空本地字符串", () => {
    expect(formatDateTime(1_700_000_000).length).toBeGreaterThan(0);
  });

  it("非法时间戳返回空串", () => {
    expect(formatDateTime(NaN)).toBe("");
    expect(formatDateTime(Infinity)).toBe("");
  });
});
