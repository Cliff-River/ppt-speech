"use client";

import { useTranslations } from "next-intl";
import {
  Accordion,
  Input,
  Label,
  Slider,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
} from "@heroui/react";
import {
  AUTO_ADVANCE_DELAY_MAX,
  AUTO_ADVANCE_DELAY_MIN,
  AUTO_ADVANCE_DELAY_STEP,
  SPEECH_RATE_PRESETS,
} from "@/lib/constants/createTask";

interface AdvancedOptionsProps {
  speechRate: string;
  onSpeechRateChange: (value: string) => void;
  autoAdvance: boolean;
  onAutoAdvanceChange: (value: boolean) => void;
  autoAdvanceDelay: number;
  onAutoAdvanceDelayChange: (value: number) => void;
  rateInvalid: boolean;
  disabled?: boolean;
}

/**
 * 高级选项（默认折叠）：语速预设分段 + 自定义输入、自动翻页开关、翻页停留秒数滑块。
 */
export default function AdvancedOptions({
  speechRate,
  onSpeechRateChange,
  autoAdvance,
  onAutoAdvanceChange,
  autoAdvanceDelay,
  onAutoAdvanceDelayChange,
  rateInvalid,
  disabled,
}: AdvancedOptionsProps) {
  const t = useTranslations("options");

  return (
    <Accordion className="w-full">
      <Accordion.Item key="advanced" className="rounded-xl border border-default-200 px-4">
        <Accordion.Heading>
          <Accordion.Trigger className="py-3 text-left">
            <span className="font-medium text-foreground">{t("advanced")}</span>
            <Accordion.Indicator />
          </Accordion.Trigger>
        </Accordion.Heading>
        <Accordion.Panel>
          <Accordion.Body className="space-y-5 pb-4">
            {/* 语速 */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-foreground">{t("rate")}</span>
                <span className="text-xs text-default-500">{t("rateHint")}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <ToggleButtonGroup
                  selectionMode="single"
                  selectedKeys={new Set(
                    SPEECH_RATE_PRESETS.includes(speechRate as (typeof SPEECH_RATE_PRESETS)[number])
                      ? [speechRate]
                      : [],
                  )}
                  onSelectionChange={(keys) => {
                    const next = [...keys][0];
                    if (next) onSpeechRateChange(String(next));
                  }}
                  isDisabled={disabled}
                  className="flex-wrap"
                >
                  {SPEECH_RATE_PRESETS.map((preset) => (
                    <ToggleButton key={preset} id={preset}>
                      {preset}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
                <Input
                  aria-label={t("rate")}
                  value={speechRate}
                  onChange={(e) => onSpeechRateChange(e.target.value)}
                  aria-invalid={rateInvalid}
                  disabled={disabled}
                  className={rateInvalid ? "w-32 ring-1 ring-danger" : "w-32"}
                  placeholder="+0%"
                />
              </div>
              {rateInvalid ? (
                <p className="text-xs text-danger">{t("invalidRate")}</p>
              ) : null}
            </div>

            {/* 自动翻页 */}
            <div className="space-y-2">
              <Switch
                isSelected={autoAdvance}
                onChange={onAutoAdvanceChange}
                isDisabled={disabled}
              >
                <Switch.Content>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                  <span className="text-sm text-foreground">{t("autoAdvance")}</span>
                </Switch.Content>
              </Switch>
            </div>

            {/* 翻页停留时间 */}
            {autoAdvance ? (
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {t("autoAdvanceDelay")}
                  </span>
                  <span className="text-xs text-default-500">{t("delayHint")}</span>
                </div>
                <Slider
                  value={autoAdvanceDelay}
                  minValue={AUTO_ADVANCE_DELAY_MIN}
                  maxValue={AUTO_ADVANCE_DELAY_MAX}
                  step={AUTO_ADVANCE_DELAY_STEP}
                  isDisabled={disabled}
                  onChange={(value) => {
                    if (typeof value === "number") onAutoAdvanceDelayChange(value);
                  }}
                >
                  <Label />
                  <Slider.Output className="text-sm text-default-600" />
                  <Slider.Track>
                    <Slider.Fill />
                    <Slider.Thumb />
                  </Slider.Track>
                </Slider>
              </div>
            ) : null}
          </Accordion.Body>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}
