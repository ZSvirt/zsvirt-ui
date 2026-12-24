import { describe, expect, it } from "vitest";

import { isMigrationServiceDiskSizeValid } from "./disk-size";

describe("migration service disk size", () => {
  it.each([
    [{ number: 99, unit: "GB" }, false],
    [{ number: 102399, unit: "MB" }, false],
    [{ number: 100, unit: "GB" }, true],
    [{ number: 102400, unit: "MB" }, true],
    [{ number: 1, unit: "TB" }, true],
  ])("validates %o as %s", (value, expected) => {
    expect(isMigrationServiceDiskSizeValid(value)).toBe(expected);
  });
});
