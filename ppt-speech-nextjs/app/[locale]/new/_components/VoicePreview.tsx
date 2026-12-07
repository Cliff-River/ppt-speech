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
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const stopPlayback = useCallback(() => {
    audioRef.current?.pause();
    audioRef.current = null;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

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
      return;
    }
    if (!voice || !text.trim() || rateInvalid || loading) return;

    const controller = new AbortController();
    abortRef.current = controller;
    stopPlayback();
    setError(null);
    setLoading(true);

    const result = await previewVoice(
      { text: text.trim(), voiceName: voice.ShortName, speechRate },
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
    audio.onended = () => {
      if (!controller.signal.aborted) setPlaying(false);
    };
    audio.onerror = () => {
      if (controller.signal.aborted) return;
      stopPlayback();
      setPlaying(false);
      setError(t("playFailed"));
    };

    try {
      await audio.play();
      if (!controller.signal.aborted) setPlaying(true);
    } catch {
      if (!controller.signal.aborted) {
        stopPlayback();
        setError(t("playFailed"));
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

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
