import { randomUUID } from 'node:crypto'

import { Injectable, Logger } from '@nestjs/common'
import { InjectConnection, InjectModel } from '@nestjs/sequelize'
import { QueryTypes, UniqueConstraintError } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'

import { ZsCustomerLocalePack } from '@/model/zs-customer-locale-pack.model'

import { getLanguagePackDatabaseCode, LanguagePackError } from './language-pack-error'
import { getCustomerLocale, type CustomerLocale } from './language-pack-locale'
import {
  getSourceSha256,
  isLanguagePackRecord,
  isPrototypeKey,
  type LanguagePackTemplate
} from './language-pack-template'

export type LanguagePackOverrides = Record<string, { sourceSha256: string | null; value: string }>

export interface PublishedLanguagePack extends CustomerLocale {
  revision: string
  sourceTemplateRevision: string
}

export const TEMPLATE_REVISION_PATTERN = /^[0-9a-f]{64}$/
export const PACK_REVISION_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
export const MAX_OVERRIDE_BYTES = 12 * 1024 * 1024
export const MAX_VALUE_BYTES = 32 * 1024

interface PublishPack {
  locale: CustomerLocale
  templateRevision: string
  expectedRevision?: string
  updatedBy: string
  overrides: LanguagePackOverrides
  traceId: string | undefined
}

interface PackLogContext {
  operation: 'list' | 'read' | 'create' | 'replace' | 'delete'
  traceId: string | undefined
  locale?: string
  revision?: string
  templateRevision?: string
  bytes?: number
}

const metadata = ['locale', 'revision', 'templateRevision']

function toPublished(
  locale: CustomerLocale,
  revision: string,
  templateRevision: string
): PublishedLanguagePack {
  return { ...locale, revision, sourceTemplateRevision: templateRevision }
}

function requirePersistedMetadata({
  revision,
  templateRevision
}: Pick<ZsCustomerLocalePack, 'revision' | 'templateRevision'>): void {
  if (
    typeof revision !== 'string' ||
    !PACK_REVISION_PATTERN.test(revision) ||
    typeof templateRevision !== 'string' ||
    !TEMPLATE_REVISION_PATTERN.test(templateRevision)
  ) {
    throw new Error('Invalid persisted language pack metadata')
  }
}

function effectiveMessages(bytes: Buffer, template: LanguagePackTemplate): Record<string, string> {
  if (!Buffer.isBuffer(bytes) || bytes.length > MAX_OVERRIDE_BYTES) {
    throw new Error('Invalid persisted overrides payload')
  }
  const overrides: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  if (!isLanguagePackRecord(overrides)) throw new Error('Invalid persisted overrides map')

  const effective: Record<string, string> = Object.create(null)
  for (const key of Object.keys(overrides)) {
    const entry = overrides[key]
    if (
      isPrototypeKey(key) ||
      !isLanguagePackRecord(entry) ||
      (entry.sourceSha256 !== null &&
        (typeof entry.sourceSha256 !== 'string' ||
          !TEMPLATE_REVISION_PATTERN.test(entry.sourceSha256))) ||
      typeof entry.value !== 'string' ||
      Buffer.byteLength(entry.value, 'utf8') > MAX_VALUE_BYTES
    ) {
      throw new Error('Invalid persisted override entry')
    }
    const templateHasKey = Object.prototype.hasOwnProperty.call(template.messages, key)
    // A customer-only key must not override a new English source introduced by an upgrade.
    if (
      entry.sourceSha256 === null
        ? !templateHasKey
        : templateHasKey && getSourceSha256(template, key) === entry.sourceSha256
    ) {
      effective[key] = entry.value
    }
  }
  return effective
}

@Injectable()
export class LanguagePackStore {
  private readonly logger = new Logger(LanguagePackStore.name)

  constructor(
    @InjectModel(ZsCustomerLocalePack) private readonly packs: typeof ZsCustomerLocalePack,
    @InjectConnection() private readonly db: Sequelize
  ) {}

  async list(traceId: string | undefined): Promise<PublishedLanguagePack[]> {
    const context: PackLogContext = { operation: 'list', traceId }
    try {
      const rows = await this.packs.findAll({
        attributes: metadata,
        order: [['locale', 'ASC']],
        logging: false
      })
      const published: PublishedLanguagePack[] = []
      for (const row of rows) {
        context.locale = undefined
        const locale = getCustomerLocale(row.locale)
        if (!locale || locale.locale !== row.locale)
          throw new Error('Invalid persisted language pack locale')
        context.locale = locale.locale
        requirePersistedMetadata(row)
        published.push(toPublished(locale, row.revision, row.templateRevision))
      }
      return published
    } catch (error) {
      throw this.unavailable(context, error)
    }
  }

