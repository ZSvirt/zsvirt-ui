import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { isAbsolute, resolve } from 'node:path'

import { LanguagePackError } from './language-pack-error'

export interface LanguagePackTemplate {
  raw: Buffer
  messages: Readonly<Record<string, string>>
  templateRevision: string
}

type LanguagePackRelease =
  | { enabled: true; template: LanguagePackTemplate }
  | { enabled: false }

const releases = new Map<string, Promise<LanguagePackRelease>>()
const sourceHashes = new WeakMap<LanguagePackTemplate, Map<string, string>>()

export function isLanguagePackRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isPrototypeKey(key: string): boolean {
  return key === 'prototype' || Object.prototype.hasOwnProperty.call(Object.prototype, key)
}

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

export function getSourceSha256(template: LanguagePackTemplate, key: string): string {
  let hashes = sourceHashes.get(template)
  if (!hashes) {
    hashes = new Map()
    sourceHashes.set(template, hashes)
  }
  let hash = hashes.get(key)
  if (!hash) {
    hash = sha256(template.messages[key])
    hashes.set(key, hash)
  }
  return hash
}

export function getLanguagePackAssetsDir(): string {
  return (
    process.env.ZSV_LOCALE_ASSETS_DIR ??
    resolve(__dirname, '../../../../../packages/i18n/src/zstack/zsv/locale')
  )
}

async function readRelease(directory: string): Promise<LanguagePackRelease> {
  if (!isAbsolute(directory)) throw new Error('ZSV_LOCALE_ASSETS_DIR must be an absolute path')
  const files = (await readdir(directory)).filter(name => name.endsWith('.json')).sort()
  if (files.length === 1 && files[0] === 'en-US.json') return { enabled: false }
  if (files.length !== 2 || files[0] !== 'en-US.json' || files[1] !== 'zh-CN.json') {
    throw new Error('Installed ZSvirt dictionaries do not match a supported release')
  }

  const raw = await readFile(resolve(directory, 'en-US.json'))
  const messages: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw))
  if (!isLanguagePackRecord(messages))
    throw new Error('Installed English dictionary is not an object')
  const entries = Object.entries(messages)
  if (
    !entries.length ||
    entries.some(([key, value]) => isPrototypeKey(key) || typeof value !== 'string')
  ) {
    throw new Error('Installed English dictionary is not a nonempty string map')
  }
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return {
    enabled: true,
    template: {
      raw,
      messages: Object.freeze(messages) as Readonly<Record<string, string>>,
      templateRevision: sha256(JSON.stringify(entries))
    }
  }
}

export function loadLanguagePackRelease(localeAssetsDir: string): Promise<LanguagePackRelease> {
  let release = releases.get(localeAssetsDir)
  if (!release) {
    release = readRelease(localeAssetsDir).catch(cause => {
      releases.delete(localeAssetsDir)
      throw new LanguagePackError('TEMPLATE_UNAVAILABLE', { cause })
    })
    releases.set(localeAssetsDir, release)
  }
  return release
}
