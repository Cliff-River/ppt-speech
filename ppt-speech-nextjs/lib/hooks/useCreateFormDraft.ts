"use client";

import { useCallback, useState } from "react";
import { readJSON, removeItem, writeJSON } from "@/lib/utils/storage";

const CREATE_DRAFT_KEY = "ppt_speech_create_draft";

/** 新建任务页的草稿配置（语音/语速/翻页选项），用于失败重试预填与刷新不丢。 */
export interface CreateFormDraft {
  voice_name?: string;
  speech_rate?: string;
  auto_advance?: boolean;
  auto_advance_delay?: number;
}

/**
 * 新建任务页草稿持久化（localStorage `ppt_speech_create_draft`）。
 *
 * 提交成功后应 clear；失败重试时由详情页把快照创建参数 save 进来，新建页读取预填。
 */
export function useCreateFormDraft() {
  const [draft, setDraft] = useState<CreateFormDraft | null>(() =>
    readJSON<CreateFormDraft | null>(CREATE_DRAFT_KEY, null),
  );

  const save = useCallback((next: CreateFormDraft) => {
    setDraft(next);
    writeJSON(CREATE_DRAFT_KEY, next);
  }, []);

  const clear = useCallback(() => {
    setDraft(null);
    removeItem(CREATE_DRAFT_KEY);
  }, []);

  return { draft, save, clear };
}
