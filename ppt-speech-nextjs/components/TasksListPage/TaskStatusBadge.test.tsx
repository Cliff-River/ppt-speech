import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import TaskStatusBadge from "@/components/TasksListPage/TaskStatusBadge";
import type { TaskStatus } from "@/lib/types/task";

const CASES: { status: TaskStatus; label: string }[] = [
  { status: "PENDING", label: "排队中" },
  { status: "PROCESSING", label: "处理中" },
  { status: "COMPLETED", label: "已完成" },
  { status: "FAILED", label: "失败" },
];

describe("TaskStatusBadge", () => {
  it.each(CASES)("status=$status 渲染 $label", ({ status, label }) => {
    renderWithProviders(<TaskStatusBadge status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
