import { Injectable } from '@nestjs/common'

import { ActionAdvance } from './base/action-advance'
import { ActionInfo } from './base/types'

@Injectable()
export class UploadPlatformServicePackageAction extends ActionAdvance {
  async call(
    params: UploadPlatformServicePackageActionParam,
    _info: ActionInfo = {},
    needRecord = true
  ): Promise<UploadPlatformServicePackageResult> {
    const { systemTags, userTags, ...uploadPlatformServicePackage } = params
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      UploadPlatformServicePackageAction.name,
      params
    )
    const requestBody = {
      uploadPlatformServicePackage,
      ...(systemTags?.length ? { systemTags } : {}),
      ...(userTags?.length ? { userTags } : {})
    }
    const httpRequestPromise = this.zsHttpService.put(
      '/platform-services/packages/actions',
      requestBody,
      {
        ..._info,
        apiId,
        actionId,
        sessionId
      }
    )
    return this.postAction<UploadPlatformServicePackageResult>(
      {
        ..._info,
        apiId,
        actionId,
        sessionId
      },
      httpRequestPromise,
      needRecord,
      apiRecord
    )
  }
}

export interface UploadPlatformServicePackageActionParam {
  name: string
  serviceType: string
  artifactType?: string
  version?: string
  backupStorageUuid?: string
  url?: string
  systemTags?: unknown[]
  userTags?: unknown[]
  sessionId?: string
  accessKeyId?: string
  accessKeySecret?: string
  requestIp?: string
  timeout?: number
}

export interface UploadPlatformServicePackageResult {
  inventory?: unknown
  longJobInventory?: unknown
  jobResult?: string
  transit?: string
}
