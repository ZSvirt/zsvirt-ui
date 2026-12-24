import { SnapshotType } from "@zstack/zsphere-types";
import { describe, expect, it } from "vitest";

import {
  verifyCreateVmBySnapshot,
  verifyRevertSnapshot,
  verifyRevertSnapshotSelection,
} from "./validator";

describe("verifyCreateVmBySnapshot", () => {
  it("disables create VM for an incomplete snapshot group", () => {
    expect(
      verifyCreateVmBySnapshot({
        uuid: "group-1",
        snapshotType: SnapshotType.Group,
        incomplete: true,
        volumeSnapshotRefs: [],
      }),
    ).toBe(false);
  });

  it("keeps create VM available for a complete nested snapshot group", () => {
    expect(
      verifyCreateVmBySnapshot({
        uuid: "snapshot-1",
        snapshotType: SnapshotType.Group,
        group: {
          uuid: "group-1",
          incomplete: false,
          volumeSnapshotRefs: [],
        },
      }),
    ).toBe(true);
  });

  it("fails closed when a snapshot group action resource has no incomplete field", () => {
    expect(
      verifyCreateVmBySnapshot({
        uuid: "group-1",
        snapshotType: SnapshotType.Group,
        volumeSnapshotRefs: [],
      }),
    ).toBe(false);
  });

  it("preserves the existing single-snapshot and memory-snapshot rules", () => {
    expect(
      verifyCreateVmBySnapshot({
        uuid: "snapshot-1",
        snapshotType: SnapshotType.Single,
      }),
    ).toBe(true);
    expect(
      verifyCreateVmBySnapshot({
        uuid: "group-1",
        snapshotType: SnapshotType.Group,
        incomplete: false,
        volumeSnapshotRefs: [{ volumeType: "Memory" }],
      }),
    ).toBe(false);
  });
});

describe("verifyRevertSnapshot", () => {
  it("disables recovery for an incomplete memory snapshot group", () => {
    expect(
      verifyRevertSnapshot({
        uuid: "group-1",
        snapshotType: SnapshotType.Group,
        incomplete: true,
        volumeSnapshotRefs: [{ volumeType: "Memory" }],
      }),
    ).toBe(false);
  });

  it("keeps complete memory and incomplete disk-only groups recoverable", () => {
    expect(
      verifyRevertSnapshot({
        uuid: "group-1",
        snapshotType: SnapshotType.Group,
        incomplete: false,
        volumeSnapshotRefs: [{ volumeType: "Memory" }],
      }),
    ).toBe(true);
    expect(
      verifyRevertSnapshot({
        uuid: "group-2",
        snapshotType: SnapshotType.Group,
        incomplete: true,
        volumeSnapshotRefs: [{ volumeType: "Data" }],
      }),
    ).toBe(true);
  });

  it("fails closed when a memory snapshot group has no incomplete field", () => {
    expect(
      verifyRevertSnapshot({
        uuid: "group-1",
        snapshotType: SnapshotType.Group,
        snapshotGroupTreeRefs: [{ volumeType: "Memory" }],
      }),
    ).toBe(false);
  });

  it("uses the directory action source when selectedList is empty", () => {
    expect(
      verifyRevertSnapshotSelection([], {
        uuid: "group-1",
        snapshotType: SnapshotType.Group,
        incomplete: true,
        snapshotGroupTreeRefs: [{ volumeType: "Memory" }],
        group: { uuid: "group-1" },
      }),
    ).toBe(false);
  });
});
