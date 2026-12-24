import { createHash, randomUUID } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import multipart from '@fastify/multipart'
import { HttpService } from '@nestjs/axios'
import { ConfigService } from '@nestjs/config'
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify'
import { getConnectionToken, getModelToken } from '@nestjs/sequelize'
import { Test } from '@nestjs/testing'
import { Sequelize } from 'sequelize-typescript'

import { BackendAdminSessionGuard } from '@/cube/backend-admin-session.guard'
import { GlobalIdentityEnum } from '@/global/global.model'
import { Identity } from '@/identity/model/login.model'
import { ZsCustomerLocalePack } from '@/model/zs-customer-locale-pack.model'
import { ZsSession } from '@/model/zs-session.model'

import { LanguagePackStore, type PublishedLanguagePack } from './language-pack-store'
import { LanguagePackController } from './language-pack.controller'
import { LanguagePackService } from './language-pack.service'

const ROOT = '/api/zsv/language-packs'
const WRITER = 'a'.repeat(32)
const READER = 'b'.repeat(32)
const INVALIDATED = 'c'.repeat(32)
const DATA_FAILURE = 'd'.repeat(32)
const NO_ACTOR = 'e'.repeat(32)
const DELEGATED_ADMIN = 'f'.repeat(32)
const ACCOUNT_WRITER = '1'.repeat(32)
const FILE_BOUNDARY = 'test-language-pack-boundary'
const MAX_BYTES = 8_388_608
const CENTRAL_LOCALES = resolve(__dirname, '../../../../../packages/i18n/src/zstack/zsv/locale')
const MYSQL_PORT = process.env.ZSV_LANGUAGE_PACK_TEST_MYSQL_PORT
const v1 = {
  'menu.unchanged': 'Dashboard',
  'menu.changed': 'Guests',
  'menu.removed': 'Reports',
  count: '{count, plural, one {# thing} other {# things}}',
  docs: '[Help](https://example.org/help)',
  blank: '  '
}
const translations = {
  'menu.unchanged': 'Tableau de bord',
  'menu.changed': 'Invités',
  'menu.removed': 'Rapports'
}
const v2 = { 'menu.unchanged': 'Dashboard', 'menu.changed': 'Hosts', 'menu.added': 'Alerts' }

let database: Sequelize
let app: NestFastifyApplication
let defaultDir: string
const directories: string[] = []
const initialAssetsDir = process.env.ZSV_LOCALE_ASSETS_DIR

let adminSessionActive: boolean
const checkBackendSession = jest.fn(async (url: string) => {
  const sessionId = url.split('/').at(-2)
  if (sessionId === DATA_FAILURE) return { status: 200, data: { valid: 'invalid response' } }
  return {
    status: 200,
    data: { valid: sessionId !== INVALIDATED && (sessionId !== WRITER || adminSessionActive) }
  }
})
const renewBackendSession = jest.fn(async (url: string) => {
  const sessionId = url.split('/').at(-2)
  const accountUuid = sessionId === READER ? 'ordinary-account' : GlobalIdentityEnum.ADMIN_UUID
  return { status: 200, data: { inventory: { uuid: sessionId, accountUuid } } }
})

async function assets(messages: Record<string, string>, locales = ['en-US', 'zh-CN']) {
  const directory = await mkdtemp(join(tmpdir(), 'zsv-pack-rest-'))
  directories.push(directory)
  const json = JSON.stringify(messages)
  await Promise.all(locales.map(locale => writeFile(join(directory, `${locale}.json`), json)))
  return directory
}

async function startApp() {
  const module = await Test.createTestingModule({
    controllers: [LanguagePackController],
    providers: [
      LanguagePackService,
      LanguagePackStore,
      { provide: getConnectionToken(), useValue: database },
      { provide: getModelToken(ZsCustomerLocalePack), useValue: ZsCustomerLocalePack },
      { provide: getModelToken(ZsSession), useValue: ZsSession },
      BackendAdminSessionGuard,
      { provide: ConfigService, useValue: new ConfigService({ ZS_MN_SERVER: 'http://localhost' }) },
      {
        provide: HttpService,
        useValue: { axiosRef: { get: checkBackendSession, put: renewBackendSession } }
      }
    ]
  }).compile()
  const result = module.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
    logger: false
  })
  await result.register(multipart, { limits: { fileSize: 5 * 1024 * 1024 * 1024, files: 1 } })
  await result.init()
  await result.getHttpAdapter().getInstance().ready()
  return result
}

