import { platformStore } from "@zstack/zsphere-platform-store";
import {
  getLanguagePackCatalog,
  getLocalePreferenceFromStorage,
  isLanguagePackLocaleKey,
  LANGUAGE_PACK_DELETED_EVENT,
  LANGUAGE_PACK_PUBLISHED_EVENT,
  LanguagePackRequestError,
  setLocaleToStorage,
  type LanguagePackCatalog,
  type PublishedLanguagePack,
} from "@zstack/zsphere-utils";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";

import {
  loadLocaleMessages,
  loadPublishedLocaleMessages,
  preloadOtherLocales,
  type LocaleMessages,
  type PublishedLocaleMessages,
} from "../utils/locale-messages";
import {
  getZsvCompanionLocale,
  getZsvFixedLocale,
  ZSV_DEFAULT_LOCALE,
  ZSV_ENGLISH_LOCALE,
} from "../utils/locale-mode";

export type LocaleCandidates = readonly [
  urlLocale: string,
  savedLocale: string,
  storeLocale: string,
];

interface ActiveMessages {
  locale: string;
  messages: LocaleMessages;
}

interface ActiveCustomerMessages extends ActiveMessages {
  englishMessages: LocaleMessages;
  revision: string;
  templateRevision: string;
}

export type ActiveLocale =
  | ActiveCustomerMessages
  | (ActiveMessages & {
      englishMessages?: never;
      revision?: never;
      templateRevision?: never;
    });

type EnabledCatalog = Extract<LanguagePackCatalog, { enabled: true }>;

export const BUILT_IN_LOCALE_CHOICES = [
  { locale: ZSV_DEFAULT_LOCALE, label: "简体中文" },
  { locale: ZSV_ENGLISH_LOCALE, label: "English" },
] as const;

function isBuiltIn(locale: string) {
  return BUILT_IN_LOCALE_CHOICES.some((choice) => choice.locale === locale);
}

function lookupPack(catalog: LanguagePackCatalog | undefined, locale: string) {
  if (!catalog?.enabled) return;
  const pack = catalog.packs.find((item) => item.locale === locale);
  if (pack) return { pack, templateRevision: catalog.templateRevision };
}

function isSameVersion(
  active: ActiveLocale,
  target: { pack: PublishedLanguagePack; templateRevision: string } | undefined,
) {
  return (
    target !== undefined &&
    active.revision === target.pack.revision &&
    active.templateRevision === target.templateRevision
  );
}

async function loadBuiltIn(locale: string): Promise<ActiveLocale> {
  return { locale, messages: await loadLocaleMessages(locale) };
}

function isStalePackResponse(error: unknown) {
  return (
    error instanceof LanguagePackRequestError &&
    (error.status === 404 || error.status === 409)
  );
}

