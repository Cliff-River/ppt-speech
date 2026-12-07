"use client";

import type { ReactNode } from "react";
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
  /** 试听面板插槽，渲染在筛选面板之前。 */
  preview?: ReactNode;
}

/**
 * 语音选择器：最近使用快捷入口 + 多条件筛选 + 语音列表。
 * 数据与筛选状态由父组件（新建任务页）通过 hooks 注入。
 *
 * 宽屏（≥768px）为左右分栏：左栏 280px 放筛选（≥1024px 吸顶），
 * 右栏放语音列表；窄屏回落到上下堆叠。标题与「最近使用」横跨两栏。
 */
export default function VoicePicker({
  source,
  list,
  selectedVoice,
  defaultVoice,
  onSelect,
  recentItems,
  preview,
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

      {preview ? (
        <div data-testid="voice-preview-slot" className="rounded-xl border border-default-200 p-4">
          {preview}
        </div>
      ) : null}

      <div
        data-testid="voice-split-layout"
        className="grid gap-3 md:grid-cols-[280px_minmax(0,1fr)] md:items-start md:gap-4"
      >
        <div className="space-y-3 lg:sticky lg:top-4 lg:self-start">
          <VoiceFilters
            filters={list.filters}
            options={list.availableOptions}
            onChange={list.setFilters}
            onReset={list.resetFilters}
          />
        </div>

        <div className="min-w-0">
          <VoiceList
            voices={list.filteredVoices}
            selectedVoice={selectedVoice}
            defaultVoice={defaultVoice}
            onSelect={onSelect}
            loading={source.loading}
            error={source.error}
          />
        </div>
      </div>
    </section>
  );
}
