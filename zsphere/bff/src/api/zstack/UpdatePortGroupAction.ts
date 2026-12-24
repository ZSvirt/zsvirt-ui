import { Injectable } from "@nestjs/common";

import { ActionAdvance } from "./base/action-advance";
import { ActionInfo } from "./base/types";
import { L3NetworkInventory } from "./types";

@Injectable()
export class UpdatePortGroupAction extends ActionAdvance {
  async call(
    params: UpdatePortGroupActionParam,
    _info: ActionInfo = {},
    needRecord = true,
  ): Promise<UpdatePortGroupResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      UpdatePortGroupAction.name,
      params,
    );
    const httpRequestPromise = this.zsHttpService.put(
      `/l3-networks/port-group/${params.uuid}/actions`,
      {
        updatePortGroup: params,
        systemTags: params.systemTags,
      },
      {
        ..._info,
        apiId,
        actionId,
        sessionId,
      },
    );
    return this.postAction<UpdatePortGroupResult>(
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

export interface UpdatePortGroupActionParam {
  tenantRouterUuid?: string;
  uuid: string;
  name?: string;
  description?: string;
  dnsDomain?: string;
  category?: string;
  system?: boolean;
  systemTags?: any[];
  userTags?: any[];
  sessionId?: string;
  accessKeyId?: string;
  accessKeySecret?: string;
  requestIp?: string;
  timeout?: number;
}

export interface UpdatePortGroupResult {
  inventory?: L3NetworkInventory;
}
