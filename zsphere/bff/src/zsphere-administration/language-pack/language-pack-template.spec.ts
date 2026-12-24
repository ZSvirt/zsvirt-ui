import { createHash } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { getLanguagePackAssetsDir, loadLanguagePackRelease } from './language-pack-template'

const installedFiles = ['en-US.json', 'zh-CN.json']

let directory: string
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'zsv-locale-assets-'))
})
afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

it('retains download bytes and hashes key-sorted exact values once per worker', async () => {
  const raw = Buffer.from('\ufeff{\n  "b": " ", "a": "नमस्ते"\n}\n')
  await Promise.all(installedFiles.map(file => writeFile(join(directory, file), raw)))
  const [first, concurrent] = await Promise.all([
    loadLanguagePackRelease(directory),
    loadLanguagePackRelease(directory)
  ])
  expect(first).toBe(concurrent)
  expect(first).toEqual({
    enabled: true,
    template: {
      raw,
      messages: { b: ' ', a: 'नमस्ते' },
      templateRevision: createHash('sha256').update('[["a","नमस्ते"],["b"," "]]').digest('hex')
    }
  })
  await writeFile(join(directory, 'en-US.json'), '{"changed":"later"}')
  expect(await loadLanguagePackRelease(directory)).toBe(first)
})

it('disables language packs for an English-only release', async () => {
  await writeFile(join(directory, 'en-US.json'), 'not parsed')
  await expect(loadLanguagePackRelease(directory)).resolves.toEqual({ enabled: false })
})

it('rejects incomplete or unexpected dictionaries, then retries on the next request', async () => {
  await writeFile(join(directory, 'zh-CN.json'), '{}')
  await expect(loadLanguagePackRelease(directory)).rejects.toMatchObject({
    code: 'TEMPLATE_UNAVAILABLE'
  })
  await writeFile(join(directory, 'en-US.json'), '{"key":"Dashboard"}')
  await writeFile(join(directory, 'ru-RU.json'), '{}')
  await expect(loadLanguagePackRelease(directory)).rejects.toMatchObject({
    code: 'TEMPLATE_UNAVAILABLE'
  })
  await rm(join(directory, 'ru-RU.json'))
  await expect(loadLanguagePackRelease(directory)).resolves.toMatchObject({
    enabled: true,
    template: { messages: { key: 'Dashboard' } }
  })
})

it('rejects malformed English assets and retries on the next request', async () => {
  await writeFile(join(directory, 'zh-CN.json'), '{}')
  for (const invalid of [
    '{}',
    '{"key":null}',
    '{"key":[]}',
    '["text"]',
    '{"constructor":"text"}',
    '{'
  ]) {
    await writeFile(join(directory, 'en-US.json'), invalid)
    await expect(loadLanguagePackRelease(directory)).rejects.toMatchObject({
      code: 'TEMPLATE_UNAVAILABLE'
    })
  }
  await writeFile(join(directory, 'en-US.json'), '{"key":"Recovered"}')
  await expect(loadLanguagePackRelease(directory)).resolves.toMatchObject({
    enabled: true,
    template: { messages: { key: 'Recovered' } }
  })
})

it('loads the maintained English dictionary from the development default', async () => {
  const env = process.env.ZSV_LOCALE_ASSETS_DIR
  try {
    delete process.env.ZSV_LOCALE_ASSETS_DIR
    const directory = getLanguagePackAssetsDir()
    expect(directory).toBe(resolve(__dirname, '../../../../../packages/i18n/src/zstack/zsv/locale'))
    const release = await loadLanguagePackRelease(directory)
    expect(release.enabled && release.template.messages['virtualization.dashboard']).toBe('Dashboard')
  } finally {
    if (env !== undefined) process.env.ZSV_LOCALE_ASSETS_DIR = env
  }
})
