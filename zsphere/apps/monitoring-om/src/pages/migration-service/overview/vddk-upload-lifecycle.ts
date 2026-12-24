import type { VddkTerminalUploadStatus, VddkUploadStatus } from "../types";

export const isTerminalVddkUploadStatus = (
  status?: VddkUploadStatus,
): status is VddkTerminalUploadStatus =>
  status === "UPLOADED" || status === "NOT_UPLOADED";

export const isMatchingVddkActionFinish = (
  resourceType: string,
  currentActionId: string | undefined,
  finishedActionId: string | undefined,
): boolean =>
  resourceType === "MigrationService" &&
  Boolean(currentActionId) &&
  finishedActionId === currentActionId;
