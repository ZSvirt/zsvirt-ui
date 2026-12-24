const localePattern =
  /^[a-z]{2,3}(?:-[A-Z][a-z]{3})?(?:-(?:[A-Z]{2}|[0-9]{3}))?$/;
const languagePackKeyPattern = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/i;

export const LANGUAGE_PACK_LOCALE_MAX_LENGTH = 16;

// Minimized codes for the ordinary edition's built-in zh-CN and en-US.
const reservedLanguagePackLocales = new Set(["zh", "en"]);

export function isZsvLocaleCode(locale: string): boolean {
  return localePattern.test(locale);
}

export function normalizeLanguagePackLocale(value: string): string | undefined {
  const input = value.trim();
  if (
    input.length > LANGUAGE_PACK_LOCALE_MAX_LENGTH ||
    !languagePackKeyPattern.test(input)
  )
    return;

  try {
    const locale = new Intl.Locale(input);
    if (reservedLanguagePackLocales.has(locale.minimize().baseName)) return;
    const canonical = locale.toString();
    if (canonical.length <= LANGUAGE_PACK_LOCALE_MAX_LENGTH) return canonical;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
  return input.toLowerCase();
}

export function isLanguagePackLocaleKey(locale: string): boolean {
  return normalizeLanguagePackLocale(locale) === locale;
}

export function getLanguagePackFormattingLocale(locale: string): string {
  try {
    return (
      Intl.PluralRules.supportedLocalesOf(locale, {
        localeMatcher: "lookup",
      })[0] ?? "en-US"
    );
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return "en-US";
  }
}

/**
 * Get locale from localStorage, handling both quoted and unquoted values
 * localStorage may store locale as: "en-US" (with quotes) or en-US (without quotes)
 * This function normalizes both cases
 */
export function getLocalePreferenceFromStorage(fallback = "zh-CN"): string {
  try {
    // Try new 'locale' key first, then fallback to legacy 'umi_locale'
    let raw = window.localStorage.getItem("locale");
    if (!raw) {
      raw = window.localStorage.getItem("umi_locale");
    }
    if (!raw) return fallback;

    // Try to parse as JSON first (handles quoted strings like '"en-US"')
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed === "string" && parsed) return parsed;
    } catch {
      // Not valid JSON, treat as plain string
    }

    // Use as-is if it's a plain string
    return raw || fallback;
  } catch {
    return fallback;
  }
}

/** Read the built-in language used by features with a fixed set of resources. */
export function getLocaleFromStorage(fallback = "zh-CN"): string {
  const locale = getLocalePreferenceFromStorage("");
  return locale ? getZsvBuiltInCompanionLocale(locale) : fallback;
}

/** Save the exact preference and the built-in locale for legacy consumers. */
export function setLocaleToStorage(locale: string): void {
  try {
    const storage = window.localStorage;
    const existing = storage.getItem("locale");
    // Updating historical plain text must not require space for JSON quotes.
    storage.setItem(
      "locale",
      existing && !existing.startsWith('"') ? locale : JSON.stringify(locale),
    );
  } catch {
    // A full store can reject a new key but still allow an existing key to be updated.
  }
  try {
    window.localStorage.setItem(
      "umi_locale",
      getZsvBuiltInCompanionLocale(locale),
    );
  } catch {
    // ignore localStorage errors
  }
}

/**
 * Return the browser preference when it has a supported locale code shape.
 */
export function getValidLocale(fallback: string = "zh-CN"): string {
  const locale = getLocalePreferenceFromStorage(fallback);

  if (isZsvLocaleCode(locale) || isLanguagePackLocaleKey(locale)) {
    return locale;
  }

  return fallback;
}

export function getZsvBuiltInCompanionLocale(
  locale: string,
  fixedLocale?: "en-US",
): "zh-CN" | "en-US" {
  return (
    fixedLocale ?? (locale === "zh-CN" || locale === "zh_CN" ? "zh-CN" : "en-US")
  );
}