const get = (url = ROOT) => app.inject({ method: 'GET', url })
const readMessages = (pack: PublishedLanguagePack, templateRevision: string) =>
  get(
    `${ROOT}/${pack.locale}/messages?revision=${pack.revision}&templateRevision=${templateRevision}`
  )
const removePack = (locale: string, ifMatch?: string, sessionId = WRITER) =>
  app.inject({
    method: 'DELETE',
    url: `${ROOT}/${locale}`,
    headers: {
      ...(sessionId && { 'x-session-id': sessionId }),
      ...(ifMatch !== undefined && { 'if-match': ifMatch }),
      trace_id: 'language-pack-rest-test'
    }
  })

async function revision() {
  const catalog = await get()
  expect(catalog.statusCode).toBe(200)
  expect(catalog.headers['cache-control']).toBe('no-store')
  return catalog.json<{ templateRevision: string }>().templateRevision
}

function upload(
  bytes: Buffer,
  options: {
    templateRevision: string
    sessionId?: string
    locale?: string
    ifMatch?: string
    field?: string
    tail?: string
    contentEncoding?: string
  }
) {
  const {
    templateRevision,
    sessionId = WRITER,
    locale = 'fr-FR',
    ifMatch,
    field = 'file',
    tail,
    contentEncoding
  } = options
  return app.inject({
    method: ifMatch === undefined ? 'POST' : 'PUT',
    url: `${ROOT}/${locale}`,
    headers: {
      'content-type': `multipart/form-data; boundary=${FILE_BOUNDARY}`,
      ...(contentEncoding && { 'content-encoding': contentEncoding }),
      ...(sessionId && { 'x-session-id': sessionId }),
      'x-zsv-template-revision': templateRevision,
      ...(ifMatch !== undefined && { 'if-match': `"${ifMatch}"` }),
      trace_id: 'language-pack-rest-test'
    },
    payload: Buffer.concat([
      Buffer.from(
        `--${FILE_BOUNDARY}\r\nContent-Disposition: form-data; name="${field}"; filename="template.json"\r\nContent-Type: application/json\r\n\r\n`
      ),
      bytes,
      Buffer.from(tail ?? `\r\n--${FILE_BOUNDARY}--\r\n`)
    ])
  })
}

const encode = (dictionary: Record<string, string>) => Buffer.from(JSON.stringify(dictionary))

beforeAll(async () => {
  const options = {
    logging: false,
    models: [ZsSession, ZsCustomerLocalePack],
    define: { timestamps: false }
  }
  database = new Sequelize(
    MYSQL_PORT
      ? {
          ...options,
          dialect: 'mysql',
          host: '127.0.0.1',
          port: Number(MYSQL_PORT),
          database: 'zstack_ui',
          username: 'root'
        }
      : { ...options, dialect: 'sqlite', storage: ':memory:' }
  )
  if (!MYSQL_PORT) await database.sync()
  else await ZsSession.sync()
  const sessionDefaults = {
    type: 'Account',
    createDate: new Date(),
    userId: '',
    accountId: '',
    identity: ''
  }
  await ZsSession.bulkCreate(
    [
      {
        id: 1,
        sessionId: WRITER,
        userId: 'default-admin-user',
        accountId: GlobalIdentityEnum.ADMIN_UUID,
        identity: Identity.Admin
      },
      {
        id: 2,
        sessionId: READER,
        userId: 'viewer',
        accountId: 'ordinary-account',
        identity: Identity.NormalAccount
      },
      {
        id: 3,
        sessionId: INVALIDATED,
        accountId: GlobalIdentityEnum.ADMIN_UUID,
        identity: Identity.Admin
      },
      {
        id: 4,
        sessionId: DATA_FAILURE,
        accountId: GlobalIdentityEnum.ADMIN_UUID,
        identity: Identity.Admin
      },
      { id: 5, sessionId: NO_ACTOR },
      {
        id: 6,
        sessionId: DELEGATED_ADMIN,
        userId: 'delegated-admin',
        accountId: GlobalIdentityEnum.ADMIN_UUID,
        identity: Identity.IAM1SystemAdmin
      },
      {
        id: 7,
        sessionId: ACCOUNT_WRITER,
        accountId: GlobalIdentityEnum.ADMIN_UUID,
        identity: Identity.Admin
      }
    ].map(session => ({ ...sessionDefaults, ...session }))
  )
  defaultDir = await assets(v1)
  app = await startApp()
})

