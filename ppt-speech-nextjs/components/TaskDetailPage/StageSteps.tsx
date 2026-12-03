"use client";

import { useTranslations } from "next-intl";
import { Check, Loader2, X } from "lucide-react";
import type { TaskStage, TaskStatus } from "@/lib/types/task";
import { STAGE_LABEL_KEY } from "@/lib/utils/taskMeta";

/** 后端处理流水线阶段（终态 COMPLETED / FAILED 单独处理）。 */
const PIPELINE_STAGES: TaskStage[] = [
  "VALIDATING",
  "READING_NOTES",
  "SYNTHESIZING",
  "EMBEDDING",
  "SETTING_TRANSITION",
  "SAVING",
];

type StepState = "done" | "current" | "failed" | "pending";

function resolveState(
  index: number,
  currentIndex: number,
  status: TaskStatus,
): StepState {
  if (status === "COMPLETED") return "done";
  if (index < currentIndex) return "done";
  if (index === currentIndex) return status === "FAILED" ? "failed" : "current";
  return "pending";
}

const DOT_CLASS: Record<StepState, string> = {
  done: "bg-success text-white",
  current: "bg-accent text-white",
  failed: "bg-danger text-white",
  pending: "bg-default-200 text-default-400",
};

const LABEL_CLASS: Record<StepState, string> = {
  done: "text-foreground",
  current: "font-medium text-foreground",
  failed: "font-medium text-danger",
  pending: "text-default-400",
};

interface StageStepsProps {
  stage: TaskStage;
  status: TaskStatus;
}

/** 处理流水线时间线：已完成 / 当前 / 失败 / 待处理。 */
export default function StageSteps({ stage, status }: StageStepsProps) {
  const t = useTranslations();
  const currentIndex = PIPELINE_STAGES.indexOf(stage);

  return (
    <ol className="ml-1.5 border-l border-default-200 pl-6">
      {PIPELINE_STAGES.map((s, i) => {
        const state = resolveState(i, currentIndex, status);
        return (
          <li key={s} className="relative pb-4 last:pb-0">
            <span
              className={`absolute -left-[27px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full ${DOT_CLASS[state]}`}
            >
              {state === "done" ? (
                <Check className="h-3 w-3" aria-hidden="true" />
              ) : state === "current" ? (
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              ) : state === "failed" ? (
                <X className="h-3 w-3" aria-hidden="true" />
              ) : null}
            </span>
            <p className={`pt-0.5 text-sm ${LABEL_CLASS[state]}`}>
              {t(STAGE_LABEL_KEY[s])}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
