import { Injectable } from "@nestjs/common";

import { QueryAdvance } from "./base/query-advance";
import { QueryParam } from "./base/query-base";
import { GetActionInfo } from "./base/types";
import { awaitZnsStrictQuery } from "./zns-strict-query";

@Injectable()
export class QueryL2NetworkAction extends QueryAdvance {
  async call(
    params: QueryParam,
    _info: GetActionInfo = {},
    needRecord = true,
  ): Promise<QueryL2NetworkResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      QueryL2NetworkAction.name,
      params,
    );
    const info = { ..._info, apiId, actionId, sessionId };
    const httpRequestPromise = this.zsHttpService.get(
      this.buildQuery("/l2-networks", params),
      info,
    );
    return info.throwOnPermissionDenied || info.signal
      ? awaitZnsStrictQuery<QueryL2NetworkResult>(
          this,
          info,
          httpRequestPromise,
          needRecord,
          apiRecord,
        )
      : this.postAction<QueryL2NetworkResult>(
          info,
          httpRequestPromise,
          needRecord,
          apiRecord,
        );
  }
}

export interface QueryL2NetworkActionParam {
  timeout?: number;
}

export interface QueryL2NetworkResult {
  inventories?: any[];
  total?: number;
}
