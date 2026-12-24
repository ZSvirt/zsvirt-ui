import type { IconTypes } from "@zstack/icon";
import type {
  VmInstance,
  VolumeSnapshotGroup,
  ZSVVolumeSnapshotGroupTreeRef,
} from "@zstack/zsphere-types/graphql";

export type DisplayLocationType = "list" | "detail";
export type ISortBy = "count" | "size";

export interface SnapshotTreeNodeAttr {
  state?: VmInstance["state"];
  rootVolumeUuid?: string;
  iconType?: IconTypes;
  hasEncryptionResource?: boolean;
  keyLastOpDate?: string;
  encryptionResource?: VmInstance;
}

export interface SnapshotGroupTreeViewNode {
  key: string;
  uuid: string;
  title: string;
  name?: string;
  description?: string;
  vmInstanceUuid?: string;
  parentUuid: string;
  parentGroupUuid?: string;
  current: boolean;
  incomplete: boolean;
  snapshotType: "Group";
  resourceType: "snapshot";
  snapshotGroupTreeRefs: ZSVVolumeSnapshotGroupTreeRef[];
  vmInstance?: VmInstance;
  group: {
    uuid: string;
    name?: string;
    description?: string;
    vmName?: string;
  };
  attr: SnapshotTreeNodeAttr;
  children: SnapshotGroupTreeViewNode[];
  isLeaf?: boolean;
}

export interface SnapshotVmTreeViewNode {
  key: string;
  uuid: string;
  title: string;
  name: string;
  snapshotCount?: number;
  snapshotSize?: number;
  volumeUuid?: string;
  allVolumes: VmInstance["allVolumes"];
  hasEncryptionResource?: boolean;
  keyLastOpDate?: string;
  attachedShareableVolumeUuidList: string[];
  state?: VmInstance["state"];
  haveScsiLun?: boolean;
  rootVolumeUuid?: string;
  zoneUuid?: string;
  type?: string;
  vmInstance: VmInstance;
  attr: SnapshotTreeNodeAttr;
  children: SnapshotGroupTreeViewNode[];
  parentUuid: "-1";
  resourceType: "vm";
  isLeaf: false;
}

export type SnapshotTreeViewNode =
  | SnapshotGroupTreeViewNode
  | SnapshotVmTreeViewNode;

export type SnapshotGroupDetail = VolumeSnapshotGroup & {
  current?: boolean;
  snapshotGroupTreeRefs?: ZSVVolumeSnapshotGroupTreeRef[];
};

export interface ISnapShotContext {
  store: {
    snapshotUuid?: string | undefined;
    snapshotType?: string | undefined;
    snapshotGroupTreeNode?: SnapshotGroupTreeViewNode | undefined;
  };
  setStore: (v: {
    snapshotUuid?: string | undefined;
    snapshotType?: string | undefined;
    snapshotGroupTreeNode?: SnapshotGroupTreeViewNode | undefined;
  }) => void;
}
