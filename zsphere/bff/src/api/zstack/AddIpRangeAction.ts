import { Injectable } from "@nestjs/common";

import { ActionAdvance } from "./base/action-advance";
import { PostActionInfo } from "./base/types";
import { IpRangeInventory } from "./types";
import { awaitZnsPortGroupWrite } from "./zns-port-group-write";

@Injectable()
export class AddIpRangeAction extends ActionAdvance {
  async call(
    params: AddIpRangeActionParam,
    _info: PostActionInfo = {},
    needRecord = true,
  ): Promise<AddIpRangeResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      AddIpRangeAction.name,
      params,
    );
    const info = { ..._info, apiId, actionId, sessionId };
    const httpRequestPromise = this.zsHttpService.post(
      `/l3-networks/${params.l3NetworkUuid}/ip-ranges`,
      {
        params: params,
        systemTags: params.systemTags,
      },
      info,
    );
    if (_info.trackWriteOutcome) {
      return awaitZnsPortGroupWrite<AddIpRangeResult>(
        this,
        info,
        httpRequestPromise,
        needRecord,
        apiRecord,
      );
    }
    return this.postAction<AddIpRangeResult>(
      info,
      httpRequestPromise,
      needRecord,
      apiRecord,
    );
  }
}

export interface AddIpRangeActionParam {
  l3NetworkUuid: string;
  name: string;
  description?: string;
  startIp: string;
  endIp: string;
  netmask: string;
  gateway?: string;
  ipRangeType?: string;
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

export interface AddIpRangeResult {
  inventory?: IpRangeInventory;
}
