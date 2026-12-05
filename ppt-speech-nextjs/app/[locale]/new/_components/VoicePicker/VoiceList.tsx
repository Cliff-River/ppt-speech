"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Chip, Spinner } from "@heroui/react";
import { Check } from "lucide-react";
import type { Voice } from "@/lib/types/voice";
import { VOICE_LIST_PAGE_SIZE } from "@/lib/constants/createTask";
import { isMultilingualVoice } from "@/lib/utils/voiceFilter";

interface VoiceListProps {
  voices: Voice[];
  selectedVoice: string | null;
  onSelect: (shortName: string) => void;
  loading?: boolean;
  error?: string | null;
  defaultVoice?: string | null;
}

/**
 * 语音列表：可滚动、分页加载（避免一次性渲染数百条）；显示选中态与默认语音标记。
 */
export default function VoiceList({
  voices,
  selectedVoice,
  onSelect,
  loading,
  error,
  defaultVoice,
}: VoiceListProps) {
  const t = useTranslations("voice");
  const [visible, setVisible] = useState(VOICE_LIST_PAGE_SIZE);

  // 源列表变化时重置分页（异步调度以避免同步级联渲染）
  useEffect(() => {
    let alive = true;
    queueMicrotask(() => {
      if (alive) setVisible(VOICE_LIST_PAGE_SIZE);
    });
    return () => {
      alive = false;
    };
  }, [voices]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-default-500">
        <Spinner size="sm" />
        <span className="text-sm">{t("loading")}</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger">
        {error}
      </div>
    );
  }

  if (voices.length === 0) {
    return (
      <div className="rounded-xl border border-default-200 bg-content1 p-8 text-center text-sm text-default-500">
        {t("empty")}
      </div>
    );
  }

  const shown = voices.slice(0, visible);

  return (
    <div className="max-h-[420px] space-y-1 overflow-y-auto rounded-xl border border-default-200 p-1 md:max-h-[calc(100vh-16rem)]">
      {shown.map((voice) => {
        const active = selectedVoice === voice.ShortName;
        const isDefault = !!defaultVoice && voice.ShortName === defaultVoice;
        return (
          <button
            key={voice.ShortName}
            type="button"
            onClick={() => onSelect(voice.ShortName)}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
              active
                ? "bg-primary/10 ring-1 ring-primary"
                : "hover:bg-default-100"
            }`}
            aria-pressed={active}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate font-medium text-foreground">{voice.FriendlyName}</p>
                {isDefault ? (
                  <Chip size="sm" variant="soft" color="accent">
                    {t("defaultLabel")}
                  </Chip>
                ) : null}
                {isMultilingualVoice(voice) ? (
                  <Chip size="sm" variant="soft" color="default">
                    {t("multilingualBadge")}
                  </Chip>
                ) : null}
              </div>
              <p className="truncate text-xs text-default-500">
                {voice.Locale} · {voice.Gender}
              </p>
              {voice.VoiceTag.VoicePersonalities.length > 0 ? (
                <div className="mt-1 flex flex-wrap gap-1">
                  {voice.VoiceTag.VoicePersonalities.slice(0, 2).map((p) => (
                    <Chip key={p} size="sm" variant="tertiary" className="text-[10px]">
                      {p}
                    </Chip>
                  ))}
                </div>
              ) : null}
            </div>
            {active ? <Check className="h-4 w-4 shrink-0 text-primary" /> : null}
          </button>
        );
      })}
      {visible < voices.length ? (
        <Button
          variant="tertiary"
          size="sm"
          className="mt-1 w-full"
          onPress={() => setVisible((v) => v + VOICE_LIST_PAGE_SIZE)}
        >
          {t("loadMore")}
        </Button>
      ) : null}
    </div>
  );
}
