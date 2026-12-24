import { VirRscTreeType } from "@zstack/zsphere-types";
import React from "react";

export { LeftNavType, NavView, VirRscTreeType } from "@zstack/zsphere-types";

export const TREE_STRUCTURE = {
  [VirRscTreeType.ClusterHost]: ["root-node", "zone", "cluster", "host", "vm"],
  [VirRscTreeType.DataStorage]: ["root-node", "zone", "primary-storage"],
  [VirRscTreeType.Network]: ["root-node", "zone", "l2-network", "l3-network"],
  [VirRscTreeType.TemplateVm]: ["root-node", "zone", "backup-storage", "image"],
  [VirRscTreeType.Directory]: ["root-node", "zone", "directory", "vm"],
  [VirRscTreeType.VmTemplate]: ["root-node", "zone", "vm-template"],
  [VirRscTreeType.BareMetal]: [
    "root-node",
    "zone",
    "cluster",
    "bm-chassis",
    "bm-instance",
  ],
};

export type TreeResourceType =
  | "root-node"
  | "zone"
  | "cluster"
  | "host"
  | "vm"
  | "primary-storage"
  | "iscsi-server"
  | "iscsi-iqn"
  | "iscsi-lun"
  | "fiber-channel-lun"
  | "nvme-lun"
  | "l2-network"
  | "l3-network"
  | "security-group"
  | "backup-storage"
  | "image"
  | "directory"
  | "vm-template"
  | "baremetal-chassis"
  | "baremetal-instance"
  | "baremetal-cluster";

export interface NodeAttribute {
  type: string;
  value: string;
}

export interface VirtualizationDirDataNode {
  title: string;
  titleNode?: React.ReactNode;
  name?: string;
  key: string;
  iconType?: string;
  hasEncryptionResource?: boolean;
  keyLastOpDate?: string;
  isLeaf?: boolean;
  resourceType?: TreeResourceType;
  attr?: any;
  parentUuid?: string | React.Key;
  children?: VirtualizationDirDataNode[];
  loadStatus?: boolean;
  extraAttrib?: NodeAttribute[];
}

export interface TreeInfo {
  treeData: VirtualizationDirDataNode[];
  expandableKeySet: Set<string>;
  defaultExpandedKeys: Set<string>;
  selectionInfo: {
    selectedKey: string | null | undefined;
    treeHasSelectedKey: boolean;
  };
}
