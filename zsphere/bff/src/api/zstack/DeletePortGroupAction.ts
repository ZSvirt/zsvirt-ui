import { Injectable } from "@nestjs/common";

import { ActionAdvance } from "./base/action-advance";
import { ActionInfo } from "./base/types";
import {
  compensateZnsPortGroupDelete,
  type PortGroupProbe,
} from "./zns-port-group-delete";

@Injectable()
export class DeletePortGroupAction extends ActionAdvance {
  async call(
    params: DeletePortGroupActionParam,
    _info: ActionInfo = {},
    needRecord = true,
  ): Promise<DeletePortGroupResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      DeletePortGroupAction.name,
      params,
    );
    const paramString = this.genParamStringForDelete(params, [
      "systemTags",
      "userTags",
      "sessionId",
      "accessKeyId",
      "accessKeySecret",
      "requestIp",
      "timeout",
      "uuid",
    ]);
    const httpRequestPromise = this.zsHttpService.delete(
      `/l3-networks/port-group/${params.uuid}${paramString}`,
      {
        ..._info,
        apiId,
        actionId,
        sessionId,
      },
    );
    return this.postAction<DeletePortGroupResult>(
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

  compensate(
    params: Pick<DeletePortGroupActionParam, "uuid">,
    info: ActionInfo,
    probe: PortGroupProbe,
  ): Promise<DeletePortGroupResult> {
    const sessionId = info.sessionId ?? this.getSessionId();
    if (!sessionId) {
      throw new Error("ZNS port-group compensation requires the original session");
    }
    if (!/^[a-z0-9-]+$/i.test(params.uuid)) {
      throw new Error("Invalid ZNS port-group UUID");
    }
    return compensateZnsPortGroupDelete(this, params, { ...info, sessionId }, probe);
  }
}

export interface DeletePortGroupActionParam {
  uuid: string;
  deleteMode?: string;
  systemTags?: any[];
  userTags?: any[];
  sessionId?: string;
  accessKeyId?: string;
  accessKeySecret?: string;
  requestIp?: string;
  timeout?: number;
}

export interface DeletePortGroupResult {}
