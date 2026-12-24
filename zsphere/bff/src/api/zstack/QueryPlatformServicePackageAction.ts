import { Injectable } from '@nestjs/common'

import { QueryParam } from './base/query-base'
import { QueryAdvance } from './base/query-advance'
import { ActionInfo } from './base/types'

@Injectable()
export class QueryPlatformServicePackageAction extends QueryAdvance {
  async call(
    params: QueryParam,
    _info: ActionInfo = {},
    needRecord = true
  ): Promise<QueryPlatformServicePackageResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      QueryPlatformServicePackageAction.name,
      params
    )
    const httpRequestPromise = this.zsHttpService.get(
      this.buildQuery('/platform-services/packages', params),
      {
        ..._info,
        apiId,
        actionId,
        sessionId
      }
    )
    return this.postAction<QueryPlatformServicePackageResult>(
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

export interface QueryPlatformServicePackageResult {
  inventories?: unknown[]
  total?: number
}