beforeEach(async () => {
  process.env.ZSV_LOCALE_ASSETS_DIR = defaultDir
  await ZsCustomerLocalePack.destroy({ where: {} })
  adminSessionActive = true
  checkBackendSession.mockClear()
  renewBackendSession.mockClear()
})

afterAll(async () => {
  if (initialAssetsDir === undefined) delete process.env.ZSV_LOCALE_ASSETS_DIR
  else process.env.ZSV_LOCALE_ASSETS_DIR = initialAssetsDir
  await app?.close()
  await database?.close()
  await Promise.all(directories.map(directory => rm(directory, { recursive: true, force: true })))
})

it('publishes the official English dictionary unchanged or with one translation', async () => {
  process.env.ZSV_LOCALE_ASSETS_DIR = CENTRAL_LOCALES
  const currentRevision = await revision()
  const download = await get(`${ROOT}/template?revision=${currentRevision}`)
  expect(download.statusCode).toBe(200)
  expect(download.headers).toMatchObject({
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
    'x-zsv-template-revision': currentRevision,
    'content-disposition': 'attachment; filename="template.json"'
  })
  const bytes = download.rawPayload
  const english = download.json<Record<string, string>>()
  expect(Object.keys(english).length).toBeGreaterThan(29_000)
  expect(english['virtualization.dashboard']).toBeTruthy()
  expect(Object.values(english).filter(value => !value.trim()).length).toBeGreaterThan(4_000)
  const zero = await upload(bytes, { templateRevision: currentRevision })
  expect(zero.statusCode).toBe(201)
  expect((await readMessages(zero.json(), currentRevision)).json()).toEqual({})
  const one = await upload(encode({ ...english, 'virtualization.dashboard': 'Tableau de bord' }), {
    templateRevision: currentRevision,
    ifMatch: zero.json<PublishedLanguagePack>().revision
  })
  expect(one.statusCode).toBe(200)
  expect((await readMessages(one.json(), currentRevision)).json()).toEqual({
    'virtualization.dashboard': 'Tableau de bord'
  })
})

it('requires a live default-admin session before parsing multipart', async () => {
  const templateRevision = await revision()
  const failures = [
    ['', 401, 'UNAUTHENTICATED'],
    [`${WRITER}, ${READER}`, 401, 'UNAUTHENTICATED'],
    [randomUUID(), 401, 'UNAUTHENTICATED'],
    [INVALIDATED, 401, 'UNAUTHENTICATED'],
    [NO_ACTOR, 401, 'UNAUTHENTICATED'],
    [READER, 403, 'FORBIDDEN'],
    [DELEGATED_ADMIN, 403, 'FORBIDDEN']
  ] as const
  for (const [sessionId, status, code] of failures) {
    const response = await upload(Buffer.from('broken payload'), {
      sessionId,
      templateRevision,
      field: 'invalid'
    })
    expect(response.statusCode).toBe(status)
    expect(response.headers['cache-control']).toBe('no-store')
    expect(response.json()).toEqual({ code })
  }
  const failure = await upload(encode(v1), { sessionId: DATA_FAILURE, templateRevision })
  expect(failure.statusCode).toBe(503)
  expect(failure.json()).toEqual({ code: 'PACK_UNAVAILABLE' })
  expect(await ZsCustomerLocalePack.count()).toBe(0)
  expect((await upload(encode(v1), { templateRevision })).statusCode).toBe(201)
  expect(
    (await upload(encode(v1), { templateRevision, sessionId: ACCOUNT_WRITER, locale: 'es-ES' }))
      .statusCode
  ).toBe(201)
  expect(await ZsCustomerLocalePack.findByPk('fr-FR')).toMatchObject({
    updatedBy: 'default-admin-user'
  })
  expect(await ZsCustomerLocalePack.findByPk('es-ES')).toMatchObject({
    updatedBy: GlobalIdentityEnum.ADMIN_UUID
  })

  adminSessionActive = false
  const expired = await upload(encode(v1), { templateRevision, locale: 'de-DE' })
  expect(expired.statusCode).toBe(401)
  expect(expired.json()).toEqual({ code: 'UNAUTHENTICATED' })
  expect(await ZsCustomerLocalePack.findByPk('de-DE')).toBeNull()
})

