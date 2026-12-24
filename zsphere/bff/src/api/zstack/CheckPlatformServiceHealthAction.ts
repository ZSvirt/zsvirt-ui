import { Injectable } from '@nestjs/common'

import { ActionAdvance } from './base/action-advance'
import { ActionInfo } from './base/types'
import type { PlatformServiceInstanceInventory } from './types'

@Injectable()
export class CheckPlatformServiceHealthAction extends ActionAdvance {
  async call(
    params: CheckPlatformServiceHealthActionParam,
    _info: ActionInfo = {},
    needRecord = true
  ): Promise<CheckPlatformServiceHealthResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      CheckPlatformServiceHealthAction.name,
      params
    )
    const httpRequestPromise = this.zsHttpService.put(
      `/platform-services/instances/${params.uuid}/actions`,
      {
        checkPlatformServiceHealth: params,
        systemTags: params.systemTags
      },
      {
        ..._info,
        apiId,
        actionId,
        sessionId
      }
    )
    return this.postAction<CheckPlatformServiceHealthResult>(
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

export interface CheckPlatformServiceHealthActionParam {
  uuid: string
  systemTags?: unknown[]
  userTags?: unknown[]
  sessionId?: string
  accessKeyId?: string
  accessKeySecret?: string
  requestIp?: string
  timeout?: number
}

export interface CheckPlatformServiceHealthResult {
  inventory?: PlatformServiceInstanceInventory
}