export function useI18nLoader(candidates: LocaleCandidates) {
  const fixed = getZsvFixedLocale();
  const [urlLocale, savedLocale, storeLocale] = candidates;
  const [active, setActive] = useState<ActiveLocale>();
  const [catalog, setCatalog] = useState<LanguagePackCatalog>();
  const [attempt, retry] = useReducer((value: number) => value + 1, 0);
  const [startupError, setStartupError] = useState<{
    locale: string;
    cause: unknown;
  }>();
  const [notice, setNotice] = useState<{ cause: unknown }>();
  const activeRef = useRef<ActiveLocale>(undefined);
  const catalogRef = useRef<LanguagePackCatalog>(undefined);
  const mounted = useRef(false);
  const intent = useRef(0);
  const switching = useRef(false);
  const catalogReadId = useRef(0);
  const refreshId = useRef(0);

  const commit = useCallback((next: ActiveLocale, save: boolean) => {
    if (save) setLocaleToStorage(next.locale);
    const companion = getZsvCompanionLocale(next.locale);
    const previous = activeRef.current;
    if (!previous || companion !== getZsvCompanionLocale(previous.locale)) {
      try {
        window.localStorage.setItem("LOCALE", companion.slice(0, 2));
      } catch (error) {
        console.warn("Could not save the ZMigrate language:", error);
      }
    }
    if (platformStore.getState().locale !== next.locale) {
      platformStore.setState({ locale: next.locale });
    }
    activeRef.current = next;
    setActive(next);
  }, []);

  const readCatalog = useCallback(async () => {
    const read = ++catalogReadId.current;
    const next = await getLanguagePackCatalog();
    if (mounted.current && read === catalogReadId.current) {
      catalogRef.current = next;
      setCatalog(next);
      const current = activeRef.current;
      if (current?.revision && !lookupPack(next, current.locale)) {
        setNotice(undefined);
        commit(
          { locale: ZSV_ENGLISH_LOCALE, messages: current.englishMessages },
          getLocalePreferenceFromStorage("") === current.locale,
        );
      }
    }
    return next;
  }, [commit]);

  const loadCustomer = useCallback(
    async (
      locale: string,
      initialCatalog: EnabledCatalog,
      isCurrent: () => boolean,
    ): Promise<ActiveCustomerMessages | undefined> => {
      let currentCatalog: LanguagePackCatalog = initialCatalog;
      for (let attempt = 0; attempt < 2; attempt++) {
        const target = lookupPack(currentCatalog, locale);
        if (!target) throw new LanguagePackRequestError(404, "PACK_NOT_FOUND");
        const { pack, templateRevision } = target;
        let dictionary: PublishedLocaleMessages;
        try {
          dictionary = await loadPublishedLocaleMessages(
            pack,
            templateRevision,
          );
        } catch (error) {
          if (!isCurrent()) return;
          if (attempt !== 0 || !isStalePackResponse(error)) throw error;
          currentCatalog = await readCatalog();
          if (!isCurrent()) return;
          continue;
        }
        if (!isCurrent()) return;
        const next = {
          locale,
          messages: dictionary.overrides,
          englishMessages: dictionary.englishMessages,
          revision: pack.revision,
          templateRevision,
        };
        if (isSameVersion(next, lookupPack(catalogRef.current, locale)))
          return next;
        if (!catalogRef.current?.enabled) break;
        currentCatalog = catalogRef.current;
      }
      throw new LanguagePackRequestError(409, "REVISION_CONFLICT");
    },
    [readCatalog],
  );

  const refreshCatalog = useCallback(async () => {
    if (fixed) return;
    const request = ++refreshId.current;
    const selection = intent.current;
    try {
      await readCatalog();
    } catch (error) {
      if (mounted.current && request === refreshId.current) {
        console.error("Language pack catalog refresh failed:", error);
      }
      return;
    }
    const current = catalogRef.current;
    const previous = activeRef.current;
    const isCurrent = () =>
      mounted.current &&
      request === refreshId.current &&
      selection === intent.current &&
      !switching.current &&
      activeRef.current === previous;
    if (
      !isCurrent() ||
      !previous?.revision ||
      !current?.enabled ||
      isSameVersion(previous, lookupPack(current, previous.locale))
    )
      return;
    try {
      const next = await loadCustomer(previous.locale, current, isCurrent);
      if (
        next &&
        isCurrent() &&
        isSameVersion(next, lookupPack(catalogRef.current, next.locale))
      ) {
        setNotice(undefined);
        commit(next, false);
      }
    } catch (cause) {
      if (isCurrent()) {
        console.error("Published language pack refresh failed:", cause);
        setNotice({ cause });
      }
    }
  }, [commit, fixed, loadCustomer, readCatalog]);

  const switchLocale = useCallback(
    async (locale: string): Promise<boolean> => {
      const selection = ++intent.current;
      switching.current = false;
      if (fixed || !activeRef.current || activeRef.current.locale === locale)
        return false;
      switching.current = true;
      const isCurrent = () => mounted.current && selection === intent.current;
      try {
        const current = catalogRef.current;
        const next = isBuiltIn(locale)
          ? await loadBuiltIn(locale)
          : current?.enabled
            ? await loadCustomer(locale, current, isCurrent)
            : undefined;
        if (!isCurrent()) return false;
        if (!next) throw new LanguagePackRequestError(404, "PACK_NOT_FOUND");
        setLocaleToStorage(locale);
        if (getLocalePreferenceFromStorage("") !== locale) {
          throw new Error("Could not save the selected language");
        }
        const url = new URL(window.location.href);
        if (url.searchParams.has("lang")) {
          url.searchParams.delete("lang");
          window.history.replaceState(window.history.state, "", url);
        }
        commit(next, false);
        setNotice(undefined);
        return true;
      } catch (error) {
        if (!isCurrent()) return false;
        throw error;
      } finally {
        if (selection === intent.current) switching.current = false;
      }
    },
    [commit, fixed, loadCustomer],
  );

  useEffect(() => {
    mounted.current = true;
    const selection = ++intent.current;
    const isCurrent = () => mounted.current && intent.current === selection;
    setStartupError(undefined);

    // Start discovery before choosing a locale; built-in startup need not wait for it.
    const directory = fixed
      ? undefined
      : readCatalog().then(
          (value) => ({ catalog: value, failure: undefined }),
          (cause: unknown) => {
            if (isCurrent())
              console.error(
                "Initial language pack catalog loading failed:",
                cause,
              );
            return { catalog: undefined, failure: { cause } };
          },
        );

    async function start() {
      let locale: string = fixed ?? ZSV_DEFAULT_LOCALE;
      let save = !fixed;
      let failure: { cause: unknown } | undefined;
      if (directory) {
        for (const [index, candidate] of [
          urlLocale,
          savedLocale,
          storeLocale,
        ].entries()) {
          if (isBuiltIn(candidate)) {
            locale = candidate;
            break;
          }
          if (!isLanguagePackLocaleKey(candidate)) continue;
          const loaded = await directory;
          if (!isCurrent()) return;
          const current = catalogRef.current ?? loaded.catalog;
          if (current?.enabled && lookupPack(current, candidate)) {
            try {
              const next = await loadCustomer(candidate, current, isCurrent);
              if (next && isCurrent()) commit(next, candidate !== savedLocale);
              return;
            } catch (cause) {
              if (!isCurrent()) return;
              console.error(
                "Initial published language pack loading failed:",
                cause,
              );
              failure = { cause };
            }
          } else if (loaded.failure && !current) {
            failure = loaded.failure;
          } else if (index !== 1) {
            continue;
          }
          locale = ZSV_ENGLISH_LOCALE;
          save = false;
          break;
        }
      }

      try {
        const next = await loadBuiltIn(locale);
        if (!isCurrent()) return;
        commit(next, save && locale !== savedLocale);
        if (failure) setNotice(failure);
      } catch (cause) {
        if (!isCurrent()) return;
        console.error("Initial locale loading failed:", cause);
        setStartupError({ locale, cause });
      }
    }
    void start();
    return () => {
      mounted.current = false;
      intent.current++;
      switching.current = false;
    };
  }, [
    attempt,
    commit,
    fixed,
    loadCustomer,
    readCatalog,
    savedLocale,
    storeLocale,
    urlLocale,
  ]);

  useEffect(() => {
    if (fixed) return;
    const refresh = () => void refreshCatalog();
    window.addEventListener("focus", refresh);
    window.addEventListener(LANGUAGE_PACK_PUBLISHED_EVENT, refresh);
    window.addEventListener(LANGUAGE_PACK_DELETED_EVENT, refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener(LANGUAGE_PACK_PUBLISHED_EVENT, refresh);
      window.removeEventListener(LANGUAGE_PACK_DELETED_EVENT, refresh);
    };
  }, [fixed, refreshCatalog]);

  const builtInLocale = active && !active.revision ? active.locale : undefined;
  useEffect(() => {
    if (!builtInLocale) return;
    const preload = () => preloadOtherLocales(builtInLocale);
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(preload);
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(preload, 0);
    return () => window.clearTimeout(id);
  }, [builtInLocale]);

  return {
    active,
    catalog,
    retry,
    refreshCatalog,
    switchLocale,
    startupError,
    notice,
  };
}
