"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button, Spinner, toast, useIsHydrated } from "@heroui/react";
import FileUpload from "./_components/FileUpload";
import VoicePicker from "./_components/VoicePicker";
import AdvancedOptions from "./_components/AdvancedOptions";
import VoicePreview from "./_components/VoicePreview";
import { useVoiceSource } from "@/lib/hooks/useVoiceSource";
import { useVoicesList } from "@/lib/hooks/useVoicesList";
import { useRecentVoices } from "@/lib/hooks/useRecentVoices";
import { useCreateTask } from "@/lib/hooks/useCreateTask";
import { useCreateFormDraft } from "@/lib/hooks/useCreateFormDraft";
import type { CreateFormDraft } from "@/lib/hooks/useCreateFormDraft";
import {
  DEFAULT_AUTO_ADVANCE,
  DEFAULT_AUTO_ADVANCE_DELAY,
  DEFAULT_SPEECH_RATE,
  isValidSpeechRate,
  validatePptxFile,
} from "@/lib/constants/createTask";

const DEFAULT_VOICE = "zh-CN-XiaoxiaoNeural";

/**
 * 新建任务页：上传文件 → 选语音（筛选/最近/列表）→ 高级选项 → 提交 → 跳转详情。
 * 配置变更会写入草稿（localStorage），失败重试时回填。
 */
