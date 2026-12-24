import {
  getZsvBuiltInCompanionLocale,
  isLanguagePackLocaleKey,
  isZsvLocaleCode,
} from "@zstack/zsphere-utils";

declare const __ZSV_ENGLISH_ONLY__: boolean | undefined;

export const ZSV_ENGLISH_LOCALE = "en-US";
export const ZSV_DEFAULT_LOCALE = "zh-CN";

export const ZSV_ENGLISH_ONLY =
  typeof __ZSV_ENGLISH_ONLY__ === "boolean" ? __ZSV_ENGLISH_ONLY__ : false;

export const isZsvEnglishOnlyMode = () => {
  return typeof __ZSV_ENGLISH_ONLY__ === "boolean"
    ? __ZSV_ENGLISH_ONLY__
    : false;
};

export const getZsvFixedLocale = (): "en-US" | undefined =>
  isZsvEnglishOnlyMode() ? ZSV_ENGLISH_LOCALE : undefined;

export const getZsvEffectiveLocale = (locale: string = ZSV_DEFAULT_LOCALE) =>
  getZsvFixedLocale() ?? locale;

export const getZsvCompanionLocale = (locale: string) =>
  getZsvBuiltInCompanionLocale(locale, getZsvFixedLocale());

export const shouldRenderLanguageSwitcher = () => {
  return !isZsvEnglishOnlyMode();
};

export const getZsvLocaleFromSearch = (
  search = typeof window === "undefined" ? "" : window.location.search,
) => {
  const fixed = getZsvFixedLocale();
  if (fixed) return fixed;
  const locale = new URLSearchParams(search).get("lang") ?? "";
  return isZsvLocaleCode(locale) || isLanguagePackLocaleKey(locale)
    ? locale
    : "";
};
