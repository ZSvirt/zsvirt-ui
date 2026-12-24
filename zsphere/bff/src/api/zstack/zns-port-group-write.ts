import { Logger } from "@nestjs/common";

import {
  znsWriteBusinessCode,
  znsWriteBusinessDetails,
  znsWriteField,
  znsWriteHttpFailure,
  znsWriteIdentifier,
  ZnsWriteHttpError,
} from "@/common/trans/zs-http-service/zns-write-diagnostics";
import { ManagementWriteOutcomeUnknownError } from "@/common/trans/zs-http-service/zs-http-service.service";
import type { ZsActionApi } from "@/model/zs-action-api.model";

import type { ActionAdvance } from "./base/action-advance";
import type { ActionInfo } from "./base/types";
import { persistZnsApiAudit } from "./zns-api-audit";

type WriteResponse = { status: number; data: unknown };

export async function awaitZnsPortGroupWrite<T>(
  action: Pick<ActionAdvance, "webhookCallbackService">,
  info: ActionInfo,
  httpRequestPromise: Promise<WriteResponse>,
  needRecord: boolean,
  apiRecord: ZsActionApi | null | undefined,
): Promise<T> {
  const { apiId, sessionId } = info;
  const { webhookCallbackService } = action;
  type CallbackResult =
    | { success: true; value: T }
    | { success: false; error: unknown };

  // Register before awaiting HTTP so an early webhook result is retained.
  let completedCallback: CallbackResult | undefined;
  let settleCallback!: (result: CallbackResult) => void;
  const returnPromise = new Promise<CallbackResult>((resolve) => {
    settleCallback = resolve;
  });
  const complete = (result: CallbackResult) => {
    if (!completedCallback) {
      completedCallback = result;
      settleCallback(result);
    }
  };
  const onSuccess = (value: T) => complete({ success: true, value });
  webhookCallbackService.set(apiId, onSuccess, (error: unknown) =>
    complete({ success: false, error }),
  );

  let terminalAudit: object | undefined;
  let response!: T;
  let timeout: NodeJS.Timeout | undefined;
  try {
    let result: CallbackResult | undefined;
    let rt!: WriteResponse;
    try {
      rt = await httpRequestPromise;
    } catch (error) {
      if (
        !(error instanceof ManagementWriteOutcomeUnknownError) ||
        !completedCallback
      ) {
        throw error;
      }
      // Only an ambiguous write response may defer to a correlated terminal callback.
      result = completedCallback;
    }
    if (!result) {
      const { status } = rt;
      if (status === 200) {
        response = rt.data as T;
      } else if (status === 202) {
        const apiTimeout = znsWriteField(rt.data, "apiTimeout");
        const reportedTimeout =
          typeof apiTimeout === "number" && Number.isFinite(apiTimeout) && apiTimeout > 0
            ? apiTimeout
            : undefined;
        const timeoutPromise = new Promise<never>((_resolve, reject) => {
          timeout = setTimeout(() => {
            const location = znsWriteField(rt.data, "location");
            terminalAudit = {
              name: "apiTimeOut",
              ...(reportedTimeout !== undefined && { apiTimeout: reportedTimeout }),
              ...(typeof location === "string" &&
                /^(?:\/zstack\/v1)?\/api-jobs\/[\w-]{1,80}$/.test(location) &&
                (!sessionId || !location.includes(sessionId)) && { location }),
            };
            reject(terminalAudit);
          }, reportedTimeout ?? 30 * 60 * 1000);
        });
        result = await Promise.race([returnPromise, timeoutPromise]);
      } else {
        throw new ZnsWriteHttpError(znsWriteHttpFailure(rt, sessionId));
      }
    }
    if (result) {
      if (result.success === false) {
        const code = znsWriteBusinessCode(result.error, sessionId);
        terminalAudit = {
          name: "apiError",
          ...(code && { error: { code, ...znsWriteBusinessDetails(result.error, sessionId) } }),
        };
        throw terminalAudit;
      }
      response = result.value;
    }
  } catch (error) {
    const failure =
      (terminalAudit ? error : undefined) ??
      (error instanceof ManagementWriteOutcomeUnknownError || error instanceof ZnsWriteHttpError
        ? error
        : new ZnsWriteHttpError(
            znsWriteHttpFailure(znsWriteField(error, "response"), sessionId),
          ));
    if (needRecord) {
      const auditResponse =
        terminalAudit ??
        (failure instanceof ZnsWriteHttpError && failure.status !== undefined
          ? {
              status: failure.status,
              ...(failure.businessCode && {
                error: { code: failure.businessCode, ...failure.diagnostics },
              }),
            }
          : { name: "httpRequestFailed" });
      try {
        await persistZnsApiAudit(apiRecord, "Failed", auditResponse);
      } catch {
        Logger.error(
          "Failed to record API action failure",
          "ZnsPortGroupWrite",
        );
      }
    }
    throw failure;
  } finally {
    clearTimeout(timeout);
    // Webhook dispatch removes its entry; only remove our own registration.
    if (webhookCallbackService.get(apiId)?.resolve === onSuccess) {
      webhookCallbackService.remove(apiId);
    }
  }

  if (needRecord) {
    const uuid = znsWriteIdentifier(
      znsWriteField(znsWriteField(response, "inventory"), "uuid"),
      sessionId,
    );
    try {
      await persistZnsApiAudit(apiRecord, "Success", uuid ? { inventory: { uuid } } : {});
    } catch {
      Logger.error("Failed to record API action success", "ZnsPortGroupWrite");
    }
  }
  return response;
}
