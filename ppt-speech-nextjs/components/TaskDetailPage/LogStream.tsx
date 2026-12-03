"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";

interface LogStreamProps {
  logs: string[];
}

/** 实时日志流：新日志追加到底部并自动滚动。 */
export default function LogStream({ logs }: LogStreamProps) {
  const t = useTranslations();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [logs]);

  return (
    <div>
      <p className="text-sm font-medium text-foreground">
        {t("taskDetail.logs.title")}
      </p>
      <div
        ref={scrollRef}
        className="mt-2 max-h-64 overflow-auto rounded-xl border border-default-200 bg-default-50 p-3"
      >
        {logs.length === 0 ? (
          <p className="text-sm text-default-400">{t("taskDetail.logs.empty")}</p>
        ) : (
          <ul className="space-y-1 font-mono text-xs leading-relaxed text-default-600">
            {logs.map((line, i) => (
              <li key={i} className="whitespace-pre-wrap break-words">
                {line}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
