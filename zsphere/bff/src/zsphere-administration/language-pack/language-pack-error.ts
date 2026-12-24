import { HttpException } from '@nestjs/common'

const statusByCode = {
  INVALID_REQUEST: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  FEATURE_DISABLED: 404,
  PACK_NOT_FOUND: 404,
  TEMPLATE_CHANGED: 409,
  PACK_EXISTS: 409,
  REVISION_CONFLICT: 409,
  FILE_TOO_LARGE: 413,
  INVALID_PACK: 422,
  UNSUPPORTED_LOCALE: 422,
  TEMPLATE_UNAVAILABLE: 503,
  PACK_UNAVAILABLE: 503
} as const

export interface LanguagePackIssues {
  issues: Array<{ code: string; key?: string }>
  issueCount: number
}

export class LanguagePackError extends HttpException {
  constructor(
    readonly code: keyof typeof statusByCode,
    options?: { cause?: unknown; details?: LanguagePackIssues }
  ) {
    super({ code, ...options?.details }, statusByCode[code], { cause: options?.cause })
  }
}

export function getLanguagePackDatabaseCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('original' in error)) return undefined
  const driver = error.original
  if (typeof driver !== 'object' || driver === null || !('code' in driver)) return undefined
  return typeof driver.code === 'string' && /^[A-Z0-9_]{1,64}$/.test(driver.code)
    ? driver.code
    : undefined
}
