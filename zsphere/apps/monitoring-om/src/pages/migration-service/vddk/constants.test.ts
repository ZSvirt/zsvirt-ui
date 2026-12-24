import { describe, expect, it } from "vitest";

import { VDDK_TAR_GZ_FILE_NAME } from "./constants";

describe("VDDK constants", () => {
  it("uses a stable generated archive name", () => {
    expect(VDDK_TAR_GZ_FILE_NAME).toBe("zmigrate-vddk.tar.gz");
  });
});
