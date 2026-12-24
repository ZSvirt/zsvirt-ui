import { types } from 'node:util'

import {
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException
} from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import type { FastifyRequest } from 'fastify'
import { BaseError } from 'sequelize'

import { BackendAdminSessionGuard } from '@/cube/backend-admin-session.guard'
import { GlobalIdentityEnum } from '@/global/global.model'
import { Identity } from '@/identity/model/login.model'
import { ZsSession } from '@/model/zs-session.model'

import { getLanguagePackDatabaseCode, LanguagePackError } from './language-pack-error'
import { getCustomerLocale, SUGGESTED_LOCALES, type CustomerLocale } from './language-pack-locale'
import {
  LanguagePackStore,
  PACK_REVISION_PATTERN,
  TEMPLATE_REVISION_PATTERN
} from './language-pack-store'
import {
  getLanguagePackAssetsDir,
  loadLanguagePackRelease,
  type LanguagePackTemplate
} from './language-pack-template'
import { validateLanguagePack } from './language-pack-validation'

const MAX_FILE_BYTES = 8 * 1024 * 1024
const MULTIPART_ERRORS = new Set([
  'ERR_STREAM_PREMATURE_CLOSE',
  'FST_PARTS_LIMIT',
  'FST_FILES_LIMIT',
  'FST_FIELDS_LIMIT',
  'FST_PROTO_VIOLATION',
  'FST_INVALID_MULTIPART_CONTENT_TYPE',
  'FST_INVALID_JSON_FIELD_ERROR'
])

function requireLocale(id: string): CustomerLocale {
  const locale = getCustomerLocale(id)
  if (!locale) throw new LanguagePackError('UNSUPPORTED_LOCALE')
  return locale
}

function requireRevision(revision: unknown, pattern: RegExp): string {
  if (typeof revision !== 'string' || !pattern.test(revision)) {
    throw new LanguagePackError('INVALID_REQUEST')
  }
  return revision
}

function requireExpectedRevision(ifMatch: unknown): string {
  if (typeof ifMatch !== 'string' || !ifMatch.startsWith('"') || !ifMatch.endsWith('"')) {
    throw new LanguagePackError('INVALID_REQUEST')
  }
  return requireRevision(ifMatch.slice(1, -1), PACK_REVISION_PATTERN)
}

function traceIdOf(request: FastifyRequest): string | undefined {
  const header = request.headers.trace_id
  return typeof header === 'string' && /^[a-zA-Z0-9._-]{1,128}$/.test(header) ? header : undefined
}

async function readUpload(request: FastifyRequest): Promise<Buffer> {
  const contentType = request.headers['content-type'] ?? ''
  const contentEncoding = request.headers['content-encoding']
  if (
    !/^multipart\/form-data(?:\s*;|$)/i.test(contentType) ||
    (contentEncoding !== undefined && contentEncoding !== 'identity')
  ) {
    throw new LanguagePackError('INVALID_REQUEST')
  }

  let bytes: Buffer | undefined
  try {
    for await (const part of request.parts({
      limits: { fileSize: MAX_FILE_BYTES + 1, parts: 2, files: 2, fields: 2, fieldSize: 1 }
    })) {
      if (
        bytes ||
        part.type !== 'file' ||
        part.fieldname !== 'file' ||
        !/^(7bit|8bit|binary)$/i.test(part.encoding)
      ) {
        if (part.type === 'file') part.file.resume()
        throw new LanguagePackError('INVALID_REQUEST')
      }
      bytes = await part.toBuffer()
      if (part.file.truncated || bytes.length > MAX_FILE_BYTES) {
        throw new LanguagePackError('FILE_TOO_LARGE')
      }
    }
  } catch (error) {
    if (types.isNativeError(error)) {
      const code = 'code' in error ? error.code : undefined
      if (code === 'FST_REQ_FILE_TOO_LARGE') throw new LanguagePackError('FILE_TOO_LARGE')
      if (
        (typeof code === 'string' && MULTIPART_ERRORS.has(code)) ||
        error.message.startsWith('Multipart: ') ||
        error.message.includes('terminated early') ||
        error.message === 'Unexpected end of multipart data'
      ) {
        throw new LanguagePackError('INVALID_REQUEST')
      }
    }
    throw error
  }
  if (!bytes || request.raw.aborted) throw new LanguagePackError('INVALID_REQUEST')
  return bytes
}

@Injectable()
export class LanguagePackService {
  private readonly logger = new Logger(LanguagePackService.name)

  constructor(
    private readonly store: LanguagePackStore,
    private readonly adminSession: BackendAdminSessionGuard,
    @InjectModel(ZsSession) private readonly sessions: typeof ZsSession
  ) {}

