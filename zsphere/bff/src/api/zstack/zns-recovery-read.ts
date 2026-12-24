import type { AxiosError } from 'axios'

const interruptedReadCodes = new Set([
  'ECONNRESET',
  'ECONNABORTED',
  'ETIMEDOUT',
  'EPIPE',
  'ECONNREFUSED',
  'EAI_AGAIN',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ERR_NETWORK'
])

export function isZnsRecoveryReadUnavailable(
  { code, response }: AxiosError<{ error?: { code?: unknown } }>,
  signal?: AbortSignal
): boolean {
  if (!response) {
    return Boolean(
      code && (interruptedReadCodes.has(code) || (code === 'ERR_CANCELED' && signal?.aborted))
    )
  }
  const managementCode = response.data?.error?.code
  if (typeof managementCode === 'string' && managementCode.trim()) {
    return false
  }
  return [429, 502, 503, 504].includes(response.status)
}
