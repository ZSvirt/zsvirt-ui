import { toast } from "@zstack/design";
import { PanicFallback } from "@zstack/error-boundary";
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { IntlProvider, useIntl } from "react-intl";

import {
  BUILT_IN_LOCALE_CHOICES,
  useI18nLoader,
  type LocaleCandidates,
} from "../hooks/use-i18n-loader";
import { ZSV_DEFAULT_LOCALE } from "../utils/locale-mode";
import I18nDebugProvider from "./i18n-debug-provider";

declare const __ZSV_LOCALE_BOOTSTRAP_MESSAGES__: Record<
  string,
  Record<string, string>
>;

interface LocaleProviderProps {
  candidates: LocaleCandidates;
  children: ReactNode;
}

interface LocaleChoices {
  locale: string;
  choices: readonly { locale: string; label: string }[];
  refreshCatalog: () => Promise<void>;
  switchLocale: (locale: string) => Promise<boolean>;
}

const LocaleChoicesContext = createContext<LocaleChoices | null>(null);

export function useLocaleChoices(): LocaleChoices {
  const choices = useContext(LocaleChoicesContext);
  if (!choices) throw new Error("Missing ZSvirt LocaleProvider");
  return choices;
}

function LocaleLoadNotice({
  notice,
}: {
  notice: { cause: unknown } | undefined;
}) {
  const intl = useIntl();
  const previousNotice = useRef<typeof notice>(undefined);
  useEffect(() => {
    if (notice && previousNotice.current !== notice) {
      toast({
        title: intl.formatMessage({
          id: "error.module.loading.description",
          defaultMessage: "Module loading failed, please try again later",
        }),
        variant: "destructive",
      });
    }
    previousNotice.current = notice;
  }, [intl, notice]);
  return null;
}

export function LocaleProvider({ candidates, children }: LocaleProviderProps) {
  const {
    active,
    catalog,
    notice,
    refreshCatalog,
    retry,
    startupError,
    switchLocale,
  } = useI18nLoader(candidates);
  const locale = active?.locale;
  const choices = useMemo<LocaleChoices>(
    () => ({
      locale: locale ?? ZSV_DEFAULT_LOCALE,
      choices:
        catalog?.enabled && catalog.packs.length
          ? [
              ...BUILT_IN_LOCALE_CHOICES,
              ...catalog.packs.map(({ locale, label }) => ({ locale, label })),
            ]
          : BUILT_IN_LOCALE_CHOICES,
      refreshCatalog,
      switchLocale,
    }),
    [catalog, locale, refreshCatalog, switchLocale],
  );

  if (!active) {
    if (!startupError) return null;
    const { locale } = startupError;
    const bootstrapMessages = __ZSV_LOCALE_BOOTSTRAP_MESSAGES__[locale];
    return (
      <IntlProvider locale={locale} messages={bootstrapMessages}>
        <PanicFallback
          description={bootstrapMessages["error.module.loading.description"]}
          showBackButton={false}
          onReload={retry}
        />
      </IntlProvider>
    );
  }
  return (
    <LocaleChoicesContext.Provider value={choices}>
      <I18nDebugProvider
        locale={active.locale}
        messages={active.messages}
        englishMessages={active.englishMessages}
      >
        <LocaleLoadNotice notice={notice} />
        {children}
      </I18nDebugProvider>
    </LocaleChoicesContext.Provider>
  );
}
