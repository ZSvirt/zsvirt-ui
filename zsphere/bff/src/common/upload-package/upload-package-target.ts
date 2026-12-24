import { get as _get } from 'lodash'

import type { ZQLService } from '@/api/zstack/base/zql-query'
import ZQL, { ZOp } from '@/common/zql/index'

import { UploadPackageTargetNotReadyError } from './upload-package-target-not-ready.error'

type ZqlActionInfo = Parameters<ZQLService['call']>[1]

export type UploadPackageJobResultRecord = Record<string, any>

export interface UploadPackageTarget {
  artifactUuid?: string
  uploadUrl?: string
}

export function normalizeUploadPackageDetails(
  details: UploadPackageJobResultRecord
): UploadPackageJobResultRecord {
  const artifactUuid = resolveUploadPackageArtifactUuid(details)
  const uploadUrl = resolveUploadPackageUploadUrl(details)

  return {
    ...details,
    ...(artifactUuid
      ? {
          softwarePackageUuid: artifactUuid,
          artifactUuid
        }
      : {}),
    ...(uploadUrl
      ? {
          softwarePackageUploadUrl: uploadUrl,
          uploadFileUrl: uploadUrl,
          uploadUrl
        }
      : {})
  }
}

export async function normalizeUploadPackageJobResult(
  jobResult: UploadPackageJobResultRecord,
  zqlService: Pick<ZQLService, 'call'>,
  actionInfo?: ZqlActionInfo
): Promise<UploadPackageJobResultRecord> {
  const inventory = ensureUploadPackageInventory(jobResult)
  const target = await resolveUploadPackageTarget(jobResult, zqlService, actionInfo)

  if (!target.artifactUuid) {
    throw new UploadPackageTargetNotReadyError(
      'Upload package long job result is missing software package uuid'
    )
  }
  if (!target.uploadUrl) {
    throw new UploadPackageTargetNotReadyError(
      'Upload package long job result is missing upload target'
    )
  }

  inventory.uuid = inventory.uuid ?? target.artifactUuid
  inventory.softwarePackageUuid = target.artifactUuid
  inventory.artifactUuid = target.artifactUuid
  inventory.uploadFileUrl = target.uploadUrl
  inventory.softwarePackageUploadUrl = target.uploadUrl
  inventory.uploadUrl = target.uploadUrl
  jobResult.softwarePackageUuid = target.artifactUuid
  jobResult.artifactUuid = target.artifactUuid
  jobResult.softwarePackageUploadUrl = target.uploadUrl
  jobResult.uploadFileUrl = target.uploadUrl
  jobResult.uploadUrl = target.uploadUrl

  return jobResult
}

export async function resolveUploadPackageTarget(
  jobResult: UploadPackageJobResultRecord,
  zqlService?: Pick<ZQLService, 'call'>,
  actionInfo?: ZqlActionInfo
): Promise<UploadPackageTarget> {
  const artifactUuid = resolveUploadPackageArtifactUuid(jobResult)
  let uploadUrl = resolveUploadPackageUploadUrl(jobResult)
  if (!uploadUrl && artifactUuid && zqlService) {
    uploadUrl = await getUploadPackageUrlFromSystemTag(zqlService, artifactUuid, actionInfo)
  }

  return {
    ...(artifactUuid ? { artifactUuid } : {}),
    ...(uploadUrl ? { uploadUrl } : {})
  }
}

export function resolveUploadPackageArtifactUuid(
  jobResult: UploadPackageJobResultRecord
): string | undefined {
  const inventory = ensureUploadPackageInventory(jobResult)
  const rootUuid = isLongJobRecord(jobResult) ? undefined : toStringValue(jobResult.uuid)
  return (
    toStringValue(jobResult.softwarePackageUuid) ??
    toStringValue(jobResult.artifactUuid) ??
    rootUuid ??
    toStringValue(inventory.softwarePackageUuid) ??
    toStringValue(inventory.artifactUuid) ??
    toStringValue(inventory.uuid)
  )
}

export function resolveUploadPackageUploadUrl(
  jobResult: UploadPackageJobResultRecord
): string | undefined {
  const inventory = ensureUploadPackageInventory(jobResult)
  return (
    toStringValue(jobResult.softwarePackageUploadUrl) ??
    toStringValue(jobResult.uploadFileUrl) ??
    toStringValue(jobResult.uploadUrl) ??
    toStringValue(inventory.softwarePackageUploadUrl) ??
    toStringValue(inventory.uploadFileUrl) ??
    toStringValue(inventory.uploadUrl)
  )
}

async function getUploadPackageUrlFromSystemTag(
  zqlService: Pick<ZQLService, 'call'>,
  resourceUuid: string,
  actionInfo?: ZqlActionInfo
): Promise<string | undefined> {
  const zql = ZQL.stringify({
    tableName: 'systemTag',
    fields: ['resourceUuid', 'tag'],
    condition: {
      resourceType: 'SoftwarePackageVO',
      resourceUuid,
      tag: {
        [ZOp.like]: 'uploadUrl::%'
      }
    }
  })

  const { results } = await zqlService.call(zql, actionInfo)
  const uploadFileUrl = _get(results, ['0', 'inventories', '0', 'tag'], '')
  return typeof uploadFileUrl === 'string' && uploadFileUrl
    ? uploadFileUrl.split('::')[1]
    : undefined
}

function ensureUploadPackageInventory(
  jobResult: UploadPackageJobResultRecord
): UploadPackageJobResultRecord {
  if (!jobResult.inventory || typeof jobResult.inventory !== 'object') {
    jobResult.inventory = {}
  }
  return jobResult.inventory
}

function isLongJobRecord(record: UploadPackageJobResultRecord): boolean {
  return Boolean(record.apiId || record.jobName || record.jobData || record.jobResult)
}

function toStringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined
}
