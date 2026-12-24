import { visit } from 'jsonc-parser'

import { LanguagePackError, type LanguagePackIssues } from './language-pack-error'
import {
  hasTargetPluralCategories,
  parsePackMessage,
  type PluralCategories
} from './language-pack-icu'
import { getLanguagePackFormattingLocale } from './language-pack-locale'
import { hasRawHtml, hasSafeMessageMarkup } from './language-pack-markup'
import {
  MAX_OVERRIDE_BYTES,
  MAX_VALUE_BYTES,
  type LanguagePackOverrides
} from './language-pack-store'
import {
  getSourceSha256,
  isPrototypeKey,
  type LanguagePackTemplate
} from './language-pack-template'

const MAX_ISSUES = 20
const decoder = new TextDecoder('utf-8', { fatal: true })
type IssueCode =
  | 'INVALID_UTF8'
  | 'INVALID_JSON'
  | 'INVALID_SHAPE'
  | 'DUPLICATE_KEY'
  | 'INVALID_VALUE'
  | 'VALUE_TOO_LARGE'
  | 'PACK_TOO_LARGE'
  | 'INVALID_ICU'
  | 'UNSAFE_MARKUP'

function invalidPack(details: LanguagePackIssues): LanguagePackError {
  return new LanguagePackError('INVALID_PACK', { details })
}

function messageIssue(
  source: string | undefined,
  value: string,
  categories: PluralCategories
): IssueCode | undefined {
  const elements = parsePackMessage(value)
  if (!elements) return hasRawHtml(value) ? 'UNSAFE_MARKUP' : 'INVALID_ICU'
  if (!hasTargetPluralCategories(elements, categories)) return 'INVALID_ICU'
  return hasSafeMessageMarkup(source, value, elements, categories) ? undefined : 'UNSAFE_MARKUP'
}

export function validateLanguagePack(
  bytes: Uint8Array,
  template: LanguagePackTemplate,
  locale: string
): LanguagePackOverrides {
  let json: string
  try {
    json = decoder.decode(bytes)
  } catch (error) {
    if (
      typeof error !== 'object' ||
      error === null ||
      !('code' in error) ||
      error.code !== 'ERR_ENCODING_INVALID_ENCODED_DATA'
    ) {
      throw error
    }
    throw invalidPack({ issues: [{ code: 'INVALID_UTF8' }], issueCount: 1 })
  }

  const details: LanguagePackIssues = { issues: [], issueCount: 0 }
  const addIssue = (code: IssueCode, key?: string): void => {
    details.issueCount++
    if (details.issues.length < MAX_ISSUES) {
      details.issues.push(key === undefined ? { code } : { code, key })
    }
  }
  const reject = (code: IssueCode, key?: string): never => {
    addIssue(code, key)
    throw invalidPack(details)
  }

  const seen = new Set<string>()
  const overrides: LanguagePackOverrides = Object.create(null)
  const formattingLocale = getLanguagePackFormattingLocale(locale)
  let categories: PluralCategories | undefined
  let currentKey: string | undefined
  let rootObject = false
  let reportedKey: string | undefined
  let overrideBytes = 2

  visit(
    json,
    {
      onObjectBegin() {
        if (rootObject) reject('INVALID_SHAPE', reportedKey)
        rootObject = true
      },
      onArrayBegin() {
        reject('INVALID_SHAPE', reportedKey)
      },
      onObjectProperty(key) {
        currentKey = undefined
        reportedKey = Object.prototype.hasOwnProperty.call(template.messages, key) ? key : undefined
        if (isPrototypeKey(key)) {
          addIssue('INVALID_SHAPE')
        } else if (seen.has(key)) {
          addIssue('DUPLICATE_KEY', reportedKey)
        } else {
          seen.add(key)
          currentKey = key
        }
      },
      onLiteralValue(value: unknown) {
        if (!rootObject) reject('INVALID_SHAPE')
        if (currentKey === undefined) return
        if (typeof value !== 'string') {
          addIssue('INVALID_VALUE', reportedKey)
          return
        }
        const source = reportedKey === undefined ? undefined : template.messages[reportedKey]
        if (value === source) return
        if (Buffer.byteLength(value, 'utf8') > MAX_VALUE_BYTES) {
          addIssue('VALUE_TOO_LARGE', reportedKey)
          return
        }
        categories ??= {
          cardinal: new Intl.PluralRules(formattingLocale, { type: 'cardinal' }).resolvedOptions()
            .pluralCategories,
          ordinal: new Intl.PluralRules(formattingLocale, { type: 'ordinal' }).resolvedOptions()
            .pluralCategories
        }
        const issue = messageIssue(source, value, categories)
        if (issue) {
          addIssue(issue, reportedKey)
          return
        }
        const entry = {
          sourceSha256: source === undefined ? null : getSourceSha256(template, currentKey),
          value
        }
        const separatorBytes = overrideBytes === 2 ? 1 : 2
        overrideBytes +=
          Buffer.byteLength(JSON.stringify(currentKey)) +
          separatorBytes +
          Buffer.byteLength(JSON.stringify(entry))
        if (overrideBytes > MAX_OVERRIDE_BYTES) reject('PACK_TOO_LARGE')
        overrides[currentKey] = entry
      },
      onError() {
        reject('INVALID_JSON')
      }
    },
    { disallowComments: true, allowTrailingComma: false }
  )

  if (details.issueCount) throw invalidPack(details)
  return overrides
}
