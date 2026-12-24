import { Inject, Injectable } from '@nestjs/common'
import { get as _get } from 'lodash'

import { UploadPackageLongJobService } from '@/common/upload-package/upload-package-long-job.service'
import { resolveUploadPackageUploadUrl } from '@/common/upload-package/upload-package-target'
import ZQL, { ZOp } from '@/common/zql/index'

import { isRecord } from '../../platform-service.mapper'
import {
  PLATFORM_SERVICE_UPLOAD_JOB_NAME,
  PLATFORM_SERVICE_UPLOAD_RESOURCE_TYPE,
  UploadPlatformServicePackageExecutor
} from './upload-platform-service-package.executor'
import {
  getUploadString,
  resolvePlatformServiceUploadArtifactUuid,
  resolveSubmittedLongJobInventory,
  resolveSubmittedTargetLongJobUuid,
  toPlatformServiceUploadError,
  toPlatformServiceUploadNotificationError,
  type PlatformServiceUploadResult
} from './upload-platform-service-package.mapper'
import {
  UploadPlatformServicePackageInput,
  UploadPlatformServicePackageResult
} from './upload-platform-service-package.model'

type UploadJobResult = Record<string, any>
type PlatformServiceUploadSubmission =
  | {
      kind: 'local'
      response: unknown
    }
  | {
      kind: 'url'
      result: PlatformServiceUploadResult
    }

const DEFAULT_PLATFORM_SERVICE_UPLOAD_TARGET_TIMEOUT_MS = 120_000
const PLATFORM_SERVICE_UPLOAD_RESOURCE_TYPES = ['PlatformServicePackageVO', 'SoftwarePackageVO']
const PLATFORM_SERVICE_UPLOAD_TAG_PATTERNS = ['uploadUrl::%', 'uploadFileUrl::%']

@Injectable()
export class PlatformServiceUploadLongJobService extends UploadPackageLongJobService {
  @Inject() private readonly executor: UploadPlatformServicePackageExecutor

  private get platformPollTimeoutMs(): number {
    const configured = Number(process.env.ZSV_PLATFORM_SERVICE_UPLOAD_TARGET_TIMEOUT_MS)
    return Number.isFinite(configured) && configured > 0
      ? configured
      : DEFAULT_PLATFORM_SERVICE_UPLOAD_TARGET_TIMEOUT_MS
  }

