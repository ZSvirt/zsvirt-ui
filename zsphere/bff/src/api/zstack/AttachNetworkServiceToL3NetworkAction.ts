import { Injectable } from "@nestjs/common";

import { ActionAdvance } from "./base/action-advance";
import { PostActionInfo } from "./base/types";
import { L3NetworkInventory } from "./types";
import { awaitZnsPortGroupWrite } from "./zns-port-group-write";

@Injectable()
export class AttachNetworkServiceToL3NetworkAction extends ActionAdvance {
  async call(
    params: AttachNetworkServiceToL3NetworkActionParam,
    _info: PostActionInfo = {},
    needRecord = true,
  ): Promise<AttachNetworkServiceToL3NetworkResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      AttachNetworkServiceToL3NetworkAction.name,
      params,
    );
    const httpRequestPromise = this.zsHttpService.post(
      `/l3-networks/${params.l3NetworkUuid}/network-services`,
      {
        params: params,
        systemTags: params.systemTags,
      },
      {
        ..._info,
        apiId,
        actionId,
        sessionId,
      },
    );
    if (_info.trackWriteOutcome) {
      return awaitZnsPortGroupWrite<AttachNetworkServiceToL3NetworkResult>(
        this,
        { ..._info, apiId, actionId, sessionId },
        httpRequestPromise,
        needRecord,
        apiRecord,
      );
    }
    return this.postAction<AttachNetworkServiceToL3NetworkResult>(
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

export interface AttachNetworkServiceToL3NetworkActionParam {
  l3NetworkUuid: string;
  networkServices: any;
  systemTags?: any[];
  userTags?: any[];
  sessionId?: string;
  accessKeyId?: string;
  accessKeySecret?: string;
  requestIp?: string;
  timeout?: number;
}

export interface AttachNetworkServiceToL3NetworkResult {
  inventory?: L3NetworkInventory;
}
