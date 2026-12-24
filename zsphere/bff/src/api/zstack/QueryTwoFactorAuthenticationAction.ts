import { Injectable } from '@nestjs/common';
import { ActionInfo } from './base/types';


import { QueryParam } from './base/query-base'
      import { QueryAdvance } from './base/query-advance'

@Injectable()
export class QueryTwoFactorAuthenticationAction extends QueryAdvance {

  async call(params: QueryParam, _info: ActionInfo = {},needRecord = true): Promise<QueryTwoFactorAuthenticationResult> {
  const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
    _info,
    needRecord,
    QueryTwoFactorAuthenticationAction.name,
    params,
  );
    const httpRequestPromise =  this.zsHttpService.get(this.buildQuery('/twofactorauthentication/secrets', params), {
      ..._info,
      apiId,
      actionId,
      sessionId,
    });
  return this.postAction<QueryTwoFactorAuthenticationResult>(
    {
      ..._info,
      apiId,
      actionId,
      sessionId,
    },
    httpRequestPromise,
    needRecord,
    apiRecord,
  );
  }
}

export interface QueryTwoFactorAuthenticationActionParam {

  timeout?: number;
}

export interface QueryTwoFactorAuthenticationResult {
  inventories?: any[];  total?: number;}