it('rejects malformed headers and extra multipart fields without changing the published row', async () => {
  const templateRevision = await revision()
  const bytes = encode({ ...v1, ...translations })
  const saved = (await upload(bytes, { templateRevision })).json<PublishedLanguagePack>()
  const extraField = `\r\n--${FILE_BOUNDARY}\r\nContent-Disposition: form-data; name="extra"\r\n\r\nx\r\n--${FILE_BOUNDARY}--\r\n`
  const attempts = [
    [{ templateRevision: 'bad' }, 400, 'INVALID_REQUEST'],
    [{ ifMatch: 'bad' }, 400, 'INVALID_REQUEST'],
    [{ field: 'template' }, 400, 'INVALID_REQUEST'],
    [{ tail: extraField }, 400, 'INVALID_REQUEST'],
    [{ contentEncoding: 'gzip' }, 400, 'INVALID_REQUEST'],
    [{ tail: '' }, 400, 'INVALID_REQUEST'],
    [{}, 409, 'PACK_EXISTS']
  ] as const
  for (const [options, status, code] of attempts) {
    const response = await upload(bytes, { templateRevision, ...options })
    expect(response.statusCode).toBe(status)
    expect(response.json()).toEqual({ code })
  }
  expect((await readMessages(saved, templateRevision)).json()).toEqual(translations)
  const staleTemplate = await get(`${ROOT}/template?revision=${'0'.repeat(64)}`)
  expect(staleTemplate.statusCode).toBe(409)
  expect(staleTemplate.json()).toEqual({ code: 'REVISION_CONFLICT' })
  const missing = await readMessages({ ...saved, locale: 'it-IT' }, templateRevision)
  expect(missing.statusCode).toBe(404)
  expect(missing.json()).toEqual({ code: 'PACK_NOT_FOUND' })
})