  uploadPlatformServicePackage(
    input: UploadPlatformServicePackageInput,
    sessionId: string
  ): Promise<UploadPlatformServicePackageResult> {
    const actionId = input.action.actionId
    const { actionPayload, jobData } = this.executor.prepare(input.payload)

    return super.customCall<PlatformServiceUploadSubmission, UploadPlatformServicePackageResult>(
      input.action.name,
      PLATFORM_SERVICE_UPLOAD_JOB_NAME,
      jobData,
      actionId,
      input.payload.url,
      PLATFORM_SERVICE_UPLOAD_RESOURCE_TYPE,
      {
        pollTimeoutMs: this.platformPollTimeoutMs,
        targetReadinessPolling: false,
        submit: async context => {
          if (context.isLocalUpload) {
            const response = await this.executor.submitLocalPackage(actionPayload, {
              ...context.actionInfo,
              apiId: actionId
            })
            const inventory = resolveSubmittedLongJobInventory(response)
            const longJobUuid =
              getUploadString(inventory, 'uuid') ?? getUploadString(inventory, 'apiId')
            if (!longJobUuid) {
              throw new Error('Platform service package upload action did not return long job uuid')
            }
            return {
              response: {
                kind: 'local',
                response
              },
              longJobUuid,
              longJobQueryUuid: getUploadString(inventory, 'apiId') ?? actionId
            }
          }

          const result = await this.executor.uploadUrlPackage(
            input.payload,
            actionPayload,
            context.actionInfo
          )
          if (!result.longJobUuid) {
            throw new Error('Platform service package upload action did not return long job uuid')
          }
          return {
            response: {
              kind: 'url',
              result
            },
            longJobUuid: result.longJobUuid
          }
        },
        normalizeTarget: (jobResult, context) =>
          this.normalizePlatformUploadTarget(jobResult, context.actionId),
        complete: async context => {
          if (context.response.kind === 'url') {
            return {
              actionId,
              ...context.response.result
            }
          }

          if (!context.uploadResult || !input.payload.hash) {
            throw new Error(
              'Platform service package upload action did not return an upload target'
            )
          }
          const longJobUuid =
            resolveSubmittedTargetLongJobUuid(context.uploadResult.jobResult) ?? context.longJobUuid
          const packageUuid = resolvePlatformServiceUploadArtifactUuid(
            context.uploadResult.jobResult
          )
          const uploadFileUrl = resolveUploadPackageUploadUrl(context.uploadResult.jobResult)

          if (!packageUuid || !uploadFileUrl) {
            throw new Error(
              'Platform service package upload action did not return an upload target'
            )
          }

          await this.executor.registerUploadSession({
            actionName: input.action.name,
            actionPayload,
            jobData,
            longJobUuid,
            packageUuid,
            payload: input.payload,
            sessionId,
            uploadFileUrl
          })

          return {
            actionId,
            jobResult: context.uploadResult.serializedJobResult,
            transit: context.uploadResult.transit,
            longJobUuid,
            packageUuid,
            uploadFileUrl
          }
        },
        normalizeError: (error, target) =>
          target === 'notification'
            ? toPlatformServiceUploadNotificationError(error)
            : toPlatformServiceUploadError(error)
      }
    )
  }

  private async normalizePlatformUploadTarget(
    jobResult: UploadJobResult,
    actionId: string
  ): Promise<UploadJobResult> {
    const inventory = isRecord(jobResult.inventory) ? jobResult.inventory : {}
    jobResult.inventory = inventory
    const artifactUuid = resolvePlatformServiceUploadArtifactUuid(jobResult)
    let uploadUrl = resolveUploadPackageUploadUrl(jobResult)

    if (!uploadUrl && artifactUuid) {
      uploadUrl = await this.getUploadUrlFromSystemTag(artifactUuid, actionId)
    }
    if (!artifactUuid) {
      throw new Error('Upload package long job result is missing software package uuid')
    }
    if (!uploadUrl) {
      throw new Error('Upload package long job result is missing upload target')
    }

    inventory.uuid = inventory.uuid ?? artifactUuid
    inventory.softwarePackageUuid = artifactUuid
    inventory.artifactUuid = artifactUuid
    inventory.uploadFileUrl = uploadUrl
    inventory.softwarePackageUploadUrl = uploadUrl
    inventory.uploadUrl = uploadUrl
    jobResult.softwarePackageUuid = artifactUuid
    jobResult.artifactUuid = artifactUuid
    jobResult.softwarePackageUploadUrl = uploadUrl
    jobResult.uploadFileUrl = uploadUrl
    jobResult.uploadUrl = uploadUrl

    return jobResult
  }

  private async getUploadUrlFromSystemTag(
    resourceUuid: string,
    actionId: string
  ): Promise<string | undefined> {
    for (const resourceType of PLATFORM_SERVICE_UPLOAD_RESOURCE_TYPES) {
      for (const tagPattern of PLATFORM_SERVICE_UPLOAD_TAG_PATTERNS) {
        const zql = ZQL.stringify({
          tableName: 'systemTag',
          fields: ['resourceUuid', 'tag'],
          condition: {
            resourceType,
            resourceUuid,
            tag: {
              [ZOp.like]: tagPattern
            }
          }
        })
        const { results } = await this.zqlService.call(zql, {
          sessionId: this.sessionId,
          actionId
        })
        const tag = _get(results, ['0', 'inventories', '0', 'tag'], '')
        if (typeof tag === 'string' && tag) {
          return tag.split('::')[1]
        }
      }
    }
    return undefined
  }
}
