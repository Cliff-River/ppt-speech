"use client";

import { useTranslations } from "next-intl";
import type { Voice } from "@/lib/types/voice";
import type { UseVoicesListResult } from "@/lib/hooks/useVoicesList";
import RecentVoices, { type RecentVoiceItem } from "./RecentVoices";
import VoiceFilters from "./VoiceFilters";
import VoiceList from "./VoiceList";

interface VoicePickerProps {
  source: { voices: Voice[]; loading: boolean; error: string | null };
  list: UseVoicesListResult;
  selectedVoice: string | null;
  defaultVoice: string | null;
  onSelect: (shortName: string) => void;
  recentItems: RecentVoiceItem[];
}

/**
 * 语音选择器：最近使用快捷入口 + 多条件筛选 + 语音列表。
 * 数据与筛选状态由父组件（CreateTaskPage）通过 hooks 注入。
 */
export default function VoicePicker({
  source,
  list,
  selectedVoice,
  defaultVoice,
  onSelect,
  recentItems,
}: VoicePickerProps) {
  const t = useTranslations("voice");

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-foreground">{t("section")}</h2>
        <p className="text-sm text-default-500">{t("selectPlaceholder")}</p>
      </div>

      {recentItems.length > 0 ? (
        <RecentVoices items={recentItems} selected={selectedVoice} onSelect={onSelect} />
      ) : null}

      <VoiceFilters
        filters={list.filters}
        options={list.availableOptions}
        onChange={list.setFilters}
        onReset={list.resetFilters}
      />

      <VoiceList
        voices={list.filteredVoices}
        selectedVoice={selectedVoice}
        defaultVoice={defaultVoice}
        onSelect={onSelect}
        loading={source.loading}
        error={source.error}
      />
    </section>
  );
}
