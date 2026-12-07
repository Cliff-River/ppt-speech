"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Label, Spinner, TextArea, TextField } from "@heroui/react";
import { Play, Square, Volume2 } from "lucide-react";
import { previewVoice } from "@/lib/api/voice.api";
import type { Voice } from "@/lib/types/voice";
import {
  getDefaultVoicePreviewText,
  VOICE_PREVIEW_MAX_LENGTH,
} from "@/lib/utils/voicePreview";

interface VoicePreviewProps {
  voice: Voice | null;
  speechRate: string;
  rateInvalid: boolean;
}

export default function VoicePreview({ voice, speechRate, rateInvalid }: VoicePreviewProps) {
  const t = useTranslations("voice.preview");
  const locale = useLocale();
  const [text, setText] = useState(() =>
    getDefaultVoicePreviewText(voice?.Locale ?? locale),
  );
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  /** 已朗读的字符数，按音频播放进度换算，用于移动朗读光标。 */
  const [spokenLength, setSpokenLength] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const frameRef = useRef<number | null>(null);

  const stopFrameLoop = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }, []);

  const stopPlayback = useCallback(() => {
    stopFrameLoop();
    audioRef.current?.pause();
    audioRef.current = null;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, [stopFrameLoop]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      stopPlayback();
    },
    [stopPlayback],
  );

  const handlePreview = async () => {
    if (playing) {
      stopPlayback();
      setPlaying(false);
      setSpokenLength(0);
      return;
    }
    if (!voice || !text.trim() || rateInvalid || loading) return;

    const controller = new AbortController();
    abortRef.current = controller;
    stopPlayback();
    setError(null);
    setLoading(true);

    const previewText = text.trim();
    const result = await previewVoice(
      { text: previewText, voiceName: voice.ShortName, speechRate },
      controller.signal,
    );
    if (controller.signal.aborted) return;

    if (!result.ok) {
      setError(result.error.detail || t("failed"));
      setLoading(false);
      return;
    }

    const objectUrl = URL.createObjectURL(result.data);
    const audio = new Audio(objectUrl);
    objectUrlRef.current = objectUrl;
    audioRef.current = audio;

    // MP3 没有词级时间戳，按播放进度等比映射字符数，得到平滑移动的朗读光标。
    const trackProgress = () => {
      const media = audioRef.current;
      if (!media) return;
      const duration = Number.isFinite(media.duration) ? media.duration : 0;
      if (duration > 0) {
        const ratio = Math.min(1, Math.max(0, media.currentTime / duration));
        setSpokenLength(
          Math.min(previewText.length, Math.floor(ratio * previewText.length)),
        );
      }
      frameRef.current = requestAnimationFrame(trackProgress);
    };

    audio.onended = () => {
      if (controller.signal.aborted) return;
      stopFrameLoop();
      setPlaying(false);
      setSpokenLength(0);
    };
    audio.onerror = () => {
      if (controller.signal.aborted) return;
      stopPlayback();
      setPlaying(false);
      setSpokenLength(0);
      setError(t("playFailed"));
    };

    try {
      await audio.play();
      if (!controller.signal.aborted) {
        setPlaying(true);
        setSpokenLength(0);
        frameRef.current = requestAnimationFrame(trackProgress);
      }
    } catch {
      if (!controller.signal.aborted) {
        stopPlayback();
        setError(t("playFailed"));
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const spokenText = text.trim();
  const spoken = spokenText.slice(0, spokenLength);
  const current = spokenText.slice(spokenLength, spokenLength + 1);
  const pending = spokenText.slice(spokenLength + 1);

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-lg bg-primary/10 p-2 text-primary">
          <Volume2 className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">{t("title")}</h3>
          <p className="text-xs text-default-500">{t("description")}</p>
        </div>
      </div>

      {playing ? (
        // 播放中：文本框灰显为只读面板，已朗读文字变浅，光标跟随当前字移动。
        <div className="space-y-1.5">
          <span className="text-sm font-medium text-foreground">{t("textLabel")}</span>
          <div
            data-testid="preview-karaoke"
            aria-label={t("textLabel")}
            className="min-h-24 w-full whitespace-pre-wrap break-words rounded-lg border border-default-200 bg-default-100 p-3 text-sm leading-6 text-default-400"
          >
            <span data-testid="preview-spoken">{spoken}</span>
            <span
              data-testid="preview-caret"
              aria-hidden="true"
              className="mx-px inline-block h-4 w-0.5 animate-pulse rounded-full bg-primary align-middle"
            />
            <span className="rounded bg-primary/20 text-foreground">{current}</span>
            <span className="text-foreground">{pending}</span>
          </div>
        </div>
      ) : (
        <TextField
          fullWidth
          value={text}
          onChange={(value) => {
            setText(value);
            setError(null);
          }}
          isDisabled={loading}
        >
          <Label>{t("textLabel")}</Label>
          <TextArea
            fullWidth
            rows={3}
            maxLength={VOICE_PREVIEW_MAX_LENGTH}
            placeholder={t("placeholder")}
            className="min-h-24 resize-y"
          />
        </TextField>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 text-xs text-default-500">
          <p className="truncate">
            {voice ? t("currentVoice", { name: voice.FriendlyName }) : t("noVoice")}
          </p>
          <p className="mt-1 tabular-nums">
            {text.length} / {VOICE_PREVIEW_MAX_LENGTH}
          </p>
        </div>
        <Button
          variant="secondary"
          className="shrink-0 sm:min-w-32"
          isPending={loading}
          isDisabled={!voice || !text.trim() || rateInvalid || loading}
          onPress={handlePreview}
        >
          {({ isPending }) =>
            isPending ? (
              <>
                <Spinner color="current" size="sm" />
                {t("loading")}
              </>
            ) : (
              <>
                {playing ? (
                  <Square className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4" aria-hidden="true" />
                )}
                {playing ? t("stop") : t("play")}
              </>
            )
          }
        </Button>
      </div>

      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
