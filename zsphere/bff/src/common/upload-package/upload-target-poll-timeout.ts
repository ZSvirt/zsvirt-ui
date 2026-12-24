import type { Op, QueryParam } from '@/api/zstack/base/query-base'

const DEFAULT_UPLOAD_TARGET_POLL_TIMEOUT_SECONDS = 60
const UPLOAD_TARGET_POLL_TIMEOUT_RATIO = 0.8
const MILLISECONDS_PER_SECOND = 1000
const QUERY_EQUAL_OPERATOR = 'eq' as Op

interface UploadTargetPollGlobalConfig {
  defaultValue?: unknown
  value?: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parsePollTimeoutMs(value: unknown): number | undefined {
  if (typeof value !== 'number' && typeof value !== 'string') {
    return undefined
  }
  if (typeof value === 'string' && !value.trim()) {
    return undefined
  }

  const seconds = Number(value)
  if (!Number.isFinite(seconds) || seconds < 0) {
    return undefined
  }

  const timeoutMs = Math.ceil(seconds * UPLOAD_TARGET_POLL_TIMEOUT_RATIO) * MILLISECONDS_PER_SECOND
  return Number.isSafeInteger(timeoutMs) ? timeoutMs : undefined
}

function resolveConfig(inventories: unknown): UploadTargetPollGlobalConfig | undefined {
  if (!Array.isArray(inventories) || !isRecord(inventories[0])) {
    return undefined
  }
  return inventories[0]
}

export function buildUploadTargetPollTimeoutQueryParams(): QueryParam {
  return {
    conditions: [
      { key: 'category', op: QUERY_EQUAL_OPERATOR, value: 'softwarePackage' },
      {
        key: 'name',
        op: QUERY_EQUAL_OPERATOR,
        value: 'upload.max.idle.duration.in.seconds'
      }
    ]
  }
}

export function resolveUploadTargetPollTimeoutMs(inventories: unknown): number {
  const config = resolveConfig(inventories)
  return (
    parsePollTimeoutMs(config?.value) ??
    parsePollTimeoutMs(config?.defaultValue) ??
    Math.ceil(DEFAULT_UPLOAD_TARGET_POLL_TIMEOUT_SECONDS * UPLOAD_TARGET_POLL_TIMEOUT_RATIO) *
      MILLISECONDS_PER_SECOND
  )
}
