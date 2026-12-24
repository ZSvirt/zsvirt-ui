import { Injectable } from '@nestjs/common'

import { ActionAdvance } from './base/action-advance'
import { ActionInfo } from './base/types'

@Injectable()
export class UndeployPlatformServiceAction extends ActionAdvance {
  async call(
    params: UndeployPlatformServiceActionParam,
    _info: ActionInfo = {},
    needRecord = true
  ): Promise<UndeployPlatformServiceResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      UndeployPlatformServiceAction.name,
      params
    )
    const httpRequestPromise = this.zsHttpService.put(
      `/platform-services/instances/${params.uuid}/actions`,
      {
        undeployPlatformService: params,
        systemTags: params.systemTags
      },
      {
        ..._info,
        apiId,
        actionId,
        sessionId
      }
    )
    return this.postAction<UndeployPlatformServiceResult>(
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

export interface UndeployPlatformServiceActionParam {
  uuid: string
  systemTags?: unknown[]
  userTags?: unknown[]
  sessionId?: string
  accessKeyId?: string
  accessKeySecret?: string
  requestIp?: string
  timeout?: number
}

export interface UndeployPlatformServiceResult {
  inventory?: unknown
}