export default function NewTaskPage() {
  const t = useTranslations();
  const router = useRouter();
  const isHydrated = useIsHydrated();

  const { draft, save: saveDraft, clear: clearDraft } = useCreateFormDraft();

  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [selectedVoice, setSelectedVoice] = useState<string | null>(
    draft?.voice_name ?? null,
  );
  const [speechRate, setSpeechRate] = useState<string>(
    draft?.speech_rate ?? DEFAULT_SPEECH_RATE,
  );
  const [autoAdvance, setAutoAdvance] = useState<boolean>(
    draft?.auto_advance ?? DEFAULT_AUTO_ADVANCE,
  );
  const [autoAdvanceDelay, setAutoAdvanceDelay] = useState<number>(
    draft?.auto_advance_delay ?? DEFAULT_AUTO_ADVANCE_DELAY,
  );

  const source = useVoiceSource();
  const list = useVoicesList(source.voices);
  const recent = useRecentVoices();
  const create = useCreateTask();
  const selectedVoiceInfo =
    source.voices.find((voice) => voice.ShortName === selectedVoice) ?? null;

  // 默认语音：优先 zh-CN-XiaoxiaoNeural，否则取列表第一条
  const defaultVoice = useMemo(() => {
    if (source.voices.length === 0) return null;
    return (
      source.voices.find((v) => v.ShortName === DEFAULT_VOICE)?.ShortName ??
      source.voices[0].ShortName
    );
  }, [source.voices]);

  // 最近使用语音的展示项（用 FriendlyName，找不到则回退 shortName）
  const recentItems = useMemo(
    () =>
      recent.voices.map((shortName) => {
        const voice = source.voices.find((v) => v.ShortName === shortName);
        return { shortName, label: voice?.FriendlyName ?? shortName };
      }),
    [recent.voices, source.voices],
  );

  const rateInvalid = useMemo(
    () => speechRate.length > 0 && !isValidSpeechRate(speechRate),
    [speechRate],
  );

  const canSubmit =
    !!file && !!selectedVoice && isValidSpeechRate(speechRate) && !create.submitting;

  // 语音列表加载完成后，若无有效选择则自动选默认语音
  useEffect(() => {
    if (source.voices.length === 0) return;
    const exists =
      selectedVoice != null && source.voices.some((v) => v.ShortName === selectedVoice);
    if (exists || !defaultVoice) return;
    let alive = true;
    queueMicrotask(() => {
      if (alive) setSelectedVoice(defaultVoice);
    });
    return () => {
      alive = false;
    };
  }, [source.voices, selectedVoice, defaultVoice]);

  // 配置变更持久化到草稿（失败重试可回填）
  useEffect(() => {
    let alive = true;
    queueMicrotask(() => {
      if (!alive) return;
      const next: CreateFormDraft = {
        voice_name: selectedVoice ?? undefined,
        speech_rate: speechRate,
        auto_advance: autoAdvance,
        auto_advance_delay: autoAdvanceDelay,
      };
      saveDraft(next);
    });
    return () => {
      alive = false;
    };
  }, [selectedVoice, speechRate, autoAdvance, autoAdvanceDelay, saveDraft]);

  const handleFile = (next: File) => {
    const errorKey = validatePptxFile(next);
    if (errorKey) {
      setFile(null);
      setFileError(t(`upload.errors.${errorKey}`));
      return;
    }
    setFile(next);
    setFileError(null);
  };

  const handleClearFile = () => {
    setFile(null);
    setFileError(null);
  };

  const handleSubmit = async () => {
    if (!file) {
      setFileError(t("upload.errors.empty"));
      return;
    }
    if (!selectedVoice) {
      toast.danger(t("voice.selectHint"));
      return;
    }
    if (!isValidSpeechRate(speechRate)) return;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("voice_name", selectedVoice);
    formData.append("speech_rate", speechRate);
    formData.append("auto_advance", String(autoAdvance));
    formData.append("auto_advance_delay", String(autoAdvanceDelay));

    const res = await create.submit(formData);
    if (res) {
      recent.add(selectedVoice);
      clearDraft();
      router.push(`/tasks/${res.task_id}`);
    } else {
      toast.danger(create.error ?? t("error.submitFailed"));
    }
  };

  // 草稿与「最近使用语音」都来自 localStorage，服务端渲染时为空、客户端首次渲染时有值，
  // 直接渲染必然 hydration 不匹配。用 useIsHydrated 门控：服务端与首次客户端渲染同一壳。
  if (!isHydrated) return <LoadingState />;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="rounded-2xl border border-default-200 bg-content1 p-5">
        <FileUpload
          file={file}
          error={fileError}
          onSelect={handleFile}
          onClear={handleClearFile}
        />
      </section>

      <section className="rounded-2xl border border-default-200 bg-content1 p-5">
        <VoicePicker
          source={{
            voices: source.voices,
            loading: source.loading,
            error: source.error?.detail ?? null,
          }}
          list={list}
          selectedVoice={selectedVoice}
          defaultVoice={defaultVoice}
          onSelect={setSelectedVoice}
          recentItems={recentItems}
        />
        <div className="mt-5 border-t border-default-200 pt-5">
          <VoicePreview
            key={selectedVoice ?? "no-voice"}
            voice={selectedVoiceInfo}
            speechRate={speechRate}
            rateInvalid={rateInvalid}
          />
        </div>
      </section>

      <AdvancedOptions
        speechRate={speechRate}
        onSpeechRateChange={setSpeechRate}
        autoAdvance={autoAdvance}
        onAutoAdvanceChange={setAutoAdvance}
        autoAdvanceDelay={autoAdvanceDelay}
        onAutoAdvanceDelayChange={setAutoAdvanceDelay}
        rateInvalid={rateInvalid}
        disabled={create.submitting}
      />

      <Button
        className="w-full"
        size="lg"
        isPending={create.submitting}
        isDisabled={!canSubmit}
        onPress={handleSubmit}
      >
        {({ isPending }) =>
          isPending ? (
            <>
              <Spinner color="current" size="sm" />
              {t("upload.submitting")}
            </>
          ) : (
            t("upload.submit")
          )
        }
      </Button>
    </div>
  );
}

/** 水合前占位：与任务列表页一致，避免 localStorage 派生内容造成 SSR/CSR 分歧。 */
function LoadingState() {
  const t = useTranslations("voice");
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-default-500">
      <Spinner />
      <p className="text-sm">{t("loading")}</p>
    </div>
  );
}
