import { Injectable } from '@nestjs/common'

import { QueryAdvance } from './base/query-advance'
import { ActionInfo } from './base/types'

@Injectable()
export class GetZlrUninstallPrecheckAction extends QueryAdvance {
  async call(
    params: GetZlrUninstallPrecheckActionParam,
    _info: ActionInfo = {},
    needRecord = false
  ): Promise<GetZlrUninstallPrecheckResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      GetZlrUninstallPrecheckAction.name,
      params
    )
    const httpRequestPromise = this.zsHttpService.get(
      `/platform-services/instances/${encodeURIComponent(params.uuid)}/zlr-uninstall-precheck`,
      { ..._info, apiId, actionId, sessionId }
    )
    return this.postAction<GetZlrUninstallPrecheckResult>(
      { ..._info, apiId, actionId, sessionId },
      httpRequestPromise,
      needRecord,
      apiRecord
    )
  }
}

export interface GetZlrUninstallPrecheckActionParam {
  uuid: string
}

export interface GetZlrUninstallPrecheckResult {
  canShutdown: boolean
  hasReplicationTasks: boolean
  replicationTaskCount: number
}
