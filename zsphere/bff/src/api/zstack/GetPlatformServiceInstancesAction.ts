import { Injectable } from '@nestjs/common'

import { QueryAdvance } from './base/query-advance'
import { ActionInfo } from './base/types'

@Injectable()
export class GetPlatformServiceInstancesAction extends QueryAdvance {
  async call(
    params: GetPlatformServiceInstancesActionParam,
    _info: ActionInfo = {},
    needRecord = true
  ): Promise<GetPlatformServiceInstancesResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      GetPlatformServiceInstancesAction.name,
      params
    )
    const paramString = this.genParamStringForGet(params, [
      'systemTags',
      'userTags',
      'sessionId',
      'accessKeyId',
      'accessKeySecret',
      'requestIp',
      'timeout'
    ])
    const httpRequestPromise = this.zsHttpService.get(
      `/platform-services/instances${paramString}`,
      {
        ..._info,
        apiId,
        actionId,
        sessionId
      }
    )
    return this.postAction<GetPlatformServiceInstancesResult>(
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

export interface GetPlatformServiceInstancesActionParam {
  uuid?: string
  serviceType?: string
  state?: string
  healthStatus?: string
  systemTags?: unknown[]
  userTags?: unknown[]
  sessionId?: string
  accessKeyId?: string
  accessKeySecret?: string
  requestIp?: string
  timeout?: number
}

export interface GetPlatformServiceInstancesResult {
  inventories?: unknown[]
}