  async read(
    locale: CustomerLocale,
    revision: string,
    template: LanguagePackTemplate,
    traceId: string | undefined
  ): Promise<Record<string, string>> {
    const context: PackLogContext = { operation: 'read', locale: locale.locale, revision, traceId }
    try {
      const row = await this.packs.findByPk(locale.locale, {
        attributes: ['revision', 'templateRevision', 'overrides'],
        logging: false
      })
      if (!row) throw new LanguagePackError('PACK_NOT_FOUND')
      requirePersistedMetadata(row)
      context.revision = row.revision
      if (row.revision !== revision) throw new LanguagePackError('REVISION_CONFLICT')
      return effectiveMessages(row.overrides, template)
    } catch (error) {
      if (error instanceof LanguagePackError) throw error
      throw this.unavailable(context, error)
    }
  }

  async publish(input: PublishPack): Promise<PublishedLanguagePack> {
    const { locale, templateRevision, updatedBy, expectedRevision, traceId } = input
    const revision = randomUUID()
    const overrides = Buffer.from(JSON.stringify(input.overrides), 'utf8')
    const context: PackLogContext = {
      operation: expectedRevision === undefined ? 'create' : 'replace',
      locale: locale.locale,
      revision,
      templateRevision,
      bytes: overrides.length,
      traceId
    }
    const bind = {
      locale: locale.locale,
      revision,
      templateRevision,
      overrides,
      updatedBy,
      updatedAt: new Date().toISOString().slice(0, 23).replace('T', ' ')
    }
    try {
      if (expectedRevision === undefined) {
        await this.db.query(
          `INSERT INTO zs_customer_locale_pack (locale, revision, template_revision, overrides, updated_by, updated_at)
           VALUES ($locale, $revision, $templateRevision, $overrides, $updatedBy, $updatedAt)`,
          { bind, type: QueryTypes.INSERT, logging: false }
        )
      } else {
        const [, affected] = await this.db.query(
          `UPDATE zs_customer_locale_pack
           SET revision = $revision, template_revision = $templateRevision, overrides = $overrides,
               updated_by = $updatedBy, updated_at = $updatedAt
           WHERE locale = $locale AND revision = $expectedRevision`,
          { bind: { ...bind, expectedRevision }, type: QueryTypes.UPDATE, logging: false }
        )
        if (affected !== 1) throw new LanguagePackError('REVISION_CONFLICT')
      }
    } catch (error) {
      if (expectedRevision === undefined && error instanceof UniqueConstraintError) {
        this.logger.log({ ...context, result: 'PACK_EXISTS' })
        throw new LanguagePackError('PACK_EXISTS')
      }
      if (error instanceof LanguagePackError) {
        this.logger.log({ ...context, result: error.code })
        throw error
      }
      throw this.unavailable(context, error)
    }
    this.logger.log({ ...context, result: 'published' })
    return toPublished(locale, revision, templateRevision)
  }

  async remove(
    locale: CustomerLocale,
    revision: string,
    traceId: string | undefined
  ): Promise<void> {
    const context: PackLogContext = {
      operation: 'delete',
      locale: locale.locale,
      revision,
      traceId
    }
    let affected: number
    try {
      affected = await this.db.query(
        'DELETE FROM zs_customer_locale_pack WHERE locale = $locale AND revision = $revision',
        { bind: { locale: locale.locale, revision }, type: QueryTypes.BULKDELETE, logging: false }
      )
    } catch (error) {
      throw this.unavailable(context, error)
    }
    if (affected !== 1) {
      this.logger.log({ ...context, result: 'REVISION_CONFLICT' })
      throw new LanguagePackError('REVISION_CONFLICT')
    }
    this.logger.log({ ...context, result: 'deleted' })
  }

  private unavailable(context: PackLogContext, error: unknown): LanguagePackError {
    this.logger.error({
      ...context,
      result: 'PACK_UNAVAILABLE',
      databaseCode: getLanguagePackDatabaseCode(error)
    })
    return new LanguagePackError('PACK_UNAVAILABLE')
  }
}
