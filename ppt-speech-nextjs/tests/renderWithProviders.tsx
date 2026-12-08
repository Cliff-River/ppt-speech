import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";
import zhMessages from "@/messages/zh.json";
import enMessages from "@/messages/en.json";

const MESSAGES = { zh: zhMessages, en: enMessages } as const;

export type TestLocale = "zh" | "en";

/**
 * 组件测试通用渲染器：注入 next-intl 消息（默认 zh）。
 * HeroUI v3 组件在本项目中无需 HeroUIProvider 即可独立渲染，故此处不包裹。
 */
export function renderWithProviders(
  ui: ReactElement,
  { locale = "zh" }: { locale?: TestLocale } = {},
) {
  const result = render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      {ui}
    </NextIntlClientProvider>,
  );
  return {
    ...result,
    // rerender 会替换整棵渲染树，必须重新包裹 Provider，否则 next-intl context 丢失。
    rerender: (nextUi: ReactElement) =>
      result.rerender(
        <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
          {nextUi}
        </NextIntlClientProvider>,
      ),
  };
}
