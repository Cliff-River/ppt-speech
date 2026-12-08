"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Label, Spinner, TextArea, TextField, Tooltip } from "@heroui/react";
import { Download, Play, Square, Volume2 } from "lucide-react";
import { previewVoice } from "@/lib/api/voice.api";
import type { PreviewWord, Voice } from "@/lib/types/voice";
import { triggerBlobDownload } from "@/lib/utils/download";
import {
  buildPreviewSegments,
  getDefaultVoicePreviewText,
  type PreviewSegment,
  VOICE_PREVIEW_MAX_LENGTH,
} from "@/lib/utils/voicePreview";

interface VoicePreviewProps {
  voice: Voice | null;
  speechRate: string;
  rateInvalid: boolean;
}

interface CachedSpeech {
  /** 合成参数指纹：文本、语音或语速变化即失效。 */
  key: string;
  url: string;
  /** 原始音频 Blob，供「生成并下载」复用，避免重复合成。 */
  blob: Blob;
  words: PreviewWord[];
  durationMs: number;
}

interface ActiveSpeech {
  text: string;
  /** 词片段映射；`null` 表示无词边界，走字符比例降级。 */
  segments: PreviewSegment[] | null;
}

/** 生成下载文件名：preview-{音色名}-{年月日}-{时分秒}.mp3。 */
function buildDownloadFilename(shortName: string): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
    now.getDate(),
  )}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `preview-${shortName}-${stamp}.mp3`;
}

const CARET = (
  <span
    data-testid="preview-caret"
    aria-hidden="true"
    className="mx-px inline-block h-4 w-0.5 animate-pulse rounded-full bg-primary align-middle motion-reduce:animate-none"
  />
);

