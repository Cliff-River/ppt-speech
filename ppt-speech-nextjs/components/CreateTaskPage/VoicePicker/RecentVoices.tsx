"use client";

import { useTranslations } from "next-intl";
import { Chip } from "@heroui/react";

export interface RecentVoiceItem {
  shortName: string;
  label: string;
}

interface RecentVoicesProps {
  items: RecentVoiceItem[];
  selected: string | null;
  onSelect: (shortName: string) => void;
}

/**
 * 最近使用的语音快捷选择（横向滚动芯片列表）。无记录时不渲染。
 */
export default function RecentVoices({ items, selected, onSelect }: RecentVoicesProps) {
  const t = useTranslations("voice");

  if (items.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium uppercase tracking-wide text-default-500">
        {t("quick.title")}
      </p>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {items.map((item) => {
          const active = selected === item.shortName;
          return (
            <Chip
              key={item.shortName}
              variant={active ? "primary" : "tertiary"}
              color={active ? "accent" : "default"}
              onClick={() => onSelect(item.shortName)}
              className="cursor-pointer shrink-0"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(item.shortName);
                }
              }}
            >
              {item.label}
            </Chip>
          );
        })}
      </div>
    </div>
  );
}
