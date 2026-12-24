import { buildPlatformServiceCardFromInventory, isRecord } from '../../platform-service.mapper'
import type { PlatformServiceCard, PlatformServiceType } from '../../platform-service.model'

type UnknownRecord = Record<string, unknown>

export interface PlatformServiceUploadResult {
  jobResult?: string
  longJobUuid?: string
  packageUuid?: string
  platformService?: PlatformServiceCard | null
  transit?: string
  uploadFileUrl?: string
}

export function getUploadString(
  record: UnknownRecord | undefined,
  key: string
): string | undefined {
  const value = record?.[key]
  return typeof value === 'string' && value ? value : undefined
}

export function parseUploadJobResult(jobResult?: string): UnknownRecord | undefined {
  if (!jobResult) {
    return undefined
  }
  try {
    const parsed: unknown = JSON.parse(jobResult)
    return isRecord(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

export function resolveSubmittedLongJobInventory(response: unknown): UnknownRecord | undefined {
  if (!isRecord(response)) {
    return undefined
  }
  if (isRecord(response.inventory)) {
    return response.inventory
  }
  return isRecord(response.longJobInventory) ? response.longJobInventory : undefined
}

export function resolveSubmittedTargetLongJobUuid(record?: UnknownRecord): string | undefined {
  const inventory = isRecord(record?.inventory) ? record.inventory : undefined
  return (
    getUploadString(record, 'realUuid') ??
    getUploadString(record, 'longJobUuid') ??
    getUploadString(inventory, 'realUuid')
  )
}

function isLongJobRecord(record: UnknownRecord): boolean {
  return Boolean(
    record.apiId ||
    record.jobName ||
    record.jobData ||
    record.jobResult ||
    record.targetResourceUuid
  )
}

export function resolvePlatformServiceUploadArtifactUuid(
  record: UnknownRecord
): string | undefined {
  const inventory = isRecord(record.inventory) ? record.inventory : undefined
  return (
    getUploadString(record, 'softwarePackageUuid') ??
    getUploadString(record, 'artifactUuid') ??
    getUploadString(record, 'packageUuid') ??
    getUploadString(record, 'targetResourceUuid') ??
    getUploadString(inventory, 'softwarePackageUuid') ??
    getUploadString(inventory, 'artifactUuid') ??
    getUploadString(inventory, 'packageUuid') ??
    getUploadString(inventory, 'targetResourceUuid') ??
    getUploadString(inventory, 'uuid') ??
    (!isLongJobRecord(record) ? getUploadString(record, 'uuid') : undefined)
  )
}

function collectUploadResponseRecords(
  response: unknown,
  jobResultRecord?: UnknownRecord
): UnknownRecord[] {
  if (!isRecord(response)) {
    return []
  }
  return [
    response,
    isRecord(response.inventory) ? response.inventory : undefined,
    isRecord(response.longJobInventory) ? response.longJobInventory : undefined,
    jobResultRecord,
    jobResultRecord && isRecord(jobResultRecord.inventory) ? jobResultRecord.inventory : undefined,
    jobResultRecord && isRecord(jobResultRecord.longJobInventory)
      ? jobResultRecord.longJobInventory
      : undefined
  ].filter(isRecord)
}

function resolvePackageUuidFromRecords(records: UnknownRecord[]): string | undefined {
  for (const record of records) {
    const uuid = resolvePlatformServiceUploadArtifactUuid(record)
    if (uuid) {
      return uuid
    }
  }
  return undefined
}

function resolveLongJobUuidFromRecords(records: UnknownRecord[]): string | undefined {
  for (const record of records) {
    const uuid = getUploadString(record, 'longJobUuid') ?? getUploadString(record, 'realUuid')
    if (uuid) {
      return uuid
    }
  }

  for (const record of records) {
    if (isLongJobRecord(record)) {
      const uuid = getUploadString(record, 'uuid')
      if (uuid) {
        return uuid
      }
    }
  }

  for (const record of records) {
    if (isLongJobRecord(record)) {
      const apiId = getUploadString(record, 'apiId')
      if (apiId) {
        return apiId
      }
    }
  }
  return undefined
}

export function mapPlatformServiceUploadResponse(
  serviceType: PlatformServiceType,
  response: unknown
): PlatformServiceUploadResult {
  const responseRecord = isRecord(response) ? response : {}
  const jobResultRecord = parseUploadJobResult(
    typeof responseRecord.jobResult === 'string' ? responseRecord.jobResult : undefined
  )
  const uploadResponseRecords = collectUploadResponseRecords(responseRecord, jobResultRecord)
  const packageUuid = resolvePackageUuidFromRecords(uploadResponseRecords)
  const longJobUuid = resolveLongJobUuidFromRecords(uploadResponseRecords)
  const inventory = isRecord(responseRecord.inventory) ? responseRecord.inventory : undefined
  const platformService = buildPlatformServiceCardFromInventory(serviceType, {
    packages: [jobResultRecord?.inventory ?? inventory].filter(Boolean),
    instances: []
  })

  return {
    ...(typeof responseRecord.jobResult === 'string'
      ? { jobResult: responseRecord.jobResult }
      : {}),
    ...(typeof responseRecord.transit === 'string' ? { transit: responseRecord.transit } : {}),
    ...(longJobUuid ? { longJobUuid } : {}),
    ...(packageUuid ? { packageUuid } : {}),
    platformService
  }
}

function resolvePlatformServiceUploadNotificationErrorMessage(
  error: unknown,
  visited = new Set<unknown>()
): string {
  if (error instanceof Error && error.message) {
    return error.message
  }
  if (typeof error === 'string' && error) {
    return error
  }
  if (!isRecord(error) || visited.has(error)) {
    return 'Upload platform service package failed'
  }
  visited.add(error)

  const code = getUploadString(error, 'code')
  const directMessage =
    getUploadString(error, 'message') ??
    getUploadString(error, 'description') ??
    getUploadString(error, 'details') ??
    getUploadString(error, 'reason')
  if (directMessage) {
    return code ? `${code}: ${directMessage}` : directMessage
  }

  for (const key of ['error', 'data', 'body', 'response']) {
    const nested = error[key]
    if (!nested) {
      continue
    }
    const responseData = key === 'response' && isRecord(nested) ? nested.data : undefined
    const message = resolvePlatformServiceUploadNotificationErrorMessage(
      responseData ?? nested,
      visited
    )
    if (message !== 'Upload platform service package failed') {
      return message
    }
  }
  return code ?? 'Upload platform service package failed'
}

function resolvePlatformServiceUploadGraphqlErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }
  if (typeof error === 'string') {
    return error
  }
  if (!isRecord(error)) {
    return 'Upload platform service package failed'
  }

  const nested = isRecord(error.error) ? error.error : undefined
  const message =
    getUploadString(error, 'message') ??
    getUploadString(nested, 'details') ??
    getUploadString(nested, 'i18nDetails') ??
    getUploadString(nested, 'description') ??
    getUploadString(nested, 'message') ??
    getUploadString(error, 'description')
  if (message) {
    return message
  }
  try {
    return JSON.stringify(error)
  } catch {
    return String(error)
  }
}

export function toPlatformServiceUploadNotificationError(error: unknown): Error {
  return error instanceof Error
    ? error
    : new Error(resolvePlatformServiceUploadNotificationErrorMessage(error))
}

export function toPlatformServiceUploadError(error: unknown): Error {
  return error instanceof Error
    ? error
    : new Error(resolvePlatformServiceUploadGraphqlErrorMessage(error))
}