export default function VoicePreview({ voice, speechRate, rateInvalid }: VoicePreviewProps) {
  const t = useTranslations("voice.preview");
  const locale = useLocale();
  const [text, setText] = useState(() =>
    getDefaultVoicePreviewText(voice?.Locale ?? locale),
  );
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  /** 当前朗读词的下标，`-1` 表示尚未开始。 */
  const [spokenIndex, setSpokenIndex] = useState(-1);
  /** 无词边界时按字符比例推进的已读长度。 */
  const [fallbackLength, setFallbackLength] = useState(0);
  const [activeSpeech, setActiveSpeech] = useState<ActiveSpeech | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<CachedSpeech | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const frameRef = useRef<number | null>(null);
  const wordIndexRef = useRef(-1);
  /** 用户是否手动编辑过试听文本；编辑后切换/加载语音不再覆盖其输入。 */
  const editedRef = useRef(false);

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
  }, [stopFrameLoop]);

  const releaseCache = useCallback(() => {
    if (cacheRef.current) {
      URL.revokeObjectURL(cacheRef.current.url);
      cacheRef.current = null;
    }
  }, []);

  const resetCursor = useCallback(() => {
    stopFrameLoop();
    wordIndexRef.current = -1;
    setSpokenIndex(-1);
    setFallbackLength(0);
  }, [stopFrameLoop]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      stopPlayback();
      releaseCache();
    },
    [releaseCache, stopPlayback],
  );

  /**
   * 首次进入页面时语音列表可能尚未加载完成：`voice` 为 null，
   * 默认文本只能先用 UI 语言生成。等语音信息就绪后，若用户尚未手动编辑，
   * 用所选语音自身语言的默认文案替换，保证试听文本与语音语言一致。
   * 切换语音时父组件通过 `key` 重挂载本组件，文本与编辑标记会一并重置。
   */
  useEffect(() => {
    if (!voice) return;
    let alive = true;
    queueMicrotask(() => {
      if (!alive || editedRef.current) return;
      const defaultText = getDefaultVoicePreviewText(voice.Locale);
      setText((prev) => (prev === defaultText ? prev : defaultText));
    });
    return () => {
      alive = false;
    };
  }, [voice]);

  /** 播放一段已合成的音频，按词时间轴推进高亮。 */
  const playSpeech = useCallback(
    async (speech: CachedSpeech, previewText: string) => {
      const audio = new Audio(speech.url);
      audioRef.current = audio;
      const segments = buildPreviewSegments(previewText, speech.words);
      const total = previewText.length;

      wordIndexRef.current = -1;
      setSpokenIndex(-1);
      setFallbackLength(0);
      setActiveSpeech({ text: previewText, segments });

      /** 按当前媒体时间推进高亮；词索引不变时不触发重渲染。 */
      const sync = () => {
        const media = audioRef.current;
        if (!media) return;
        const positionMs = media.currentTime * 1000;

        if (segments) {
          // 单调指针：只在跨过某个词的 offset 时更新状态。
          let next = wordIndexRef.current;
          while (
            next + 1 < speech.words.length &&
            speech.words[next + 1].offset_ms <= positionMs
          ) {
            next += 1;
          }
          if (next !== wordIndexRef.current) {
            wordIndexRef.current = next;
            setSpokenIndex(next);
          }
        } else {
          const duration =
            Number.isFinite(media.duration) && media.duration > 0
              ? media.duration
              : speech.durationMs / 1000;
          if (duration > 0) {
            const ratio = Math.min(1, Math.max(0, media.currentTime / duration));
            setFallbackLength(Math.min(total, Math.floor(ratio * total)));
          }
        }
      };

      const tick = () => {
        sync();
        frameRef.current = requestAnimationFrame(tick);
      };

      // rAF 提供逐帧平滑，timeupdate 兜底：标签页不可见时 rAF 会被节流，
      // 而媒体时间更新仍按播放进度触发，保证高亮不会停在原地。
      audio.addEventListener("timeupdate", sync);

      audio.onended = () => {
        audio.removeEventListener("timeupdate", sync);
        resetCursor();
        setPlaying(false);
        setActiveSpeech(null);
      };
      audio.onerror = () => {
        audio.removeEventListener("timeupdate", sync);
        stopPlayback();
        resetCursor();
        setPlaying(false);
        setActiveSpeech(null);
        setError(t("playFailed"));
      };

      try {
        await audio.play();
        setPlaying(true);
        sync();
        frameRef.current = requestAnimationFrame(tick);
      } catch {
        audio.removeEventListener("timeupdate", sync);
        stopPlayback();
        resetCursor();
        setActiveSpeech(null);
        setError(t("playFailed"));
      }
    },
    [resetCursor, stopPlayback, t],
  );

  const handlePreview = async () => {
    if (playing) {
      stopPlayback();
      resetCursor();
      setPlaying(false);
      setActiveSpeech(null);
      return;
    }
    if (!voice || !text.trim() || rateInvalid || loading) return;

    const previewText = text.trim();
    const key = `${voice.ShortName}|${speechRate}|${previewText}`;
    const cached = cacheRef.current;
    setError(null);

    if (cached && cached.key === key) {
      // 同一条试听直接复用音频与词表，不重复合成。
      await playSpeech(cached, previewText);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    stopPlayback();
    setLoading(true);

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

    releaseCache();
    const speech: CachedSpeech = {
      key,
      url: URL.createObjectURL(result.data.blob),
      blob: result.data.blob,
      words: result.data.words,
      durationMs: result.data.durationMs,
    };
    cacheRef.current = speech;
    setLoading(false);
    await playSpeech(speech, previewText);
  };

  /** 合成当前文本并下载为 MP3；命中试听缓存时直接复用，不重复请求。 */
  const handleDownload = async () => {
    if (!voice || !text.trim() || rateInvalid || loading || playing || downloading) return;

    const previewText = text.trim();
    const key = `${voice.ShortName}|${speechRate}|${previewText}`;
    const cached = cacheRef.current;
    setError(null);

    if (cached && cached.key === key) {
      triggerBlobDownload(cached.blob, buildDownloadFilename(voice.ShortName));
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setDownloading(true);
    try {
      const result = await previewVoice(
        { text: previewText, voiceName: voice.ShortName, speechRate },
        controller.signal,
      );
      if (controller.signal.aborted) return;

      if (!result.ok) {
        setError(result.error.detail || t("downloadFailed"));
        return;
      }

      releaseCache();
      const speech: CachedSpeech = {
        key,
        url: URL.createObjectURL(result.data.blob),
        blob: result.data.blob,
        words: result.data.words,
        durationMs: result.data.durationMs,
      };
      cacheRef.current = speech;
      triggerBlobDownload(result.data.blob, buildDownloadFilename(voice.ShortName));
    } finally {
      setDownloading(false);
    }
  };

  const activeSegments = activeSpeech?.segments ?? null;
  const spokenText = activeSpeech?.text ?? text.trim();

  // 非词片段归属它前面最近的词，用于决定已读/未读配色。
  const segmentOwners = useMemo(
    () =>
      (activeSegments ?? []).reduce<number[]>((owners, segment) => {
        const previous = owners.length > 0 ? owners[owners.length - 1] : -1;
        owners.push(segment.wordIndex === null ? previous : segment.wordIndex);
        return owners;
      }, []),
    [activeSegments],
  );

  const fallbackSpoken = spokenText.slice(0, fallbackLength);
  const fallbackCurrent = spokenText.slice(fallbackLength, fallbackLength + 1);
  const fallbackPending = spokenText.slice(fallbackLength + 1);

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
        // 播放中：文本框灰显为只读面板，高亮随词时间轴前进。
        <div className="space-y-1.5">
          <span className="text-sm font-medium text-foreground">{t("textLabel")}</span>
          <div
            data-testid="preview-karaoke"
            data-spoken-index={spokenIndex}
            aria-label={t("textLabel")}
            className="min-h-24 w-full whitespace-pre-wrap wrap-break-word rounded-lg border border-default-200 bg-default-100 p-3 text-sm leading-6 text-default-400"
          >
            {activeSegments ? (
              <>
                {spokenIndex === -1 ? CARET : null}
                {activeSegments.map((segment, index) => {
                  const isCurrent =
                    segment.wordIndex !== null && segment.wordIndex === spokenIndex;
                  const isRead =
                    segment.wordIndex === null
                      ? segmentOwners[index] < spokenIndex
                      : segment.wordIndex < spokenIndex;
                  if (isCurrent) {
                    return (
                      <span
                        key={index}
                        data-testid="preview-word-current"
                        className="rounded bg-primary/20 px-0.5 text-foreground"
                      >
                        {CARET}
                        {segment.text}
                      </span>
                    );
                  }
                  return (
                    <span
                      key={index}
                      data-testid={segment.wordIndex === null ? undefined : "preview-word"}
                      className={
                        isRead
                          ? "text-default-400"
                          : segment.wordIndex === null
                            ? undefined
                            : "text-foreground"
                      }
                    >
                      {segment.text}
                    </span>
                  );
                })}
              </>
            ) : (
              <>
                <span data-testid="preview-spoken">{fallbackSpoken}</span>
                {CARET}
                <span className="rounded bg-primary/20 text-foreground">
                  {fallbackCurrent}
                </span>
                <span className="text-foreground">{fallbackPending}</span>
              </>
            )}
          </div>
        </div>
      ) : (
        <TextField
          fullWidth
          value={text}
          onChange={(value) => {
            editedRef.current = true;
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
        <div className="flex shrink-0 gap-2">
          <Button
            variant="secondary"
            className="sm:min-w-28"
            isPending={loading}
            isDisabled={
              !voice || !text.trim() || rateInvalid || loading || downloading
            }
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
          <Tooltip delay={150}>
            <Tooltip.Trigger>
              <Button
                variant="secondary"
                className="sm:min-w-32"
                isPending={downloading}
                isDisabled={
                  !voice || !text.trim() || rateInvalid || loading || playing || downloading
                }
                onPress={handleDownload}
              >
                {({ isPending }) =>
                  isPending ? (
                    <>
                      <Spinner color="current" size="sm" />
                      {t("downloading")}
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" aria-hidden="true" />
                      {t("download")}
                    </>
                  )
                }
              </Button>
            </Tooltip.Trigger>
            <Tooltip.Content placement="top">{t("downloadHint")}</Tooltip.Content>
          </Tooltip>
        </div>
      </div>

      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
