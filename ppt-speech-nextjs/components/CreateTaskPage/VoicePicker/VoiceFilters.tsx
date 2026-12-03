"use client";

import { useTranslations } from "next-intl";
import { Button, Input, ListBox, Select } from "@heroui/react";
import { RotateCcw } from "lucide-react";
import type { VoiceFilters } from "@/lib/types/voice";
import type { VoiceFilterOptions } from "@/lib/utils/voiceFilter";

interface VoiceFiltersProps {
  filters: VoiceFilters;
  options: VoiceFilterOptions;
  onChange: (patch: Partial<VoiceFilters>) => void;
  onReset: () => void;
}

interface FilterSelectProps {
  label: string;
  value: string | null;
  options: string[];
  allLabel: string;
  onChange: (value: string | null) => void;
}

function FilterSelect({ label, value, options, allLabel, onChange }: FilterSelectProps) {
  return (
    <Select
      aria-label={label}
      value={value ?? undefined}
      onChange={(v) => onChange(v ? String(v) : null)}
      className="min-w-0"
    >
      <Select.Trigger className="h-10">
        <Select.Value>{value ?? allLabel}</Select.Value>
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover className="max-h-72 overflow-auto">
        <ListBox>
          <ListBox.Item key="__all__" id="" textValue={allLabel} className="text-default-500">
            {allLabel}
          </ListBox.Item>
          {options.map((option) => (
            <ListBox.Item key={option} id={option} textValue={option}>
              {option}
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

/**
 * 语音筛选区：关键字搜索 + 性别 / 语言 / 区域 / 风格 四个下拉 + 重置按钮。
 */
export default function VoiceFilters({
  filters,
  options,
  onChange,
  onReset,
}: VoiceFiltersProps) {
  const t = useTranslations("voice");
  const tCommon = useTranslations("common");
  const allLabel = tCommon("all");

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          aria-label={tCommon("search")}
          value={filters.keyword}
          onChange={(e) => onChange({ keyword: e.target.value })}
          placeholder={tCommon("search")}
          className="flex-1"
        />
        <Button variant="tertiary" onPress={onReset} className="gap-1.5">
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          {t("reset")}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <FilterSelect
          label={t("gender.label")}
          value={filters.gender}
          options={options.genders}
          allLabel={allLabel}
          onChange={(v) => onChange({ gender: v as VoiceFilters["gender"] })}
        />
        <FilterSelect
          label={t("language.label")}
          value={filters.language}
          options={options.languages}
          allLabel={allLabel}
          onChange={(v) => onChange({ language: v })}
        />
        <FilterSelect
          label={t("region.label")}
          value={filters.locale}
          options={options.locales}
          allLabel={allLabel}
          onChange={(v) => onChange({ locale: v })}
        />
        <FilterSelect
          label={t("style.label")}
          value={filters.personality}
          options={options.personalities}
          allLabel={allLabel}
          onChange={(v) => onChange({ personality: v })}
        />
      </div>
    </div>
  );
}
