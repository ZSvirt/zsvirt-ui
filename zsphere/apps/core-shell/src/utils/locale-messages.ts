import {
  getLanguagePackOverrides,
  getLanguagePackTemplate,
  type PublishedLanguagePack,
} from "@zstack/zsphere-utils";

import {
  getZsvEffectiveLocale,
  ZSV_DEFAULT_LOCALE,
  ZSV_ENGLISH_LOCALE,
  ZSV_ENGLISH_ONLY,
} from "./locale-mode";

export type LocaleMessages = Record<string, string>;

const messagesCache = new Map<string, LocaleMessages>();
const pendingRequests = new Map<string, Promise<LocaleMessages>>();
const supportedLocales = ZSV_ENGLISH_ONLY
  ? [ZSV_ENGLISH_LOCALE]
  : [ZSV_DEFAULT_LOCALE, ZSV_ENGLISH_LOCALE];

let englishTemplate: { revision: string; messages: LocaleMessages } | undefined;
let requestedTemplateRevision: string | undefined;
const pendingEnglish = new Map<string, Promise<LocaleMessages>>();
const pendingOverrides = new Map<string, Promise<LocaleMessages>>();

function loadEnglishTemplate(revision: string): Promise<LocaleMessages> {
  requestedTemplateRevision = revision;
  if (englishTemplate?.revision === revision) {
    return Promise.resolve(englishTemplate.messages);
  }
  const pending = pendingEnglish.get(revision);
  if (pending) return pending;
  const request = getLanguagePackTemplate(revision)
    .then((messages) => {
      if (requestedTemplateRevision === revision)
        englishTemplate = { revision, messages };
      return messages;
    })
    .finally(() => pendingEnglish.delete(revision));
  pendingEnglish.set(revision, request);
  return request;
}

export interface PublishedLocaleMessages {
  englishMessages: LocaleMessages;
  overrides: LocaleMessages;
}

export async function loadPublishedLocaleMessages(
  pack: PublishedLanguagePack,
  templateRevision: string,
): Promise<PublishedLocaleMessages> {
  const key = `${pack.locale}/${pack.revision}/${templateRevision}`;
  let pending = pendingOverrides.get(key);
  if (!pending) {
    pending = getLanguagePackOverrides(pack, templateRevision).finally(() =>
      pendingOverrides.delete(key),
    );
    pendingOverrides.set(key, pending);
  }
  const [englishMessages, overrides] = await Promise.all([
    loadEnglishTemplate(templateRevision),
    pending,
  ]);
  return { englishMessages, overrides };
}

export const getCachedLocaleMessages = (locale: string) =>
  messagesCache.get(getZsvEffectiveLocale(locale));

export function loadLocaleMessages(
  locale: string,
  priority: RequestPriority = "auto",
): Promise<LocaleMessages> {
  const effectiveLocale = getZsvEffectiveLocale(locale);
  if (!supportedLocales.includes(effectiveLocale)) {
    return Promise.reject(new Error(`Unsupported locale: ${effectiveLocale}`));
  }
  const cached = messagesCache.get(effectiveLocale);
  if (cached) return Promise.resolve(cached);
  const pending = pendingRequests.get(effectiveLocale);
  if (pending) return pending;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  const request = (async () => {
    try {
      const response = await fetch(
        `/i18n/zstack/zsv/locale/${effectiveLocale}.json`,
        {
          signal: controller.signal,
          priority,
        },
      );
      if (!response.ok) throw new Error(`Locale HTTP ${response.status}`);
      const data: unknown = await response.json();
      if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data) ||
        Object.keys(data).length === 0 ||
        Object.values(data).some((value) => typeof value !== "string")
      ) {
        throw new Error("Invalid locale dictionary");
      }
      const messages = data as LocaleMessages;
      messagesCache.set(effectiveLocale, messages);
      return messages;
    } catch (cause) {
      throw Object.assign(
        new Error(`Failed to load locale ${effectiveLocale}`),
        { cause },
      );
    } finally {
      clearTimeout(timeout);
      pendingRequests.delete(effectiveLocale);
    }
  })();
  pendingRequests.set(effectiveLocale, request);
  return request;
}

export function preloadOtherLocales(currentLocale: string): void {
  for (const locale of supportedLocales) {
    if (locale === getZsvEffectiveLocale(currentLocale)) continue;
    void loadLocaleMessages(locale, "low").catch((error: unknown) => {
      console.warn("Background locale preload failed:", error);
    });
  }
}
