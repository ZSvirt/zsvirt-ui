import { Injectable } from "@nestjs/common";

import { QueryAdvance } from "./base/query-advance";
import { QueryParam } from "./base/query-base";
import { ActionInfo } from "./base/types";
import type { LicenseAuthorizedNodeInventory } from "./types";

@Injectable()
export class QueryLicenseAuthorizedNodeAction extends QueryAdvance {
  async call(
    params: QueryParam,
    _info: ActionInfo = {},
    needRecord = true,
  ): Promise<QueryLicenseAuthorizedNodeResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      QueryLicenseAuthorizedNodeAction.name,
      params,
    );
    const httpRequestPromise = this.zsHttpService.get(
      this.buildQuery("/license-server/authorized-nodes", params),
      {
        ..._info,
        apiId,
        actionId,
        sessionId,
      },
    );
    return this.postAction<QueryLicenseAuthorizedNodeResult>(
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

export interface QueryLicenseAuthorizedNodeActionParam {
  timeout?: number;
}

export interface QueryLicenseAuthorizedNodeResult {
  inventories?: LicenseAuthorizedNodeInventory[];
  total?: number;
}
