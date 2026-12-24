import { Injectable } from '@nestjs/common'

import { ActionAdvance } from './base/action-advance'
import { ActionInfo } from './base/types'

@Injectable()
export class DeployPlatformServiceAction extends ActionAdvance {
  async call(
    params: DeployPlatformServiceActionParam,
    _info: ActionInfo = {},
    needRecord = true
  ): Promise<DeployPlatformServiceResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      DeployPlatformServiceAction.name,
      params
    )
    const httpRequestPromise = this.zsHttpService.put(
      `/platform-services/packages/${params.packageUuid}/actions`,
      {
        deployPlatformService: params,
        systemTags: params.systemTags
      },
      {
        ..._info,
        apiId,
        actionId,
        sessionId
      }
    )
    return this.postAction<DeployPlatformServiceResult>(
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

export interface DeployPlatformServiceActionParam {
  packageUuid: string
  name: string
  zoneUuid?: string
  clusterUuid: string
  hostUuid?: string
  cpuNum: number
  memorySize: number
  diskSize?: number
  primaryStorageUuid?: string
  primaryStorageUuidForRootVolume?: string
  l3NetworkUuid?: string
  l3NetworkUuids?: string[]
  portGroupUuid?: string
  ipAllocationMode?: string
  ipAddress?: string
  staticIp?: string
  netmask?: string
  gateway?: string
  allocatorStrategy?: string
  language?: string
  systemTags?: unknown[]
  userTags?: unknown[]
  sessionId?: string
  accessKeyId?: string
  accessKeySecret?: string
  requestIp?: string
  timeout?: number
}

export interface DeployPlatformServiceResult {
  inventory?: unknown
}
