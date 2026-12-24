import { Injectable } from "@nestjs/common";

import { QueryAdvance } from "./base/query-advance";
import { QueryParam } from "./base/query-base";
import { GetActionInfo } from "./base/types";
import { isZnsRecoveryReadUnavailable } from "./zns-recovery-read";
import { awaitZnsStrictQuery } from "./zns-strict-query";

const recoveryReadUnavailable = Symbol("ZNS port group lookup unavailable");

@Injectable()
export class QueryPortGroupAction extends QueryAdvance {
  async call(
    params: QueryParam,
    _info: GetActionInfo = {},
    needRecord = true,
  ): Promise<QueryPortGroupResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      QueryPortGroupAction.name,
      params,
    );
    const info = { ..._info, apiId, actionId, sessionId };
    const httpRequestPromise = this.zsHttpService.get(
      this.buildQuery("/l3-networks/port-group", params),
      info,
    );
    return info.throwOnPermissionDenied || info.signal
      ? awaitZnsStrictQuery<QueryPortGroupResult>(
          this,
          info,
          httpRequestPromise,
          needRecord,
          apiRecord,
        )
      : this.postAction<QueryPortGroupResult>(
          info,
          httpRequestPromise,
          needRecord,
          apiRecord,
        );
  }

  async probeForRecovery(
    uuid: string,
    info: GetActionInfo,
  ): Promise<"present" | "absent" | "unavailable"> {
    const params = { conditions: [{ key: "uuid", value: uuid }] };
    const { actionId, sessionId, apiId } = await this.preAction(
      { ...info, apiId: undefined },
      false,
      QueryPortGroupAction.name,
      params,
    );
    const strictInfo = {
      ...info,
      apiId,
      actionId,
      sessionId,
      throwOnPermissionDenied: true,
    };
    type InventoryResult = {
      inventories?: { uuid?: string }[];
      error?: unknown;
      success?: boolean;
    };
    type QueryResponse = {
      status: number;
      data: InventoryResult | typeof recoveryReadUnavailable;
    };
    const httpRequestPromise = this.zsHttpService.get<QueryResponse>(
      this.buildQuery("/l3-networks/port-group", params),
      strictInfo,
      { maxRedirects: 0 },
      (error) =>
        isZnsRecoveryReadUnavailable(error, info.signal)
          ? { status: 200, data: recoveryReadUnavailable }
          : undefined,
    );
    let result: InventoryResult | typeof recoveryReadUnavailable;
    try {
      result = await awaitZnsStrictQuery<
        InventoryResult | typeof recoveryReadUnavailable
      >(
        this,
        strictInfo,
        httpRequestPromise,
        false,
        undefined,
      );
    } catch (error) {
      if (info.signal?.aborted && error === info.signal.reason) {
        return "unavailable";
      }
      throw error;
    }
    if (result === recoveryReadUnavailable) {
      return "unavailable";
    }
    if (
      result?.error ||
      result?.success === false ||
      !Array.isArray(result?.inventories)
    ) {
      throw new Error("Invalid ZNS port group inventory response");
    }
    return result.inventories.some((group) => group?.uuid === uuid)
      ? "present"
      : "absent";
  }
}

export interface QueryPortGroupActionParam {
  timeout?: number;
}

export interface QueryPortGroupResult {
  inventories?: any[];
  total?: number;
}
