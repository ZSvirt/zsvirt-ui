import type { VolumeSnapshot } from "@zstack/zsphere-types/graphql";

interface SnapshotVolumeNameSource {
  uuid: VolumeSnapshot["uuid"];
  volume?: VolumeSnapshot["volume"] | null;
  group?: VolumeSnapshot["group"] | null;
}

export const getSnapshotVolumeName = ({
  uuid,
  volume,
  group,
}: SnapshotVolumeNameSource) =>
  volume?.name ??
  group?.volumeSnapshotRefs?.find(
    ({ volumeSnapshotUuid }) => volumeSnapshotUuid === uuid,
  )?.volumeName;
