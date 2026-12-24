import { Injectable } from "@nestjs/common";

import { QueryAdvance } from "./base/query-advance";
import { ActionInfo } from "./base/types";

@Injectable()
export class GetTelemetrySettingAction extends QueryAdvance {
  async call(
    params: GetTelemetrySettingActionParam,
    _info: ActionInfo = {},
    needRecord = true,
  ): Promise<GetTelemetrySettingResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      GetTelemetrySettingAction.name,
      params,
    );
    const paramString = this.genParamStringForGet(params, [
      "systemTags",
      "userTags",
      "sessionId",
      "accessKeyId",
      "accessKeySecret",
      "requestIp",
      "timeout",
    ]);
    const httpRequestPromise = this.zsHttpService.get(
      `/telemetry/settings${paramString}`,
      {
        ..._info,
        apiId,
        actionId,
        sessionId,
      },
    );
    return this.postAction<GetTelemetrySettingResult>(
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

export interface GetTelemetrySettingActionParam {
  systemTags?: unknown[];
  userTags?: unknown[];
  sessionId?: string;
  accessKeyId?: string;
  accessKeySecret?: string;
  requestIp?: string;
  timeout?: number;
}

export interface TelemetrySettingView {
  descriptionKey?: string;
  privacyPolicyUrl?: string;
}

export interface GetTelemetrySettingResult {
  inventory?: TelemetrySettingView;
}
