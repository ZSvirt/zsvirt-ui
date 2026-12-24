import { Injectable } from '@nestjs/common'

import { ActionAdvance } from './base/action-advance'
import { ActionInfo } from './base/types'

@Injectable()
export class DeletePlatformServicePackageAction extends ActionAdvance {
  async call(
    params: DeletePlatformServicePackageActionParam,
    _info: ActionInfo = {},
    needRecord = true
  ): Promise<DeletePlatformServicePackageResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      DeletePlatformServicePackageAction.name,
      params
    )
    const paramString = this.genParamStringForDelete(params, [
      'systemTags',
      'userTags',
      'sessionId',
      'accessKeyId',
      'accessKeySecret',
      'requestIp',
      'timeout',
      'uuid'
    ])
    const httpRequestPromise = this.zsHttpService.delete(
      `/platform-services/packages/${params.uuid}${paramString}`,
      {
        ..._info,
        apiId,
        actionId,
        sessionId
      }
    )
    return this.postAction<DeletePlatformServicePackageResult>(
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

export interface DeletePlatformServicePackageActionParam {
  uuid: string
  deleteMode?: string
  systemTags?: unknown[]
  userTags?: unknown[]
  sessionId?: string
  accessKeyId?: string
  accessKeySecret?: string
  requestIp?: string
  timeout?: number
}

export interface DeletePlatformServicePackageResult {}
