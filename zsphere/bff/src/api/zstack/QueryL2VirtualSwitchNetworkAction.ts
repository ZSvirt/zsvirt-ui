import { Injectable } from "@nestjs/common";

import { QueryAdvance } from "./base/query-advance";
import { QueryParam } from "./base/query-base";
import { GetActionInfo } from "./base/types";
import { awaitZnsStrictQuery } from "./zns-strict-query";

@Injectable()
export class QueryL2VirtualSwitchNetworkAction extends QueryAdvance {
  async call(
    params: QueryParam,
    _info: GetActionInfo = {},
    needRecord = true,
  ): Promise<QueryL2VirtualSwitchNetworkResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      QueryL2VirtualSwitchNetworkAction.name,
      params,
    );
    const info = { ..._info, apiId, actionId, sessionId };
    const httpRequestPromise = this.zsHttpService.get(
      this.buildQuery("/l2-networks/virtual-switch", params),
      info,
    );
    return info.throwOnPermissionDenied || info.signal
      ? awaitZnsStrictQuery<QueryL2VirtualSwitchNetworkResult>(
          this,
          info,
          httpRequestPromise,
          needRecord,
          apiRecord,
        )
      : this.postAction<QueryL2VirtualSwitchNetworkResult>(
          info,
          httpRequestPromise,
          needRecord,
          apiRecord,
        );
  }
}

export interface QueryL2VirtualSwitchNetworkActionParam {
  timeout?: number;
}

export interface QueryL2VirtualSwitchNetworkResult {
  inventories?: any[];
  total?: number;
}
