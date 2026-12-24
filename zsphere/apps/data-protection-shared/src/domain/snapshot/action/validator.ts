import { SnapshotType, VmInstanceState } from "@zstack/zsphere-types";
import type {
  VolumeSnapshot as IVolumeSnapshot,
  VolumeSnapshotGroup as IVolumeSnapshotGroup,
} from "@zstack/zsphere-types/graphql";

export const verifyIsShareable = (_: any, source?: any) => {
  //列表row、快照树dir、详情
  const {
    attachedShareableVolumeUuidList = [],
    state = "",
    haveScsiLun = false,
  } = _?.[0]?.vmInstance || source || source?.vmInstance || {};

  /**
   * 1.存在共享盘
   * 2.虚拟机状态为Destroyed
   * 3.存在RDM(ScsiLun)盘
   */

  if (
    attachedShareableVolumeUuidList.length > 0 ||
    state === VmInstanceState.Destroyed ||
    haveScsiLun
  ) {
    return false;
  }
  return true;
};

// 启动
export const verifyStart = (_: any, source: any) => {
  const { state } =
    _?.volume?.vmInstance?.[0] || source?.attr || _?.vmInstance || {};
  return ["stopped", "Stopped"].indexOf(state || "") >= 0;
};

// 停止
export const verifyStop = (_: any, source: any) => {
  const { state } =
    _?.volume?.vmInstance?.[0] || source?.attr || _?.vmInstance || {};
  return (
    ["Running", "running", "paused", "Paused", "Crashed"].indexOf(
      state || "",
    ) >= 0
  );
};

export const verifyDelete = async (
  selectedList: (IVolumeSnapshot | IVolumeSnapshotGroup)[],
  _source: any,
  _intl?: any,
) => {
  if (!selectedList?.length) {
    return { deleteAble: false };
  }

  return {
    deleteAble: true,
  };
};
//存在内存快照 （ 创建云主机）
export const verifyMemorySnapshot = (current: any) => {
  const volumeSnapshotRefs =
    current?.group?.volumeSnapshotRefs ??
    current?.volumeSnapshotRefs ??
    current?.group?.snapshotGroupTreeRefs ??
    current?.snapshotGroupTreeRefs;

  const haveMemorySnapshot: boolean = volumeSnapshotRefs?.some(
    (it: { volumeType: string }) => it.volumeType === "Memory",
  );

  return !haveMemorySnapshot;
};

interface SnapshotGroupActionResource {
  incomplete?: boolean | null;
  snapshotType?: SnapshotType | null;
  group?: SnapshotGroupActionResource | null;
}

const getSnapshotGroupActionResource = (
  current: unknown,
): SnapshotGroupActionResource | undefined => {
  if (!current || typeof current !== "object") {
    return undefined;
  }

  const resource = current as SnapshotGroupActionResource;

  if (resource.group) {
    return resource.group;
  }

  return resource.snapshotType === SnapshotType.Group ? resource : undefined;
};

const verifySnapshotGroupComplete = (current: unknown): boolean => {
  const snapshotGroup = getSnapshotGroupActionResource(current);
  if (!snapshotGroup) {
    return true;
  }

  const actionResource = current as SnapshotGroupActionResource;
  const incomplete = snapshotGroup.incomplete ?? actionResource.incomplete;

  return incomplete === false;
};

/**
 * 创建虚拟机沿用内存快照限制，并额外禁止不完整快照组。
 *
 * 所有快照组操作入口必须直接携带 incomplete。字段缺失时按不可用处理，
 * 避免在校验阶段额外发起请求，也避免未知状态绕过限制。
 */
export const verifyCreateVmBySnapshot = (current: unknown): boolean => {
  if (!verifyMemorySnapshot(current)) {
    return false;
  }

  return verifySnapshotGroupComplete(current);
};

/**
 * 完整内存快照组仍支持整机恢复；不完整内存快照组既不能整机恢复，也不能
 * 自定义恢复，因此必须在操作入口直接禁用恢复。
 */
export const verifyRevertSnapshot = (current: unknown): boolean => {
  if (verifyMemorySnapshot(current)) {
    return true;
  }

  return verifySnapshotGroupComplete(current);
};

export const verifyRevertSnapshotSelection = (
  selectedList: unknown[],
  source?: unknown,
) => verifyRevertSnapshot(selectedList[0] ?? source);
