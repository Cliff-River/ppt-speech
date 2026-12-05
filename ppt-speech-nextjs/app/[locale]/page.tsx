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

/** 三点跳动加载占位（替代静态骨架，首屏 hydration 安全）。 */
function LoadingDots({ label }: { label: string }) {
  return (
    <span className="loading-dots" aria-label={label} role="status">
      <span />
      <span />
      <span />
    </span>
  );
}

/** 首页（默认落地页）：Hero + 关键指标 + 空态引导；不做任务操作。 */
export default function HomePage() {
  const t = useTranslations("home");
  const tCommon = useTranslations("common");
  const isHydrated = useIsHydrated();
  const { ids } = useMyTaskIds();
  const { tasks } = useTasksList(ids);
  const { voices, loading: voicesLoading, error: voicesError, refresh } = useVoiceSource();

  const activeCount = tasks.filter((task) => !isTerminalStatus(task.status)).length;
  const multilingualCount = voices.filter(isMultilingualVoice).length;

  // localStorage 与网络数据在首屏不可用：统一渲染加载占位，避免 hydration 不匹配。
  const dots = <LoadingDots label={tCommon("loading")} />;

  const voiceValue = voicesLoading ? dots : voicesError ? "—" : voices.length;
  const multilingualValue = voicesLoading ? dots : voicesError ? "—" : multilingualCount;

  return (
    <div className="relative space-y-12">
      {/* 装饰背景：光斑 + 细网格 */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-112 overflow-hidden">
        <div className="home-blob home-blob--primary" />
        <div className="home-blob home-blob--accent" />
        <div className="home-grid" />
      </div>

      <section className="animate-fade-in-up mx-auto max-w-3xl pt-6 text-center sm:pt-10">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
          {t("badge")}
        </span>
        <h2 className="font-display mt-5 text-4xl font-extrabold tracking-tight text-foreground sm:text-6xl">
          {t.rich("hero.title", {
            em: (chunks) => <span className="text-gradient">{chunks}</span>,
          })}
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-base text-default-600 sm:text-lg">
          {t("hero.description")}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/new" className="btn-primary">
            {t("cta.start")}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href="/about" className="btn-ghost">
            {t("cta.learn")}
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="animate-fade-in-up" style={{ animationDelay: "80ms" }}>
          <StatCard
            icon={ListTodo}
            label={t("stats.total")}
            hint={t("stats.totalHint")}
            href="/tasks"
            value={isHydrated ? ids.length : dots}
          />
        </div>
        <div className="animate-fade-in-up" style={{ animationDelay: "140ms" }}>
          <StatCard
            icon={Loader}
            label={t("stats.active")}
            hint={t("stats.activeHint")}
            value={isHydrated ? activeCount : dots}
          />
        </div>
        <div className="animate-fade-in-up" style={{ animationDelay: "200ms" }}>
          <StatCard
            icon={Mic}
            label={t("stats.voices")}
            hint={t("stats.voicesHint")}
            value={voiceValue}
          />
        </div>
        <div className="animate-fade-in-up" style={{ animationDelay: "260ms" }}>
          <StatCard
            icon={Languages}
            label={t("stats.multilingual")}
            hint={t("stats.multilingualHint")}
            value={multilingualValue}
          />
        </div>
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
          className="stat-card flex animate-fade-in-up items-center justify-between gap-3 text-sm font-medium text-foreground"
          style={{ animationDelay: "320ms" }}
        >
          <span>{t("empty")}</span>
          <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}
