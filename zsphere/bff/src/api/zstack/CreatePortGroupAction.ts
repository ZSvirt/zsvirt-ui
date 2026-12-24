import { Injectable } from "@nestjs/common";

import { ActionAdvance } from "./base/action-advance";
import { PostActionInfo } from "./base/types";
import { L3NetworkInventory } from "./types";
import { awaitZnsPortGroupWrite } from "./zns-port-group-write";

@Injectable()
export class CreatePortGroupAction extends ActionAdvance {
  async call(
    params: CreatePortGroupActionParam,
    _info: PostActionInfo = {},
    needRecord = true,
  ): Promise<CreatePortGroupResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      CreatePortGroupAction.name,
      params,
    );
    const info = { ..._info, apiId, actionId, sessionId };
    const httpRequestPromise = this.zsHttpService.post(
      `/l3-networks/port-group`,
      {
        params: params,
        systemTags: params.systemTags,
      },
      info,
    );
    if (_info.trackWriteOutcome === true) {
      return awaitZnsPortGroupWrite<CreatePortGroupResult>(
        this,
        info,
        httpRequestPromise,
        needRecord,
        apiRecord,
      );
    }
    return this.postAction<CreatePortGroupResult>(
      info,
      httpRequestPromise,
      needRecord,
      apiRecord,
    );
  }
}

export interface CreatePortGroupActionParam {
  vSwitchUuid: string;
  vlanMode?: string;
  vlan: number;
  vlanRanges?: string;
  tenantRouterUuid?: string;
  name: string;
  description?: string;
  type?: string;
  l2NetworkUuid?: string;
  category?: string;
  ipVersion?: number;
  system?: boolean;
  dnsDomain?: string;
  enableIPAM?: boolean;
  resourceUuid?: string;
  tagUuids?: any[];
  systemTags?: any[];
  userTags?: any[];
  sessionId?: string;
  accessKeyId?: string;
  accessKeySecret?: string;
  requestIp?: string;
  timeout?: number;
}

export interface CreatePortGroupResult {
  inventory?: L3NetworkInventory;
}
