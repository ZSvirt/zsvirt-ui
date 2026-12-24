import { createHash, randomUUID } from 'node:crypto'

import { Sequelize } from 'sequelize-typescript'

import { ZsCustomerLocalePack } from '@/model/zs-customer-locale-pack.model'

import { LanguagePackStore, type LanguagePackOverrides } from './language-pack-store'
import type { LanguagePackTemplate } from './language-pack-template'

const fr = { locale: 'fr-FR', label: 'Français' }
const sha256 = (source: string) => createHash('sha256').update(source).digest('hex')
const template = (messages: LanguagePackTemplate['messages']): LanguagePackTemplate => {
  const raw = Buffer.from(JSON.stringify(messages))
  return { raw, messages, templateRevision: sha256(raw.toString('utf8')) }
}
const v1 = template({
  'menu.unchanged': 'Dashboard',
  'menu.changed': 'Guests',
  'menu.removed': 'Reports'
})
const v2 = template({
  'menu.unchanged': 'Dashboard',
  'menu.changed': 'Hosts',
  'menu.added': 'Alerts'
})
const overrides: LanguagePackOverrides = {
  'menu.unchanged': { sourceSha256: sha256('Dashboard'), value: 'Tableau de bord' },
  'menu.changed': { sourceSha256: sha256('Guests'), value: 'Invités' },
  'menu.removed': { sourceSha256: sha256('Reports'), value: 'Rapports' }
}
const traceId = 'pack-store-test'

let db: Sequelize
let store: LanguagePackStore
beforeEach(async () => {
  db = new Sequelize({
    dialect: 'sqlite',
    storage: ':memory:',
    logging: false,
    models: [ZsCustomerLocalePack]
  })
  await ZsCustomerLocalePack.sync()
  store = new LanguagePackStore(ZsCustomerLocalePack, db)
})
afterEach(async () => db.close())

const publish = (updates: LanguagePackOverrides, expectedRevision?: string) =>
  store.publish({
    locale: fr,
    templateRevision: v1.templateRevision,
    updatedBy: 'delegated-user',
    overrides: updates,
    expectedRevision,
    traceId
  })

it('keeps the original release data and applies only unchanged sources on upgrade and rollback', async () => {
  const pack = await publish(overrides)
  expect(await store.list(traceId)).toEqual([pack])
  expect(pack.sourceTemplateRevision).toBe(v1.templateRevision)
  expect(await store.read(fr, pack.revision, v2, traceId)).toEqual({
    'menu.unchanged': 'Tableau de bord'
  })
  expect(await store.read(fr, pack.revision, v1, traceId)).toEqual({
    'menu.unchanged': 'Tableau de bord',
    'menu.changed': 'Invités',
    'menu.removed': 'Rapports'
  })
  expect(await ZsCustomerLocalePack.findByPk(fr.locale)).toMatchObject({
    updatedBy: 'delegated-user'
  })
})

it('never creates over an existing pack and applies only one concurrent replacement', async () => {
  const pack = await publish(overrides)
  await expect(publish({})).rejects.toMatchObject({ code: 'PACK_EXISTS' })
  const [one, two] = await Promise.allSettled([
    publish({}, pack.revision),
    publish(overrides, pack.revision)
  ])
  expect([one.status, two.status].sort()).toEqual(['fulfilled', 'rejected'])
  const winner = one.status === 'fulfilled' ? one : two
  const loser = one.status === 'rejected' ? one : two
  if (winner.status !== 'fulfilled' || loser.status !== 'rejected')
    throw new Error('Expected exactly one winner')
  expect(loser.reason).toMatchObject({ code: 'REVISION_CONFLICT' })
  expect(await store.read(fr, winner.value.revision, v2, traceId)).toEqual(
    one.status === 'fulfilled' ? {} : { 'menu.unchanged': 'Tableau de bord' }
  )
  await expect(store.read(fr, pack.revision, v2, traceId)).rejects.toMatchObject({
    code: 'REVISION_CONFLICT'
  })
})

it('rejects a stale delete after replacement and applies only one concurrent delete', async () => {
  const original = await publish({})
  const replacement = await publish(overrides, original.revision)
  await expect(store.remove(fr, original.revision, traceId)).rejects.toMatchObject({
    code: 'REVISION_CONFLICT'
  })
  expect(await store.read(fr, replacement.revision, v2, traceId)).toEqual({
    'menu.unchanged': 'Tableau de bord'
  })

  const attempts = await Promise.allSettled([
    store.remove(fr, replacement.revision, traceId),
    store.remove(fr, replacement.revision, traceId)
  ])
  expect(attempts.map(result => result.status).sort()).toEqual(['fulfilled', 'rejected'])
  expect(attempts.find(result => result.status === 'rejected')).toMatchObject({
    reason: { code: 'REVISION_CONFLICT' }
  })
  expect(await store.list(traceId)).toEqual([])
})

it('reports corrupt persisted messages instead of exposing or applying them', async () => {
  const pack = await publish(overrides)
  await ZsCustomerLocalePack.update(
    { overrides: Buffer.from('{"menu.unchanged":{"value":"invalid"}}') },
    { where: { locale: fr.locale } }
  )
  await expect(store.read(fr, pack.revision, v2, traceId)).rejects.toMatchObject({
    code: 'PACK_UNAVAILABLE'
  })
})

it.each([
  ['pl-pl', randomUUID(), v1.templateRevision],
  ['team@ja', randomUUID(), v1.templateRevision],
  ['pl-PL', 'invalid', v1.templateRevision],
  ['pl-PL', randomUUID(), 'invalid']
])(
  'rejects the catalog when persisted metadata for %s is invalid',
  async (locale, revision, templateRevision) => {
    await publish(overrides)
    await ZsCustomerLocalePack.create({
      locale,
      revision,
      templateRevision,
      overrides: Buffer.from('{}'),
      updatedBy: 'delegated-user',
      updatedAt: new Date()
    })

    await expect(store.list(traceId)).rejects.toMatchObject({ code: 'PACK_UNAVAILABLE' })
  }
)
