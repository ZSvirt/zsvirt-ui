import type { VolumeSnapshot } from "@zstack/zsphere-types/graphql";
import { describe, expect, it } from "vitest";

import { getSnapshotVolumeName } from "./getSnapshotVolumeName";

const snapshot = (values: Parameters<typeof getSnapshotVolumeName>[0]) =>
  values;

describe("getSnapshotVolumeName", () => {
  it("uses the visible volume name", () => {
    expect(
      getSnapshotVolumeName(
        snapshot({
          uuid: "snapshot-1",
          volume: { name: "current-volume-name" } as VolumeSnapshot["volume"],
          group: {
            volumeSnapshotRefs: [
              {
                volumeSnapshotUuid: "snapshot-1",
                volumeName: "snapshot-volume-name",
              },
            ],
          } as VolumeSnapshot["group"],
        }),
      ),
    ).toBe("current-volume-name");
  });

  it("falls back to the matching snapshot group reference when volume is hidden", () => {
    expect(
      getSnapshotVolumeName(
        snapshot({
          uuid: "snapshot-1",
          volume: null,
          group: {
            volumeSnapshotRefs: [
              {
                volumeSnapshotUuid: "snapshot-1",
                volumeName: "snapshot-volume-name",
              },
            ],
          } as VolumeSnapshot["group"],
        }),
      ),
    ).toBe("snapshot-volume-name");
  });

  it("does not use a reference from another snapshot", () => {
    expect(
      getSnapshotVolumeName(
        snapshot({
          uuid: "snapshot-1",
          volume: null,
          group: {
            volumeSnapshotRefs: [
              {
                volumeSnapshotUuid: "snapshot-2",
                volumeName: "another-volume-name",
              },
            ],
          } as VolumeSnapshot["group"],
        }),
      ),
    ).toBeUndefined();
  });
});
