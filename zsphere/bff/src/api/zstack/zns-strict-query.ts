import type { ZsActionApi } from "@/model/zs-action-api.model";

import type { QueryAdvance } from "./base/query-advance";
import type { GetActionInfo } from "./base/types";

interface QueryReceipt {
  apiTimeout?: number;
  name?: string;
}

export async function awaitZnsStrictQuery<T>(
  action: Pick<
    QueryAdvance,
    "webhookCallbackService" | "recordSuccess" | "recordFailed"
  >,
  info: GetActionInfo,
  httpRequestPromise: Promise<{ status: number; data: unknown }>,
  needRecord: boolean,
  apiRecord: ZsActionApi | null | undefined,
): Promise<T> {
  const { webhookCallbackService } = action;
  const { apiId, signal } = info;
  type CallbackResult =
    | { success: true; data: T }
    | { success: false; error: unknown };
  let settle!: (result: CallbackResult) => void;
  // Keep an early failure until the HTTP response confirms acceptance.
  const callback = new Promise<CallbackResult>((resolve) => {
    settle = resolve;
  });
  const onSuccess = (data: T) => settle({ success: true, data });
  webhookCallbackService.set(apiId, onSuccess, (error: unknown) =>
    settle({ success: false, error }),
  );

  let timeout: NodeJS.Timeout | undefined;
  let onAbort: (() => void) | undefined;
  try {
    const response = await httpRequestPromise;
    if (response.status === 200) {
      if (needRecord) {
        await action.recordSuccess(response.data, apiRecord, info);
      }
      return response.data as T;
    }
    if (response.status !== 202) {
      throw response;
    }
    try {
      if (signal) {
        signal.throwIfAborted();
        onAbort = () => settle({ success: false, error: signal.reason });
        signal.addEventListener("abort", onAbort, { once: true });
      }
      const receipt = response.data as QueryReceipt;
      const expiry = new Promise<never>((_resolve, reject) => {
        timeout = setTimeout(
          () => {
            receipt.name = "apiTimeOut";
            reject(receipt);
          },
          receipt.apiTimeout || 30 * 60 * 1000,
        );
      });
      const result = await Promise.race([callback, expiry]);
      if (result.success === false) {
        throw result.error;
      }
      if (needRecord) {
        action.recordSuccess(result.data, apiRecord, info);
      }
      return result.data;
    } catch (error) {
      if (needRecord) {
        await action.recordFailed(error, apiRecord, info);
      }
      throw error;
    }
  } finally {
    clearTimeout(timeout);
    if (onAbort) {
      signal.removeEventListener("abort", onAbort);
    }
    if (webhookCallbackService.get(apiId)?.resolve === onSuccess) {
      webhookCallbackService.remove(apiId);
    }
  }
}
