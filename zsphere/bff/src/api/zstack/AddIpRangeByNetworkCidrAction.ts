import { Injectable } from "@nestjs/common";

import { ActionAdvance } from "./base/action-advance";
import { PostActionInfo } from "./base/types";
import { IpRangeInventory } from "./types";
import { awaitZnsPortGroupWrite } from "./zns-port-group-write";

@Injectable()
export class AddIpRangeByNetworkCidrAction extends ActionAdvance {
  async call(
    params: AddIpRangeByNetworkCidrActionParam,
    _info: PostActionInfo = {},
    needRecord = true,
  ): Promise<AddIpRangeByNetworkCidrResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      AddIpRangeByNetworkCidrAction.name,
      params,
    );
    const info = { ..._info, apiId, actionId, sessionId };
    const httpRequestPromise = this.zsHttpService.post(
      `/l3-networks/${params.l3NetworkUuid}/ip-ranges/by-cidr`,
      {
        params: params,
        systemTags: params.systemTags,
      },
      info,
    );
    if (_info.trackWriteOutcome) {
      return awaitZnsPortGroupWrite<AddIpRangeByNetworkCidrResult>(
        this,
        info,
        httpRequestPromise,
        needRecord,
        apiRecord,
      );
    }
    return this.postAction<AddIpRangeByNetworkCidrResult>(
      info,
      httpRequestPromise,
      needRecord,
      apiRecord,
    );
  }
}

export interface AddIpRangeByNetworkCidrActionParam {
  name: string;
  description?: string;
  l3NetworkUuid: string;
  networkCidr: string;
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

export interface AddIpRangeByNetworkCidrResult {
  inventory?: IpRangeInventory;
  inventories?: any[];
}
