import { VolumeStatus, VolumeType } from "@zstack/zsphere-types";
import type { Volume as IVolume } from "@zstack/zsphere-types/graphql";

// 多选
export const verifyMultiSelect = (selectedList: IVolume[]): boolean => {
  return selectedList?.length > 0;
};

// 删除硬盘
export const verifyMoveToRecycleBin = async (current: IVolume) => {
  const {
    isHaveMemorySnapshot,
    isHaveSnapshot,
    vmInstanceUuid,
    lastVmOrTemplate,
    type,
    status,
  } = current;
  //zsv 存在快照的
  if (!vmInstanceUuid && isHaveSnapshot) {
    return !lastVmOrTemplate;
  }

  return (
    status !== VolumeStatus.Deleted &&
    type !== VolumeType.Root &&
    !vmInstanceUuid &&
    !isHaveMemorySnapshot
  );
};

// 云盘彻底删除
export const verifyExpungeDataVolume = (current: IVolume): boolean => {
  return current.status === VolumeStatus.Deleted;
};
