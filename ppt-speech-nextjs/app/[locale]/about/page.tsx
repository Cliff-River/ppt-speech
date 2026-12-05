import { useTranslations } from "next-intl";
import { Code2, ExternalLink, Play } from "lucide-react";
import { Link } from "@/i18n/navigation";

const PRIMARY_LINK =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";
const SECONDARY_LINK =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-default-200 bg-content1 px-6 text-sm font-semibold text-foreground transition-colors hover:bg-default-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";

const GITHUB_URL = "https://github.com";

/** 关于页：项目定位、核心功能、使用流程、技术栈与数据说明（静态文案）。 */
export default function AboutPage() {
  const t = useTranslations("about");
  const features = t.raw("sections.features.items") as string[];
  const flow = t.raw("sections.flow.items") as string[];

  return (
    <article className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-3">
        <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {t("hero.title")}
        </h2>
        <p className="text-sm font-medium text-default-500">MIT License</p>
        <p className="text-default-600">{t("hero.description")}</p>
        <div className="flex flex-wrap gap-3 pt-1">
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className={PRIMARY_LINK}>
            <Code2 className="h-4 w-4" aria-hidden="true" />
            {t("cta.source")}
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <Link href="/new" className={SECONDARY_LINK}>
            <Play className="h-4 w-4" aria-hidden="true" />
            {t("cta.start")}
          </Link>
        </div>
      </header>

      <div className="space-y-8 border-t border-default-200 pt-8">
        <section>
          <h2 className="text-lg font-semibold text-foreground">
            {t("sections.problem.title")}
          </h2>
          <p className="mt-2 text-sm leading-6 text-default-600">
            {t("sections.problem.body")}
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">
            {t("sections.features.title")}
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {features.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-sm leading-6 text-default-600"
              >
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                  aria-hidden="true"
                />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">
            {t("sections.flow.title")}
          </h2>
          <ol className="mt-3 space-y-2">
            {flow.map((item, index) => (
              <li key={item} className="flex items-center gap-3 text-sm text-default-600">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {index + 1}
                </span>
                {item}
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">
            {t("sections.stack.title")}
          </h2>
          <p className="mt-2 text-sm leading-6 text-default-600">
            {t("sections.stack.body")}
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">
            {t("sections.privacy.title")}
          </h2>
          <p className="mt-2 text-sm leading-6 text-default-600">
            {t("sections.privacy.body")}
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">
            {t("sections.license.title")}
          </h2>
          <p className="mt-2 text-sm leading-6 text-default-600">
            {t("sections.license.body")}
          </p>
        </section>
      </div>
    </article>
  );
}
