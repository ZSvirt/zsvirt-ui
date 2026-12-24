import { Inject, Injectable } from '@nestjs/common'

import type { ActionInfo } from '@/api/zstack/base/types'
import {
  UploadPlatformServicePackageAction,
  type UploadPlatformServicePackageActionParam
} from '@/api/zstack/UploadPlatformServicePackageAction'
import {
  type AcknowledgeUploadChunkPayload,
  UploadSessionService
} from '@/upload-session/upload-session.service'

import { requirePlatformServiceType } from '../../platform-service.mapper'
import {
  mapPlatformServiceUploadResponse,
  type PlatformServiceUploadResult
} from './upload-platform-service-package.mapper'
import { UploadPlatformServicePackagePayload } from './upload-platform-service-package.model'

export const PLATFORM_SERVICE_UPLOAD_JOB_NAME = 'APIUploadPlatformServicePackageMsg'
export const PLATFORM_SERVICE_UPLOAD_RESOURCE_TYPE = 'PlatformService'

export interface PreparedPlatformServicePackageUpload {
  actionPayload: UploadPlatformServicePackageActionParam
  jobData: string
}

export interface RegisterPlatformServicePackageUpload {
  actionName: string
  actionPayload: UploadPlatformServicePackageActionParam
  jobData: string
  longJobUuid: string
  packageUuid: string
  payload: UploadPlatformServicePackagePayload
  sessionId: string
  uploadFileUrl: string
}

function isLocalPlatformServiceUpload(url?: string): boolean {
  return url?.startsWith('upload://') ?? false
}

function isQcow2FileName(value?: string): boolean {
  return value?.trim().toLowerCase().endsWith('.qcow2') ?? false
}

function validatePlatformServiceUploadPayload(payload: UploadPlatformServicePackagePayload): void {
  const packageName = payload.packageName ?? payload.name
  if (!isQcow2FileName(packageName)) {
    throw new Error('Platform service package must be a .qcow2 file.')
  }

  if (isLocalPlatformServiceUpload(payload.url)) {
    if (!payload.hash || !isQcow2FileName(payload.fileName)) {
      throw new Error('Missing platform service local package metadata.')
    }
    if (!Number.isSafeInteger(payload.fileSize) || Number(payload.fileSize) <= 0) {
      throw new Error('Platform service local package file size is invalid.')
    }
    return
  }

  try {
    const packageUrl = new URL(payload.url ?? '')
    if (
      !['http:', 'https:'].includes(packageUrl.protocol) ||
      !isQcow2FileName(packageUrl.pathname)
    ) {
      throw new Error()
    }
  } catch {
    throw new Error('Platform service package URL must be an http(s) .qcow2 URL.')
  }
}

function buildPlatformServiceUploadPayload(
  payload: UploadPlatformServicePackagePayload
): UploadPlatformServicePackageActionParam {
  const name = payload.packageName ?? payload.name
  if (!name || !payload.url) {
    throw new Error('Missing platform service package upload parameters.')
  }

  return {
    name,
    serviceType: payload.serviceType,
    artifactType: 'Qcow2',
    ...(payload.backupStorageUuid ? { backupStorageUuid: payload.backupStorageUuid } : {}),
    url: payload.url,
    ...(payload.version ? { version: payload.version } : {})
  }
}

@Injectable()
export class UploadPlatformServicePackageExecutor {
  @Inject() private readonly uploadPackageAction: UploadPlatformServicePackageAction
  @Inject() private readonly uploadSessionService: UploadSessionService

  prepare(payload: UploadPlatformServicePackagePayload): PreparedPlatformServicePackageUpload {
    validatePlatformServiceUploadPayload(payload)
    const actionPayload = buildPlatformServiceUploadPayload(payload)
    return {
      actionPayload,
      jobData: JSON.stringify({
        ...actionPayload,
        ...(payload.hash ? { hash: payload.hash } : {})
      })
    }
  }

  submitLocalPackage(
    payload: UploadPlatformServicePackageActionParam,
    actionInfo: ActionInfo
  ): Promise<unknown> {
    return this.uploadPackageAction.call(payload, actionInfo)
  }

  async uploadUrlPackage(
    payload: UploadPlatformServicePackagePayload,
    actionPayload: UploadPlatformServicePackageActionParam,
    actionInfo: ActionInfo = {}
  ): Promise<PlatformServiceUploadResult> {
    const serviceType = requirePlatformServiceType(payload.serviceType)
    const response = await this.uploadPackageAction.call(
      {
        ...actionPayload,
        serviceType,
        ...(payload.hash ? { hash: payload.hash } : {})
      },
      actionInfo
    )

    return mapPlatformServiceUploadResponse(serviceType, response)
  }

  async registerUploadSession(input: RegisterPlatformServicePackageUpload): Promise<void> {
    await this.uploadSessionService.register(input.sessionId, {
      uploadType: 'platformServicePackage',
      hash: input.payload.hash!,
      fileName: input.payload.fileName ?? input.actionPayload.name,
      fileSize: input.payload.fileSize,
      lastModified: input.payload.lastModified,
      longJobUuid: input.longJobUuid,
      artifactUuid: input.packageUuid,
      uploadUrl: input.uploadFileUrl,
      offset: 0,
      status: 'UPLOADING',
      jobName: PLATFORM_SERVICE_UPLOAD_JOB_NAME,
      jobData: input.jobData,
      actionName: input.actionName,
      resourceType: PLATFORM_SERVICE_UPLOAD_RESOURCE_TYPE
    })
  }

  async acknowledgeChunk(
    sessionId: string,
    longJobUuid: string,
    acknowledgedRange: AcknowledgeUploadChunkPayload
  ): Promise<void> {
    await this.uploadSessionService.acknowledgeChunk(sessionId, longJobUuid, acknowledgedRange)
  }

  async complete(sessionId: string, longJobUuid: string): Promise<void> {
    await this.uploadSessionService.update(sessionId, longJobUuid, {
      status: 'COMPLETED'
    })
  }
}
