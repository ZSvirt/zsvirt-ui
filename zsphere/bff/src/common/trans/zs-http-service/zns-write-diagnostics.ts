import { ApolloError } from 'apollo-server-errors'

const diagnosticFields = ['description', 'details', 'i18nDetails'] as const
type BusinessDetails = Partial<Record<(typeof diagnosticFields)[number], string>>
type HttpFailure = { status?: number; code?: string; diagnostics: BusinessDetails }
const credentialPattern =
  /\b(?:oauth|bearer)\s*[:=]?\s+[a-z0-9._~+/=-]{16,}|\b(?:authorization|x-session-id|sessionId|accessToken|refreshToken|password|accessKeySecret)["']?\s*[:=]/i

export function znsWriteField(value: unknown, key: string): unknown {
  if (
    typeof value !== 'object' ||
    value === null ||
    !Object.prototype.hasOwnProperty.call(value, key)
  ) {
    return undefined
  }
  const record = value as Record<string, unknown>
  return record[key]
}

export function znsWriteIdentifier(value: unknown, sessionId?: string): string | undefined {
  return typeof value === 'string' &&
    /^[A-Za-z0-9][\w.-]{0,79}$/.test(value) &&
    (!sessionId || !value.includes(sessionId))
    ? value
    : undefined
}

function readBusinessCode(value: unknown): unknown {
  return znsWriteField(znsWriteField(value, 'error'), 'code') ?? znsWriteField(value, 'code')
}

export function hasZnsWriteBusinessCode(value: unknown): boolean {
  const code = readBusinessCode(value)
  return typeof code === 'string' && code.trim() !== ''
}

export function znsWriteBusinessCode(value: unknown, sessionId?: string): string | undefined {
  const code = znsWriteIdentifier(readBusinessCode(value), sessionId)
  return code && /^[A-Za-z]/.test(code) ? code : undefined
}

export function znsWriteBusinessDetails(value: unknown, sessionId?: string): BusinessDetails {
  const error = znsWriteField(value, 'error') ?? value
  const details: BusinessDetails = {}
  for (const field of diagnosticFields) {
    const text = znsWriteField(error, field)
    if (
      typeof text === 'string' &&
      (!sessionId || !text.includes(sessionId)) &&
      !credentialPattern.test(text)
    ) {
      details[field] = text
    }
  }
  return details
}

export function znsWriteHttpStatus(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 100 && value <= 599
    ? value
    : undefined
}

export function znsWriteHttpFailure(response: unknown, sessionId?: string): HttpFailure {
  const body = znsWriteField(response, 'data')
  return {
    status: znsWriteHttpStatus(znsWriteField(response, 'status')),
    code: znsWriteBusinessCode(body, sessionId),
    diagnostics: znsWriteBusinessDetails(body, sessionId)
  }
}

export class ZnsWriteHttpError extends ApolloError {
  readonly status?: number
  readonly businessCode?: string
  readonly diagnostics: BusinessDetails

  constructor({ status, code, diagnostics }: HttpFailure) {
    super(
      code
        ? JSON.stringify({ code, ...diagnostics })
        : status === undefined
          ? 'Management node ZNS write request failed'
          : `Management node rejected ZNS write (${status})`,
      code ?? 'ZNS_WRITE_REJECTED',
      status === undefined ? undefined : { status }
    )
    this.status = status
    this.businessCode = code
    this.diagnostics = diagnostics
  }
}
