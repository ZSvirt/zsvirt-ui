export interface CustomerLocale {
  locale: string
  label: string
}

export const SUGGESTED_LOCALES: readonly CustomerLocale[] = [
  { locale: 'de-DE', label: 'Deutsch' },
  { locale: 'es-ES', label: 'Español' },
  { locale: 'fr-FR', label: 'Français' },
  { locale: 'it-IT', label: 'Italiano' },
  { locale: 'ja-JP', label: '日本語' },
  { locale: 'ko-KR', label: '한국어' },
  { locale: 'pt-BR', label: 'Português (Brasil)' },
  { locale: 'ru-RU', label: 'Русский' },
  { locale: 'vi-VN', label: 'Tiếng Việt' }
]

const MAX_LOCALE_LENGTH = 16
const LOCALE_KEY_PATTERN = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/i
const reservedLocales = new Set(['zh', 'en'])

export function getCustomerLocale(id: string): CustomerLocale | undefined {
  if (typeof id !== 'string') return undefined
  const input = id.trim()
  if (input.length > MAX_LOCALE_LENGTH || !LOCALE_KEY_PATTERN.test(input)) return undefined

  let key = input.toLowerCase()
  let displayLocale: string | undefined
  try {
    const locale = new Intl.Locale(input)
    if (reservedLocales.has(locale.minimize().baseName)) return undefined
    const canonical = locale.toString()
    if (canonical.length <= MAX_LOCALE_LENGTH) key = canonical
    displayLocale = locale.baseName
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
  }

  const suggestion = SUGGESTED_LOCALES.find(option => option.locale === key)
  if (suggestion) return suggestion
  const label = displayLocale
    ? new Intl.DisplayNames([displayLocale], { type: 'language', fallback: 'none' }).of(
        displayLocale
      )
    : undefined
  return { locale: key, label: label ?? key }
}

export function getLanguagePackFormattingLocale(locale: string): string {
  try {
    return Intl.PluralRules.supportedLocalesOf(locale, { localeMatcher: 'lookup' })[0] ?? 'en-US'
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
    return 'en-US'
  }
}
