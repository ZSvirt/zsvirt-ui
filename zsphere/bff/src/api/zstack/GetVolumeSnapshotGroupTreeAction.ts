import { Injectable } from '@nestjs/common'

import { QueryAdvance } from './base/query-advance'
import { ActionInfo } from './base/types'
import type { VolumeSnapshotGroupTreeInventory } from './types'

@Injectable()
export class GetVolumeSnapshotGroupTreeAction extends QueryAdvance {
  async call(
    params: GetVolumeSnapshotGroupTreeActionParam,
    _info: ActionInfo = {},
    needRecord = true
  ): Promise<GetVolumeSnapshotGroupTreeResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      GetVolumeSnapshotGroupTreeAction.name,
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
      `/volume-snapshots/group/trees${paramString}`,
      {
        ..._info,
        apiId,
        actionId,
        sessionId
      }
    )
    return this.postAction<GetVolumeSnapshotGroupTreeResult>(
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

export interface GetVolumeSnapshotGroupTreeActionParam {
  vmInstanceUuid: string
  systemTags?: any[]
  userTags?: any[]
  sessionId?: string
  accessKeyId?: string
  accessKeySecret?: string
  requestIp?: string
  timeout?: number
}

export interface GetVolumeSnapshotGroupTreeResult {
  inventories?: VolumeSnapshotGroupTreeInventory[]
}
