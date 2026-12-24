import { Injectable } from '@nestjs/common'

import { QueryAdvance } from './base/query-advance'
import { ActionInfo } from './base/types'

@Injectable()
export class GetPlatformServiceVmInstancesAction extends QueryAdvance {
  async call(
    params: GetPlatformServiceVmInstancesActionParam,
    _info: ActionInfo = {},
    needRecord = true
  ): Promise<GetPlatformServiceVmInstancesResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      GetPlatformServiceVmInstancesAction.name,
      params
    )
    const httpRequestPromise = this.zsHttpService.get(
      `/platform-services/instances/${params.uuid}/vm-instances`,
      {
        ..._info,
        apiId,
        actionId,
        sessionId
      }
    )
    return this.postAction<GetPlatformServiceVmInstancesResult>(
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

export interface GetPlatformServiceVmInstancesActionParam {
  uuid: string
  systemTags?: unknown[]
  userTags?: unknown[]
  sessionId?: string
  accessKeyId?: string
  accessKeySecret?: string
  requestIp?: string
  timeout?: number
}

export interface GetPlatformServiceVmInstancesResult {
  inventories?: unknown[]
}