it('publishes non-suggested locales and uses the canonical code for replacement, reads and deletion', async () => {
  const templateRevision = await revision()
  const packs: PublishedLanguagePack[] = []
  for (const [locale, canonical] of [
    ['zh-hant-tw', 'zh-Hant-TW'],
    ['pl-pl', 'pl-PL'],
    ['FIL', 'fil'],
    ['es-419', 'es-419']
  ]) {
    const response = await upload(encode(v1), { templateRevision, locale })
    expect(response.statusCode).toBe(201)
    const pack = response.json<PublishedLanguagePack>()
    expect(pack).toMatchObject({ locale: canonical, label: expect.any(String) })
    expect(pack.label).toBeTruthy()
    expect(pack.label).not.toBe(canonical)
    packs.push(pack)
  }
  const [traditionalChinese, polish, filipino, latinAmericanSpanish] = packs
  expect(polish.label).toMatch(/polski/i)

  const listed = await get()
  expect(listed.statusCode).toBe(200)
  expect(listed.json()).toEqual({
    enabled: true,
    templateRevision,
    suggestedLocales: [
      { locale: 'de-DE', label: 'Deutsch' },
      { locale: 'es-ES', label: 'Español' },
      { locale: 'fr-FR', label: 'Français' },
      { locale: 'it-IT', label: 'Italiano' },
      { locale: 'ja-JP', label: '日本語' },
      { locale: 'ko-KR', label: '한국어' },
      { locale: 'pt-BR', label: 'Português (Brasil)' },
      { locale: 'ru-RU', label: 'Русский' },
      { locale: 'vi-VN', label: 'Tiếng Việt' }
    ],
    packs: [latinAmericanSpanish, filipino, polish, traditionalChinese]
  })

  const duplicate = await upload(encode(v1), { templateRevision, locale: 'PL-pl' })
  expect(duplicate.statusCode).toBe(409)
  expect(duplicate.json()).toEqual({ code: 'PACK_EXISTS' })

  const changes = { 'menu.unchanged': 'Pulpit' }
  const replaced = await upload(encode({ ...v1, ...changes }), {
    templateRevision,
    locale: 'PL-pl',
    ifMatch: polish.revision
  })
  expect(replaced.statusCode).toBe(200)
  const pack = replaced.json<PublishedLanguagePack>()
  expect(pack).toMatchObject({ locale: 'pl-PL', label: polish.label })
  expect(pack.revision).not.toBe(polish.revision)
  const messages = await readMessages({ ...pack, locale: 'pl-pl' }, templateRevision)
  expect(messages.statusCode).toBe(200)
  expect(messages.json()).toEqual(changes)

  expect((await removePack('PL-PL', `"${pack.revision}"`)).statusCode).toBe(204)
  expect((await readMessages(pack, templateRevision)).statusCode).toBe(404)
  expect((await get()).json()).toMatchObject({
    packs: [latinAmericanSpanish, filipino, traditionalChinese]
  })
})

it('uses the same published key for equivalent Intl language aliases', async () => {
  const templateRevision = await revision()
  const bytes = encode(v1)
  const created = await upload(bytes, { templateRevision, locale: 'in-ID' })
  expect(created.statusCode).toBe(201)
  expect(created.json()).toMatchObject({ locale: 'id-ID' })

  const duplicate = await upload(bytes, { templateRevision, locale: 'id-ID' })
  expect(duplicate.statusCode).toBe(409)
  expect(duplicate.json()).toEqual({ code: 'PACK_EXISTS' })
})

it.each([
  ['pl-PL-posix', 'pl-PL-u-va-posix'],
  ['qaa-QM', 'qaa-QM'],
  ['ar-EG', 'ar-EG'],
  ['team_ja', 'team_ja']
])('publishes and reads the custom language key %s', async (locale, canonical) => {
  const templateRevision = await revision()
  const created = await upload(encode({ ...v1, ...translations }), { templateRevision, locale })
  expect(created.statusCode).toBe(201)
  const pack = created.json<PublishedLanguagePack>()
  expect(pack.locale).toBe(canonical)
  expect(pack.label).toBeTruthy()
  expect((await readMessages(pack, templateRevision)).json()).toEqual(translations)

  const duplicate = await upload(encode(v1), { templateRevision, locale: locale.toUpperCase() })
  expect(duplicate.statusCode).toBe(409)
  expect(duplicate.json()).toEqual({ code: 'PACK_EXISTS' })
})

it('rejects malformed or reserved keys across all locale routes', async () => {
  const templateRevision = await revision()
  const bytes = encode(v1)
  const pack = (await upload(bytes, { templateRevision })).json<PublishedLanguagePack>()
  for (const locale of [
    'team@ja',
    'team--ja',
    'language-key-long',
    'zh-CN',
    'zh-Hans-CN',
    'en-US',
    'en-Latn-US'
  ]) {
    for (const response of await Promise.all([
      upload(bytes, { templateRevision, locale }),
      upload(bytes, { templateRevision, locale, ifMatch: pack.revision }),
      readMessages({ ...pack, locale }, templateRevision),
      removePack(locale, `"${pack.revision}"`)
    ])) {
      expect(response.statusCode).toBe(422)
      expect(response.json()).toEqual({ code: 'UNSUPPORTED_LOCALE' })
    }
  }
  expect((await get()).json()).toMatchObject({ packs: [pack] })
})

