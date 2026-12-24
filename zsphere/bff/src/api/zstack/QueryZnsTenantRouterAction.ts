import { Injectable } from '@nestjs/common'

import { QueryAdvance } from './base/query-advance'
import { QueryParam } from './base/query-base'
import { ActionInfo } from './base/types'

@Injectable()
export class QueryZnsTenantRouterAction extends QueryAdvance {
  async call(
    params: QueryParam,
    _info: ActionInfo = {},
    needRecord = true
  ): Promise<QueryZnsTenantRouterResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      QueryZnsTenantRouterAction.name,
      params
    )
    const httpRequestPromise = this.zsHttpService.get(
      this.buildQuery('/zns/tenant-routers', params),
      {
        ..._info,
        apiId,
        actionId,
        sessionId
      }
    )
    return this.postAction<QueryZnsTenantRouterResult>(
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

export interface QueryZnsTenantRouterActionParam {
  timeout?: number
}

export interface QueryZnsTenantRouterResult {
  inventories?: any[]
  total?: number
}
