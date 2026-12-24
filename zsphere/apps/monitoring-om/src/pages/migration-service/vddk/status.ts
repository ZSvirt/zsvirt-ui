import type { VddkUploadStatus } from "../types";

export type VddkStatusKey =
  | "missing"
  | "uploaded"
  | "uploading"
  | "failed"
  | "unknown";

export interface VddkStatus {
  state: "success" | "progress" | "error" | "unknown";
  key: VddkStatusKey;
}

export const getVddkStatus = (
  vddkUploaded: boolean | undefined,
  uploading = false,
  uploadStatus?: VddkUploadStatus,
  transferFailed = false,
): VddkStatus => {
  if (transferFailed) {
    return { state: "error", key: "failed" };
  }
  if (uploading) {
    return { state: "progress", key: "uploading" };
  }
  if (uploadStatus === "UPLOADING") {
    return { state: "progress", key: "uploading" };
  }
  if (uploadStatus === "UNAVAILABLE") {
    return { state: "unknown", key: "unknown" };
  }
  if (uploadStatus === "UPLOADED" || (!uploadStatus && vddkUploaded === true)) {
    return { state: "success", key: "uploaded" };
  }
  if (
    uploadStatus === "NOT_UPLOADED" ||
    (!uploadStatus && vddkUploaded === false)
  ) {
    return { state: "error", key: "missing" };
  }
  return { state: "unknown", key: "unknown" };
};
