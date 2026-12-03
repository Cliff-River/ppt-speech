"use client";

import { useCallback, useState } from "react";
import { readJSON, writeJSON } from "@/lib/utils/storage";

const RECENT_VOICES_KEY = "ppt_speech_recent_voices";
const MAX_RECENT = 5;

function sanitize(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string");
}

/**
 * 最近使用的语音（ShortName）列表，localStorage 持久化，最多 5 条，最新在前。
 *
 * 供新建任务页语音选择器优先展示常用语音。
 */
export function useRecentVoices() {
  const [voices, setVoices] = useState<string[]>(() =>
    sanitize(readJSON<string[]>(RECENT_VOICES_KEY, [])),
  );

  const add = useCallback((shortName: string) => {
    if (!shortName) return;
    setVoices((prev) => {
      const next = [shortName, ...prev.filter((v) => v !== shortName)].slice(
        0,
        MAX_RECENT,
      );
      writeJSON(RECENT_VOICES_KEY, next);
      return next;
    });
  }, []);

  return { voices, add };
}
