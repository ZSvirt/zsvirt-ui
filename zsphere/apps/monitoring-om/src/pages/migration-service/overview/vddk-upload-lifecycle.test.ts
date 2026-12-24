import { describe, expect, it } from "vitest";

import {
  isMatchingVddkActionFinish,
  isTerminalVddkUploadStatus,
} from "./vddk-upload-lifecycle";

describe("VDDK upload lifecycle", () => {
  it("matches a completion by the real resource type and action id", () => {
    expect(
      isMatchingVddkActionFinish(
        "MigrationService",
        "action-vddk",
        "action-vddk",
      ),
    ).toBe(true);
    expect(
      isMatchingVddkActionFinish(
        "APIUploadSoftwarePackageToVmMsg",
        "action-vddk",
        "action-vddk",
      ),
    ).toBe(false);
    expect(
      isMatchingVddkActionFinish(
        "MigrationService",
        "action-vddk",
        "action-other",
      ),
    ).toBe(false);
  });

  it("only releases upload tracking after a confirmed terminal status", () => {
    expect(isTerminalVddkUploadStatus("NOT_UPLOADED")).toBe(true);
    expect(isTerminalVddkUploadStatus("UPLOADED")).toBe(true);
    expect(isTerminalVddkUploadStatus("UPLOADING")).toBe(false);
    expect(isTerminalVddkUploadStatus("UNAVAILABLE")).toBe(false);
    expect(isTerminalVddkUploadStatus()).toBe(false);
  });
});
