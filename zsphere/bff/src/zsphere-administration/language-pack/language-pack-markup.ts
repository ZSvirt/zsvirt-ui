import { randomUUID } from 'node:crypto'

import { TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser'
import fromMarkdown = require('mdast-util-from-markdown')

import { parsePackMessage, type PluralCategories } from './language-pack-icu'

const MAX_MARKDOWN_VARIANTS = 128
const MAX_RENDERED_LENGTH = 1024 * 1024
const MARKDOWN_SYNTAX = /[<\[@:/]|www\./i
// DocMarkdown also enables GFM autolinks. Its bare destinations are plain text in CommonMark.
const BARE_URLS = /https?:\/\/[^\s<]+|www\.[^\s<]+/gi
const EMAIL_LOCAL_CHARACTER = /[\w.+-]/
const EMAIL_DOMAIN = /[\w-]+(?:\.[\w-]+)+/y

type MarkdownRoot = ReturnType<typeof fromMarkdown>
type MarkdownNode = MarkdownRoot | MarkdownRoot['children'][number]

interface Variant {
  text: string
  choices: string[]
}

interface MessageMarkup {
  raw: string
  rendered: Map<string, string[]>
}

function readMarkdown(text: string): string | undefined {
  if (!MARKDOWN_SYNTAX.test(text)) return ''

  let tree: MarkdownRoot
  try {
    tree = fromMarkdown(text)
  } catch (error) {
    if (error instanceof RangeError) return undefined
    throw error
  }
  const nodes: Array<{ node: MarkdownNode; insideLink: boolean }> = [
    { node: tree, insideLink: false }
  ]
  const destinations: string[] = []
  const definitions = new Map<string, string[]>()
  while (nodes.length) {
    const { node, insideLink } = nodes.pop()!
    switch (node.type) {
      case 'html':
        return undefined
      case 'image':
      case 'link':
        destinations.push(JSON.stringify([node.type, node.url]))
        break
      case 'linkReference':
      case 'imageReference':
        destinations.push(JSON.stringify([node.type, node.identifier]))
        break
      case 'definition': {
        const urls = definitions.get(node.identifier) ?? []
        urls.push(node.url)
        definitions.set(node.identifier, urls)
        break
      }
      case 'text':
        if (insideLink) break
        for (const [destination] of node.value.matchAll(BARE_URLS)) {
          destinations.push(
            JSON.stringify(['autolinkLiteral', destination.replace(/[.,;:!?]+$/, '')])
          )
        }
        for (let at = node.value.indexOf('@'); at >= 0; at = node.value.indexOf('@', at + 1)) {
          let start = at
          while (start && EMAIL_LOCAL_CHARACTER.test(node.value[start - 1])) start--
          EMAIL_DOMAIN.lastIndex = at + 1
          const domain = EMAIL_DOMAIN.exec(node.value)
          if (start < at && domain) {
            destinations.push(
              JSON.stringify(['autolinkEmail', node.value.slice(start, EMAIL_DOMAIN.lastIndex)])
            )
          }
        }
        break
    }
    if ('children' in node) {
      const link = insideLink || node.type === 'link' || node.type === 'linkReference'
      for (let i = node.children.length - 1; i >= 0; i--)
        nodes.push({ node: node.children[i], insideLink: link })
    }
  }
  if (!destinations.length && !definitions.size) return ''
  // CommonMark uses the first definition for a reference. Preserve order within the identifier.
  return JSON.stringify([
    destinations.sort(),
    [...definitions.keys()].sort().map(id => [id, definitions.get(id)])
  ])
}

function withoutIcuTags(message: string, elements: MessageFormatElement[]): string {
  const tagRanges: Array<[number, number]> = []
  function collect(nodes: MessageFormatElement[]): void {
    for (const node of nodes) {
      if (node.type === TYPE.tag && node.location) {
        const { start, end } = node.location
        tagRanges.push([start.offset, message.indexOf('>', start.offset) + 1])
        tagRanges.push([message.lastIndexOf('</', end.offset - 1), end.offset])
        collect(node.children)
      } else if (node.type === TYPE.select || node.type === TYPE.plural) {
        for (const option of Object.values(node.options)) collect(option.value)
      }
    }
  }
  collect(elements)
  if (!tagRanges.length) return message
  let offset = 0
  let result = ''
  for (const [start, end] of tagRanges.sort(([a], [b]) => a - b)) {
    result += message.slice(offset, start)
    offset = end
  }
  return result + message.slice(offset)
}

function renderedVariants(
  elements: MessageFormatElement[],
  categories: PluralCategories,
  marker: string,
  plural?: string
): Variant[] | undefined {
  let variants: Variant[] = [{ text: '', choices: [] }]
  for (const node of elements) {
    if (node.type === TYPE.literal || node.type === TYPE.pound) {
      for (const variant of variants)
        variant.text += node.type === TYPE.literal ? node.value : plural
      continue
    }
    if (node.type !== TYPE.select && node.type !== TYPE.plural && node.type !== TYPE.tag) {
      const argument = `${marker}${Buffer.from(JSON.stringify([node.type, node.value])).toString('hex')}z`
      for (const variant of variants) variant.text += argument
      continue
    }
    let children: Variant[] | undefined
    if (node.type === TYPE.tag) {
      children = renderedVariants(node.children, categories, marker, plural)
    } else {
      children = []
      const { options } = node
      const keys =
        node.type === TYPE.select
          ? Object.keys(options)
          : [
              ...categories[node.pluralType ?? 'cardinal'],
              ...Object.keys(options).filter(key => key.startsWith('='))
            ]
      for (const key of keys) {
        const option = Object.prototype.hasOwnProperty.call(options, key)
          ? options[key]
          : options.other
        const choice = JSON.stringify([
          node.type,
          node.value,
          node.type === TYPE.plural && node.offset,
          key
        ])
        const pound =
          node.type === TYPE.plural
            ? `${marker}${Buffer.from(node.value).toString('hex')}p`
            : undefined
        const branch = renderedVariants(option.value, categories, marker, pound)
        if (!branch || children.length + branch.length > MAX_MARKDOWN_VARIANTS) return undefined
        for (const variant of branch) {
          variant.choices.push(choice)
          children.push(variant)
        }
      }
    }
    if (!children || variants.length * children.length > MAX_MARKDOWN_VARIANTS) return undefined
    variants = variants.flatMap(prefix =>
      children.map(child => ({
        text: prefix.text + child.text,
        choices: prefix.choices.concat(child.choices)
      }))
    )
  }
  if (variants.reduce((size, variant) => size + variant.text.length, 0) > MAX_RENDERED_LENGTH)
    return undefined
  return variants
}

export function hasRawHtml(message: string): boolean {
  return readMarkdown(message) === undefined
}

function messageMarker(source: string, translation: string): string {
  let marker: string
  do {
    marker = `zsvarg${randomUUID().replace(/-/g, '')}z`
  } while (source.includes(marker) || translation.includes(marker))
  return marker
}

function messageMarkup(
  message: string,
  elements: MessageFormatElement[],
  categories: PluralCategories,
  marker: string
): MessageMarkup | undefined {
  const rendered = new Map<string, string[]>()
  if (!MARKDOWN_SYNTAX.test(message)) return { raw: '', rendered }
  const raw = readMarkdown(withoutIcuTags(message, elements))
  if (raw === undefined) return undefined

  const variants = renderedVariants(elements, categories, marker)
  if (!variants) return undefined
  const placeholders = new RegExp(`${marker}[0-9a-f]+[pz]`, 'g')
  for (const variant of variants) {
    const full = readMarkdown(variant.text)
    const withoutArguments = variant.text.replace(placeholders, '')
    const empty = withoutArguments === variant.text ? full : readMarkdown(withoutArguments)
    if (full === undefined || empty === undefined) return undefined
    const signature = full || empty ? JSON.stringify([full, empty]) : ''
    const choices = JSON.stringify(variant.choices.sort())
    const signatures = rendered.get(choices) ?? []
    signatures.push(signature)
    rendered.set(choices, signatures)
  }
  return { raw, rendered }
}

function sameMarkup(source: MessageMarkup, translation: MessageMarkup): boolean {
  if (source.raw !== translation.raw) return false
  if (source.rendered.size !== translation.rendered.size) return false
  for (const [key, signatures] of source.rendered) {
    const translated = translation.rendered.get(key)
    if (!translated || JSON.stringify(signatures.sort()) !== JSON.stringify(translated.sort()))
      return false
  }
  return true
}

export function hasSafeMessageMarkup(
  source: string | undefined,
  value: string,
  elements: MessageFormatElement[],
  categories: PluralCategories
): boolean {
  if (!MARKDOWN_SYNTAX.test(value)) return true
  const marker = messageMarker(source ?? '', value)
  const markup = messageMarkup(value, elements, categories, marker)
  if (!markup) return false
  if (
    !markup.raw &&
    [...markup.rendered.values()].every(signatures =>
      signatures.every(signature => signature === '')
    )
  ) {
    return true
  }
  // Only preserve destinations that have the same role in the installed English message.
  if (source === undefined) return false
  const sourceElements = parsePackMessage(source)
  const sourceMarkup = sourceElements && messageMarkup(source, sourceElements, categories, marker)
  return Boolean(sourceMarkup && sameMarkup(sourceMarkup, markup))
}
