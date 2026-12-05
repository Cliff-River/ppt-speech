"use client";

import { useTranslations } from "next-intl";
import { useIsHydrated } from "@heroui/react";
import { ArrowRight, Languages, ListTodo, Loader, Mic } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useMyTaskIds } from "@/lib/hooks/useMyTaskIds";
import { useTasksList } from "@/lib/hooks/useTasksList";
import { useVoiceSource } from "@/lib/hooks/useVoiceSource";
import { isTerminalStatus } from "@/lib/types/task";
import { isMultilingualVoice } from "@/lib/utils/voiceFilter";
import StatCard from "./_components/StatCard";

const PRIMARY_LINK =
  "inline-flex h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";
const SECONDARY_LINK =
  "inline-flex h-11 items-center justify-center rounded-full border border-default-200 bg-content1 px-6 text-sm font-semibold text-foreground transition-colors hover:bg-default-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";

/** 首页（默认落地页）：项目简介 + 关键指标 + 空态引导；不做任务操作。 */
export default function HomePage() {
  const t = useTranslations("home");
  const tCommon = useTranslations("common");
  const isHydrated = useIsHydrated();
  const { ids } = useMyTaskIds();
  const { tasks } = useTasksList(ids);
  const { voices, loading: voicesLoading, error: voicesError, refresh } = useVoiceSource();

  const activeCount = tasks.filter((task) => !isTerminalStatus(task.status)).length;
  const multilingualCount = voices.filter(isMultilingualVoice).length;

  // localStorage 与网络数据在首屏不可用：统一渲染骨架，避免 hydration 不匹配。
  const skeleton = (
    <span className="inline-block h-7 w-12 animate-pulse rounded-md bg-default-200" />
  );

  const voiceValue = voicesLoading
    ? skeleton
    : voicesError
      ? "—"
      : voices.length;
  const multilingualValue = voicesLoading
    ? skeleton
    : voicesError
      ? "—"
      : multilingualCount;

  return (
    <div className="space-y-8">
      <section className="mx-auto max-w-3xl text-center">
        <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
          {t.rich("hero.title", {
            em: (chunks) => <span className="text-gradient">{chunks}</span>,
          })}
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-default-600">{t("hero.description")}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link href="/new" className={PRIMARY_LINK}>
            {t("cta.start")}
          </Link>
          <Link href="/about" className={SECONDARY_LINK}>
            {t("cta.learn")}
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={ListTodo}
          label={t("stats.total")}
          hint={t("stats.totalHint")}
          href="/tasks"
          value={isHydrated ? ids.length : skeleton}
        />
        <StatCard
          icon={Loader}
          label={t("stats.active")}
          hint={t("stats.activeHint")}
          value={isHydrated ? activeCount : skeleton}
        />
        <StatCard
          icon={Mic}
          label={t("stats.voices")}
          hint={t("stats.voicesHint")}
          value={voiceValue}
        />
        <StatCard
          icon={Languages}
          label={t("stats.multilingual")}
          hint={t("stats.multilingualHint")}
          value={multilingualValue}
        />
      </section>

      {voicesError ? (
        <p className="text-center text-sm text-default-500">
          <button
            type="button"
            onClick={() => void refresh()}
            className="font-medium text-primary hover:underline"
          >
            {tCommon("retry")}
          </button>
        </p>
      ) : null}

      {isHydrated && ids.length === 0 ? (
        <Link
          href="/new"
          className="flex items-center justify-between gap-3 rounded-2xl border border-default-200 bg-content1 px-5 py-4 text-sm font-medium text-foreground transition-colors hover:bg-default-50"
        >
          <span>{t("empty")}</span>
          <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}
