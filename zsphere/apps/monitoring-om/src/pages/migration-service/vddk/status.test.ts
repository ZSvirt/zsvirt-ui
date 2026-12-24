import { describe, expect, it } from "vitest";

import { getVddkStatus } from "./status";

describe("VDDK management-node status", () => {
  it("maps the authoritative boolean to uploaded or missing", () => {
    expect(getVddkStatus(true)).toEqual({
      key: "uploaded",
      state: "success",
    });
    expect(getVddkStatus(false)).toEqual({
      key: "missing",
      state: "error",
    });
  });

  it("keeps an absent decision as unknown", () => {
    expect(getVddkStatus(undefined)).toEqual({
      key: "unknown",
      state: "unknown",
    });
  });

  it("uses local upload ownership only as a temporary display overlay", () => {
    expect(getVddkStatus(false, true)).toEqual({
      key: "uploading",
      state: "progress",
    });
  });

  it("uses server upload status before the package boolean", () => {
    expect(getVddkStatus(true, false, "UPLOADING").key).toBe("uploading");
    expect(getVddkStatus(true, false, "NOT_UPLOADED").key).toBe("missing");
    expect(getVddkStatus(true, false, "UNAVAILABLE").key).toBe("unknown");
    expect(getVddkStatus(false, false, "UPLOADED").key).toBe("uploaded");
  });
});
