import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser'

const MAX_ICU_DEPTH = 32

type PluralType = 'cardinal' | 'ordinal'
export type PluralCategories = Readonly<Record<PluralType, readonly string[]>>

function withinDepth(elements: MessageFormatElement[], depth: number): boolean {
  if (depth > MAX_ICU_DEPTH) return false
  return elements.every(element => {
    if (element.type === TYPE.tag) return withinDepth(element.children, depth + 1)
    if (element.type === TYPE.select || element.type === TYPE.plural) {
      return Object.values(element.options).every(option => withinDepth(option.value, depth + 1))
    }
    return true
  })
}

export function parsePackMessage(message: string): MessageFormatElement[] | undefined {
  if (!/[<{']/.test(message)) return [{ type: TYPE.literal, value: message }]
  try {
    // The parser retains ranges so Markdown can distinguish paired ICU tags from raw HTML.
    const elements = parse(message, {
      ignoreTag: false,
      requiresOtherClause: true,
      captureLocation: true
    })
    return withinDepth(elements, 0) ? elements : undefined
  } catch (error) {
    // FormatJS uses recursive descent. Excessive nesting can exhaust the stack before returning an AST.
    if (error instanceof SyntaxError || error instanceof RangeError) return undefined
    throw error
  }
}

export function hasTargetPluralCategories(
  elements: MessageFormatElement[],
  categories: PluralCategories
): boolean {
  return elements.every(element => {
    if (element.type === TYPE.tag) return hasTargetPluralCategories(element.children, categories)
    if (element.type === TYPE.select) {
      return Object.values(element.options).every(option =>
        hasTargetPluralCategories(option.value, categories)
      )
    }
    if (element.type === TYPE.plural) {
      return Object.entries(element.options).every(
        ([key, option]) =>
          (key.startsWith('=') || categories[element.pluralType ?? 'cardinal'].includes(key)) &&
          hasTargetPluralCategories(option.value, categories)
      )
    }
    return true
  })
}
