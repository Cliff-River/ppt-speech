"use client";

import { useTranslations } from "next-intl";
import { Button, Checkbox, Input, ListBox, Select } from "@heroui/react";
import { RotateCcw } from "lucide-react";
import { LANGUAGE_DISPLAY_NAMES } from "@/lib/constants/voiceFilters";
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
  /** 分隔符（由当前 locale 的 `common.filterTrigger` 模板派生） */
  separator: string;
  onChange: (value: string | null) => void;
  /** 可选：选项与触发器的展示名（值仍为原始选项） */
  formatOption?: (value: string) => string;
}

function FilterSelect({
  label,
  value,
  options,
  allLabel,
  separator,
  onChange,
  formatOption,
}: FilterSelectProps) {
  const display = (option: string) => (formatOption ? formatOption(option) : option);
  const displayValue = value ? display(value) : allLabel;

  return (
    <Select
      aria-label={label}
      value={value ?? ""}
      onChange={(v) => onChange(v ? String(v) : null)}
      className="min-w-0"
    >
      <Select.Trigger className="h-10 min-w-0">
        <Select.Value>
          <span className="text-default-400">{label}</span>
          <span className="text-default-400">{separator}</span>
          <span className={value ? "truncate text-foreground" : "truncate text-default-500"}>
            {displayValue}
          </span>
        </Select.Value>
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover className="max-h-72 overflow-auto">
        <ListBox>
          <ListBox.Item key="__all__" id="" textValue={allLabel} className="text-default-500">
            {allLabel}
          </ListBox.Item>
          {options.map((option) => (
            <ListBox.Item key={option} id={option} textValue={display(option)}>
              {display(option)}
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

const formatLanguage = (code: string) => {
  const name = LANGUAGE_DISPLAY_NAMES[code];
  return name ? `${name} (${code})` : code;
};

/**
 * 语音筛选区：关键字搜索 + 性别 / 语言 / 地区 / 风格 四个下拉 +
 * 「仅多语言」勾选 + 重置按钮。筛选网格始终两列。
 */
export default function VoiceFilters({
  filters,
  options,
  onChange,
  onReset,
}: VoiceFiltersProps) {
  const t = useTranslations("voice");
  const tCommon = useTranslations("common");
  const unlimited = tCommon("unlimited");
  // 用空占位渲染当前 locale 的模板，取出「简体：值」之间的分隔符
  const separator = tCommon("filterTrigger", { label: "", value: "" });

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
        <Button isIconOnly variant="tertiary" onPress={onReset} aria-label={t("reset")}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <FilterSelect
          label={t("gender.label")}
          value={filters.gender}
          options={options.genders}
          allLabel={unlimited}
          separator={separator}
          onChange={(v) => onChange({ gender: v as VoiceFilters["gender"] })}
        />
        <FilterSelect
          label={t("language.label")}
          value={filters.language}
          options={options.languages}
          allLabel={unlimited}
          separator={separator}
          formatOption={formatLanguage}
          onChange={(v) => onChange({ language: v })}
        />
        <FilterSelect
          label={t("region.label")}
          value={filters.region}
          options={options.regions}
          allLabel={unlimited}
          separator={separator}
          onChange={(v) => onChange({ region: v })}
        />
        <FilterSelect
          label={t("style.label")}
          value={filters.personality}
          options={options.personalities}
          allLabel={unlimited}
          separator={separator}
          onChange={(v) => onChange({ personality: v })}
        />

        <Checkbox
          className="col-span-2"
          isSelected={filters.multilingualOnly}
          onChange={(isSelected) => onChange({ multilingualOnly: isSelected })}
        >
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Content>
            <span className="text-sm text-default-600">{t("multilingual")}</span>
          </Checkbox.Content>
        </Checkbox>
      </div>
    </div>
  );
}