it('deletes a published pack as the default admin and lets that locale be published again', async () => {
  const templateRevision = await revision()
  const created = await upload(encode({ ...v1, ...translations }), { templateRevision })
  expect(created.statusCode).toBe(201)
  const pack = created.json<PublishedLanguagePack>()
  const ifMatch = `"${pack.revision}"`

  for (const [sessionId, status, code] of [
    ['', 401, 'UNAUTHENTICATED'],
    [INVALIDATED, 401, 'UNAUTHENTICATED'],
    [READER, 403, 'FORBIDDEN'],
    [DELEGATED_ADMIN, 403, 'FORBIDDEN']
  ] as const) {
    const response = await removePack(pack.locale, ifMatch, sessionId)
    expect(response.statusCode).toBe(status)
    expect(response.headers['cache-control']).toBe('no-store')
    expect(response.json()).toEqual({ code })
  }
  expect((await readMessages(pack, templateRevision)).json()).toEqual(translations)

  const removed = await removePack(pack.locale, ifMatch)
  expect(removed.statusCode).toBe(204)
  expect(removed.headers['cache-control']).toBe('no-store')
  expect(removed.payload).toBe('')
  expect((await get()).json()).toMatchObject({
    suggestedLocales: expect.arrayContaining([{ locale: pack.locale, label: pack.label }]),
    packs: []
  })
  const missing = await readMessages(pack, templateRevision)
  expect(missing.statusCode).toBe(404)
  expect(missing.json()).toEqual({ code: 'PACK_NOT_FOUND' })

  const alreadyRemoved = await removePack(pack.locale, ifMatch)
  expect(alreadyRemoved.statusCode).toBe(409)
  expect(alreadyRemoved.json()).toEqual({ code: 'REVISION_CONFLICT' })

  const recreated = await upload(encode(v1), { templateRevision, locale: pack.locale })
  expect(recreated.statusCode).toBe(201)
  expect(recreated.json<PublishedLanguagePack>().revision).not.toBe(pack.revision)
  const stale = await removePack(pack.locale, ifMatch)
  expect(stale.statusCode).toBe(409)
  expect(stale.json()).toEqual({ code: 'REVISION_CONFLICT' })
  expect((await readMessages(recreated.json(), templateRevision)).json()).toEqual({})
})

it('rejects invalid If-Match values on delete', async () => {
  const templateRevision = await revision()
  const pack = (
    await upload(encode({ ...v1, ...translations }), { templateRevision })
  ).json<PublishedLanguagePack>()
  const ifMatch = `"${pack.revision}"`
  for (const value of [
    undefined,
    pack.revision,
    '*',
    `W/${ifMatch}`,
    `${ifMatch}, ${ifMatch}`,
    '"00000000-0000-1000-8000-000000000000"'
  ]) {
    const response = await removePack(pack.locale, value)
    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ code: 'INVALID_REQUEST' })
  }
  expect((await readMessages(pack, templateRevision)).json()).toEqual(translations)
})

it('lets only one concurrent replacement or deletion succeed for the same revision', async () => {
  const templateRevision = await revision()
  const pack = (await upload(encode(v1), { templateRevision })).json<PublishedLanguagePack>()
  const [replaced, removed] = await Promise.all([
    upload(encode({ ...v1, ...translations }), { templateRevision, ifMatch: pack.revision }),
    removePack(pack.locale, `"${pack.revision}"`)
  ])
  if (replaced.statusCode === 200) {
    expect(removed.statusCode).toBe(409)
    expect(removed.json()).toEqual({ code: 'REVISION_CONFLICT' })
    expect((await readMessages(replaced.json(), templateRevision)).json()).toEqual(translations)
  } else {
    expect(removed.statusCode).toBe(204)
    expect(replaced.statusCode).toBe(409)
    expect(replaced.json()).toEqual({ code: 'REVISION_CONFLICT' })
    expect((await get()).json()).toMatchObject({ packs: [] })
  }
})

