import React from "react";
export { LeftNavType, NavView, VirRscTreeType } from "@zstack/zsphere-types";
export declare const TREE_STRUCTURE: {
  "virtualization.cluster.host": string[];
  "virtualization.data.storage": string[];
  "virtualization.network": string[];
  "virtualization.template.vm": string[];
  "virtualization.directory": string[];
  "virtualization.vm.template": string[];
  "virtualization.bare.metal": string[];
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