  async catalog(request: FastifyRequest) {
    const traceId = traceIdOf(request)
    const release = await this.loadRelease(traceId)
    if (!release.enabled) {
      return { enabled: false, templateRevision: null, suggestedLocales: [], packs: [] }
    }
    return {
      enabled: true,
      templateRevision: release.template.templateRevision,
      suggestedLocales: SUGGESTED_LOCALES,
      packs: await this.store.list(traceId)
    }
  }

  async download(revision: unknown, request: FastifyRequest) {
    const template = await this.requireTemplate(traceIdOf(request))
    if (
      revision !== undefined &&
      requireRevision(revision, TEMPLATE_REVISION_PATTERN) !== template.templateRevision
    ) {
      throw new LanguagePackError('REVISION_CONFLICT')
    }
    return template
  }

  async messages(
    id: string,
    revision: unknown,
    templateRevision: unknown,
    request: FastifyRequest
  ) {
    const traceId = traceIdOf(request)
    const template = await this.requireTemplate(traceId)
    const locale = requireLocale(id)
    const packRevision = requireRevision(revision, PACK_REVISION_PATTERN)
    if (
      requireRevision(templateRevision, TEMPLATE_REVISION_PATTERN) !== template.templateRevision
    ) {
      throw new LanguagePackError('REVISION_CONFLICT')
    }
    return this.store.read(locale, packRevision, template, traceId)
  }

  async publish(id: string, replace: boolean, request: FastifyRequest) {
    const traceId = traceIdOf(request)
    const template = await this.requireTemplate(traceId)
    const updatedBy = await this.authorize(request, traceId)
    const locale = requireLocale(id)
    const templateRevision = requireRevision(
      request.headers['x-zsv-template-revision'],
      TEMPLATE_REVISION_PATTERN
    )
    const expectedRevision = replace
      ? requireExpectedRevision(request.headers['if-match'])
      : undefined
    if (templateRevision !== template.templateRevision)
      throw new LanguagePackError('TEMPLATE_CHANGED')

    const bytes = await readUpload(request)
    const overrides = validateLanguagePack(bytes, template, locale.locale)
    return this.store.publish({
      locale,
      templateRevision,
      expectedRevision,
      updatedBy,
      overrides,
      traceId
    })
  }

  async remove(id: string, request: FastifyRequest): Promise<void> {
    const traceId = traceIdOf(request)
    await this.requireTemplate(traceId)
    await this.authorize(request, traceId)
    const locale = requireLocale(id)
    const expectedRevision = requireExpectedRevision(request.headers['if-match'])
    await this.store.remove(locale, expectedRevision, traceId)
  }

  private async loadRelease(traceId: string | undefined) {
    try {
      return await loadLanguagePackRelease(getLanguagePackAssetsDir())
    } catch (error) {
      this.logger.error({ operation: 'load-template', result: 'TEMPLATE_UNAVAILABLE', traceId })
      throw error
    }
  }

  private async requireTemplate(traceId: string | undefined): Promise<LanguagePackTemplate> {
    const release = await this.loadRelease(traceId)
    if (!release.enabled) throw new LanguagePackError('FEATURE_DISABLED')
    return release.template
  }

  private async authorize(request: FastifyRequest, traceId: string | undefined): Promise<string> {
    try {
      const sessionId = await this.adminSession.requireDefaultAdmin(request.headers['x-session-id'])
      const session = await this.sessions.findOne({
        where: { sessionId },
        attributes: ['sessionId', 'userId', 'accountId', 'identity'],
        logging: false
      })
      const updatedBy = session?.userId || session?.accountId
      if (session?.sessionId !== sessionId || !updatedBy)
        throw new LanguagePackError('UNAUTHENTICATED')

      if (
        session.accountId !== GlobalIdentityEnum.ADMIN_UUID ||
        session.identity !== Identity.Admin
      ) {
        throw new LanguagePackError('FORBIDDEN')
      }
      return updatedBy
    } catch (error) {
      if (error instanceof UnauthorizedException) throw new LanguagePackError('UNAUTHENTICATED')
      if (error instanceof ForbiddenException) throw new LanguagePackError('FORBIDDEN')
      if (error instanceof ServiceUnavailableException || error instanceof BaseError) {
        this.logger.error({
          operation: 'authorize',
          result: 'PACK_UNAVAILABLE',
          traceId,
          databaseCode: getLanguagePackDatabaseCode(error)
        })
        throw new LanguagePackError('PACK_UNAVAILABLE', {
          cause: error instanceof ServiceUnavailableException ? error : undefined
        })
      }
      throw error
    }
  }
}