it('publishes sparse dictionaries with custom keys and replaces omitted entries with English', async () => {
  const templateRevision = await revision()
  const translations = { 'menu.unchanged': '', count: 'Entrées', 'custom.heading': 'Bienvenue' }
  const created = await upload(encode(translations), { templateRevision })
  expect(created.statusCode).toBe(201)
  const pack = created.json<PublishedLanguagePack>()
  expect((await readMessages(pack, templateRevision)).json()).toEqual(translations)
  const replaced = await upload(encode({ 'custom.heading': 'Bonjour' }), {
    templateRevision,
    ifMatch: pack.revision
  })
  expect(replaced.statusCode).toBe(200)
  expect((await readMessages(replaced.json(), templateRevision)).json()).toEqual({
    'custom.heading': 'Bonjour'
  })
})

it('keeps the released translations after invalid UTF-8, dictionary, ICU and Markdown uploads', async () => {
  const templateRevision = await revision()
  const saved = (
    await upload(encode({ ...v1, ...translations }), { templateRevision })
  ).json<PublishedLanguagePack>()
  const duplicate = Buffer.from(`${JSON.stringify(v1).slice(0, -1)},"menu.unchanged":"Duplicate"}`)
  const privateKeyInvalid = Buffer.from(JSON.stringify({ 'private-key': false }))
  const bad = [
    [Buffer.from([0xc0, 0xaf]), 'INVALID_UTF8'],
    [duplicate, 'DUPLICATE_KEY'],
    [privateKeyInvalid, 'INVALID_VALUE'],
    [Buffer.from(JSON.stringify({ ...v1, blank: 123 })), 'INVALID_VALUE'],
    [encode({ ...v1, count: '{count, plural, one {seul}}' }), 'INVALID_ICU'],
    [encode({ ...v1, docs: '[Aide](https://example.org/different)' }), 'UNSAFE_MARKUP']
  ] as const
  for (const [bytes, expected] of bad) {
    const response = await upload(bytes, { templateRevision, ifMatch: saved.revision })
    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({
      code: 'INVALID_PACK',
      issues: expect.arrayContaining([expect.objectContaining({ code: expected })])
    })
  }
  expect((await readMessages(saved, templateRevision)).json()).toEqual(translations)
})

it('accepts exactly 8 MiB and only one concurrent writer for a revision', async () => {
  const templateRevision = await revision()
  const bytes = encode(v1)
  const atLimit = Buffer.alloc(MAX_BYTES, 0x20)
  bytes.copy(atLimit)
  const created = await upload(atLimit, { templateRevision })
  expect(created.statusCode).toBe(201)
  const pack = created.json<PublishedLanguagePack>()
  const oversized = await upload(Buffer.concat([atLimit, Buffer.from(' ')]), {
    templateRevision,
    ifMatch: pack.revision
  })
  expect(oversized.statusCode).toBe(413)
  expect(oversized.json()).toEqual({ code: 'FILE_TOO_LARGE' })
  const alternatives = [
    { 'menu.unchanged': 'Accueil' },
    { 'menu.unchanged': 'Tableau de bord', 'menu.changed': 'Hôtes' }
  ]
  const requests = await Promise.all(
    alternatives.map(overrides =>
      upload(encode({ ...v1, ...overrides }), { templateRevision, ifMatch: pack.revision })
    )
  )
  expect(requests.map(response => response.statusCode).sort()).toEqual([200, 409])
  const winner = requests.findIndex(response => response.statusCode === 200)
  expect(requests[1 - winner].json()).toEqual({ code: 'REVISION_CONFLICT' })
  expect((await readMessages(requests[winner].json(), templateRevision)).json()).toEqual(
    alternatives[winner]
  )
})

it('preserves a published custom pack across template upgrades and English-only installations', async () => {
  const original = await revision()
  const changes = {
    'menu.unchanged': 'Панель',
    'menu.changed': 'Гости',
    'menu.removed': 'Отчёты',
    'customer.menu': 'Задачи',
    'menu.added': 'Архив'
  }
  const created = await upload(encode({ ...v1, ...changes }), {
    templateRevision: original,
    locale: 'RU-ru'
  })
  expect(created.statusCode).toBe(201)
  const pack = created.json<PublishedLanguagePack>()
  expect(pack).toMatchObject({ locale: 'ru-RU', label: 'Русский' })
  process.env.ZSV_LOCALE_ASSETS_DIR = await assets(v2)
  await app.close()
  app = await startApp()
  const current = await revision()
  expect(current).not.toBe(original)
  expect((await get()).json()).toMatchObject({ templateRevision: current, packs: [pack] })
  const english = (await get(`${ROOT}/template?revision=${current}`)).json()
  const effective = (await readMessages(pack, current)).json()
  expect(effective).toEqual({
    'menu.unchanged': changes['menu.unchanged'],
    'customer.menu': changes['customer.menu']
  })
  expect({ ...english, ...effective }).toEqual({
    'menu.unchanged': changes['menu.unchanged'],
    'menu.changed': 'Hosts',
    'menu.added': 'Alerts',
    'customer.menu': changes['customer.menu']
  })
  const stale = await upload(encode({ ...v1, ...changes }), {
    templateRevision: original,
    locale: pack.locale,
    ifMatch: pack.revision
  })
  expect(stale.statusCode).toBe(409)
  expect(stale.json()).toEqual({ code: 'TEMPLATE_CHANGED' })

  process.env.ZSV_LOCALE_ASSETS_DIR = await assets(v1, ['en-US'])
  const disabled = await get()
  expect(disabled.statusCode).toBe(200)
  expect(disabled.headers['cache-control']).toBe('no-store')
  expect(disabled.json()).toEqual({
    enabled: false,
    templateRevision: null,
    suggestedLocales: [],
    packs: []
  })
  checkBackendSession.mockClear()
  for (const response of await Promise.all([
    get(`${ROOT}/template`),
    readMessages(pack, current),
    upload(encode(v1), { templateRevision: current, locale: pack.locale }),
    upload(encode(v1), {
      templateRevision: current,
      locale: pack.locale,
      ifMatch: pack.revision
    }),
    removePack(pack.locale, `"${pack.revision}"`),
    removePack(pack.locale, `"${pack.revision}"`, '')
  ])) {
    expect(response.statusCode).toBe(404)
    expect(response.headers['cache-control']).toBe('no-store')
    expect(response.json()).toEqual({ code: 'FEATURE_DISABLED' })
  }
  expect(checkBackendSession).not.toHaveBeenCalled()
  process.env.ZSV_LOCALE_ASSETS_DIR = defaultDir
  expect(await revision()).toBe(original)
  expect((await readMessages(pack, original)).json()).toEqual(changes)
})

it('round-trips 2,000 multibyte entries in the BLOB and rejects a stale update', async () => {
  const overrides: Record<string, string> = {}
  const english: Record<string, string> = {}
  for (let index = 0; index < 2_000; index++) {
    english[`large.${index}`] = `Entry ${index}`
    overrides[`large.${index}`] = 'é'.repeat(1022) + String(index).padStart(4, '0')
  }
  process.env.ZSV_LOCALE_ASSETS_DIR = await assets(english)
  const templateRevision = await revision()
  const bytes = encode(overrides)
  const first = await upload(bytes, { templateRevision })
  expect(first.statusCode).toBe(201)
  const firstPack = first.json<PublishedLanguagePack>()
  const second = await upload(bytes, { templateRevision, ifMatch: firstPack.revision })
  expect(second.statusCode).toBe(200)
  const rejected = await upload(encode(english), { templateRevision, ifMatch: firstPack.revision })
  expect(rejected.statusCode).toBe(409)
  expect(rejected.json()).toEqual({ code: 'REVISION_CONFLICT' })
  const saved = await readMessages(second.json(), templateRevision)
  expect(saved.statusCode).toBe(200)
  expect(createHash('sha256').update(saved.rawPayload).digest('hex')).toBe(
    createHash('sha256').update(bytes).digest('hex')
  )
  expect(saved.json()).toEqual(overrides)
})
