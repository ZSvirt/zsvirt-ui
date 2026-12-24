import type {
  VmInstance,
  VolumeSnapshotGroup,
  VolumeSnapshotGroupRef,
  ZSVVolumeSnapshotGroupTree,
  ZSVVolumeSnapshotGroupTreeRef,
} from "@zstack/zsphere-types/graphql";

import type {
  SnapshotGroupDetail,
  SnapshotGroupTreeViewNode,
  SnapshotTreeViewNode,
} from "./types";

interface LegacySnapshotGroup extends Record<string, unknown> {
  description?: string;
  hasEncryptionResource?: boolean;
  keyLastOpDate?: string;
  name?: string;
}

interface LegacySnapshotInventory extends Record<string, unknown> {
  attr?: Record<string, unknown>;
  description?: string;
  group?: LegacySnapshotGroup;
  groupUuid?: string;
  name?: string;
  parentUuid?: string;
  uuid?: string;
  volumeUuid?: string;
}

interface LegacySnapshotTreeSourceNode {
  children?: LegacySnapshotTreeSourceNode[];
  inventory?: LegacySnapshotInventory;
}

interface LegacySnapshotTreeSource {
  current?: boolean;
  tree?: LegacySnapshotTreeSourceNode;
}

interface LegacySnapshotTreeNode extends LegacySnapshotInventory {
  attr: Record<string, unknown>;
  children: LegacySnapshotTreeNode[];
  current?: boolean;
  group: LegacySnapshotGroup;
  key?: string;
  parentUuid: string;
  title?: string;
}

interface LegacyVmTreeNode extends Record<string, unknown> {
  attr?: { rootVolumeUuid?: string } & Record<string, unknown>;
  children?: LegacySnapshotTreeNode[];
  key: string;
  title?: string;
}

export class SnapshotGroupTreeMappingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = SnapshotGroupTreeMappingError.name;
  }
}

export type AliveSnapshotGroupTreeRef = ZSVVolumeSnapshotGroupTreeRef & {
  snapshot: NonNullable<ZSVVolumeSnapshotGroupTreeRef["snapshot"]>;
};

export interface CustomRecoverySnapshotRef {
  snapshotUuid: string;
  volumeUuid?: string;
  volumeName?: string;
  volumeType?: string;
  volumeLastAttachDate?: string;
}

const failTreeMapping = (message: string): never => {
  throw new SnapshotGroupTreeMappingError(message);
};

export const getAliveSnapshotGroupTreeRefs = (
  refs: readonly ZSVVolumeSnapshotGroupTreeRef[],
): AliveSnapshotGroupTreeRef[] =>
  refs.filter(
    (ref): ref is AliveSnapshotGroupTreeRef =>
      !ref.snapshotDeleted && ref.snapshot?.uuid !== undefined,
  );

export const buildSnapshotGroupTree = (
  tree: ZSVVolumeSnapshotGroupTree,
  vmInstance?: VmInstance,
): SnapshotGroupTreeViewNode[] => {
  const nodesByUuid = new Map<string, SnapshotGroupTreeViewNode>();

  const getRequiredNode = (
    uuid: string,
    message: string,
  ): SnapshotGroupTreeViewNode => {
    const node = nodesByUuid.get(uuid);
    if (node === undefined) {
      return failTreeMapping(message);
    }
    return node;
  };

  tree.nodes.forEach((node) => {
    if (nodesByUuid.has(node.uuid)) {
      failTreeMapping(`Duplicate snapshot group UUID: ${node.uuid}`);
    }

    nodesByUuid.set(node.uuid, {
      key: node.uuid,
      uuid: node.uuid,
      title: node.name || node.uuid,
      name: node.name,
      description: node.description,
      vmInstanceUuid: node.vmInstanceUuid ?? vmInstance?.uuid,
      parentUuid: node.parentGroupUuid || "-1",
      parentGroupUuid: node.parentGroupUuid,
      current: node.current,
      incomplete: node.incomplete,
      snapshotType: "Group",
      resourceType: "snapshot",
      snapshotGroupTreeRefs: node.refs,
      vmInstance,
      group: {
        uuid: node.uuid,
        name: node.name,
        description: node.description,
        vmName: vmInstance?.name,
      },
      attr: {
        encryptionResource: vmInstance,
      },
      children: [],
    });
  });

  tree.nodes.forEach((node) => {
    if (!node.parentGroupUuid) {
      return;
    }

    const parent = getRequiredNode(
      node.parentGroupUuid,
      `Missing parent snapshot group ${node.parentGroupUuid} for ${node.uuid}`,
    );
    const child = getRequiredNode(
      node.uuid,
      `Missing snapshot group node: ${node.uuid}`,
    );
    if (parent.children.some((candidate) => candidate.uuid === child.uuid)) {
      failTreeMapping(`Snapshot group ${node.uuid} is attached more than once`);
    }

    parent.children.push(child);
  });

  nodesByUuid.forEach((node) => {
    node.isLeaf = node.children.length === 0;
  });

  const roots = tree.rootUuids.map((rootUuid) => {
    const root = getRequiredNode(
      rootUuid,
      `Missing root snapshot group: ${rootUuid}`,
    );
    if (root.parentGroupUuid) {
      failTreeMapping(`Root snapshot group ${rootUuid} has a parent`);
    }
    return root;
  });

  const reachableUuids = new Set<string>();
  const visit = (node: SnapshotGroupTreeViewNode): void => {
    if (reachableUuids.has(node.uuid)) {
      failTreeMapping(`Snapshot group tree contains a cycle at ${node.uuid}`);
    }
    reachableUuids.add(node.uuid);
    node.children.forEach(visit);
  };
  roots.forEach(visit);

  if (reachableUuids.size !== nodesByUuid.size) {
    const orphanUuid = [...nodesByUuid.keys()].find(
      (uuid) => !reachableUuids.has(uuid),
    );
    failTreeMapping(
      `Snapshot group is not reachable from rootUuids: ${orphanUuid}`,
    );
  }

  return roots;
};

export const buildCustomRecoverySnapshotRefs = (
  snapshotGroupTreeRefs: readonly ZSVVolumeSnapshotGroupTreeRef[],
  volumeSnapshotRefs: readonly VolumeSnapshotGroupRef[] = [],
): CustomRecoverySnapshotRef[] => {
  const legacyRefsBySnapshotUuid = new Map(
    volumeSnapshotRefs.flatMap((ref) =>
      ref.volumeSnapshotUuid ? [[ref.volumeSnapshotUuid, ref] as const] : [],
    ),
  );

  return getAliveSnapshotGroupTreeRefs(snapshotGroupTreeRefs).map((ref) => {
    const snapshotUuid = ref.snapshot.uuid;
    if (
      ref.volumeSnapshotUuid !== undefined &&
      ref.volumeSnapshotUuid !== snapshotUuid
    ) {
      failTreeMapping(
        `Snapshot reference UUID mismatch: ${ref.volumeSnapshotUuid} !== ${snapshotUuid}`,
      );
    }

    const legacyRef = legacyRefsBySnapshotUuid.get(snapshotUuid);
    return {
      snapshotUuid,
      volumeUuid: ref.volumeUuid ?? legacyRef?.volumeUuid,
      volumeName: ref.volumeName ?? legacyRef?.volumeName,
      volumeType: ref.volumeType ?? legacyRef?.volumeType,
      volumeLastAttachDate: legacyRef?.volumeLastAttachDate,
    };
  });
};

export const getSelectedCustomRecoverySnapshotUuids = (
  selectedRowKeys: readonly string[],
  customRecoverySnapshotRefs: readonly CustomRecoverySnapshotRef[],
): string[] => {
  const recoverableSnapshotUuids = new Set(
    customRecoverySnapshotRefs.map((snapshotRef) => snapshotRef.snapshotUuid),
  );
  const selectedLiveSnapshotUuids = selectedRowKeys.filter((uuid) =>
    recoverableSnapshotUuids.has(uuid),
  );

  if (selectedLiveSnapshotUuids.length === 0) {
    throw new SnapshotGroupTreeMappingError(
      "Select at least one recoverable snapshot",
    );
  }
  if (selectedLiveSnapshotUuids.length !== selectedRowKeys.length) {
    throw new SnapshotGroupTreeMappingError(
      "The selected snapshot is no longer recoverable",
    );
  }

  return selectedLiveSnapshotUuids;
};

export const mergeSnapshotGroupTreeDetail = (
  detail: VolumeSnapshotGroup,
  treeNode?: SnapshotGroupTreeViewNode,
): SnapshotGroupDetail => {
  if (!treeNode) {
    return detail;
  }

  return {
    ...detail,
    current: treeNode.current,
    snapshotGroupTreeRefs: treeNode.snapshotGroupTreeRefs,
  };
};

export const findSnapshotTreeNode = (
  treeData: readonly SnapshotTreeViewNode[],
  key: string,
): SnapshotTreeViewNode | undefined => {
  for (const node of treeData) {
    if (node.key === key) {
      return node;
    }

    const matched = findSnapshotTreeNode(node.children, key);
    if (matched) {
      return matched;
    }
  }

  return undefined;
};

export const extractKeys = (
  treeData: readonly SnapshotTreeViewNode[],
): string[] =>
  treeData.flatMap((node) => [node.key, ...extractKeys(node.children)]);

/** @deprecated Kept for existing snapshot MF consumers of the legacy tree API. */
export const transformData = (
  data: readonly LegacySnapshotTreeSource[] = [],
): LegacySnapshotTreeNode[] => {
  const transformNode = (
    node: LegacySnapshotTreeSourceNode = {},
    current?: boolean,
  ): LegacySnapshotTreeNode => {
    const inventory = node.inventory ?? {};
    const group = inventory.group ?? {};
    const encryptionResource = {
      hasEncryptionResource: group.hasEncryptionResource === true,
      keyLastOpDate: group.keyLastOpDate,
    };

    return {
      ...inventory,
      key: inventory.groupUuid ?? inventory.uuid,
      title: group.name ?? inventory.name,
      description: group.description,
      parentUuid: inventory.parentUuid ?? "-1",
      group,
      attr: {
        ...inventory.attr,
        encryptionResource,
      },
      current,
      children: (node.children ?? [])
        .filter((childNode) =>
          Boolean(Object.keys(childNode.inventory ?? {}).length),
        )
        .map((childNode) => transformNode(childNode, current)),
    };
  };

  return data.map((item) => transformNode(item.tree, item.current));
};

/** @deprecated Kept for existing snapshot MF consumers of the legacy tree API. */
export const mergeTrees = (
  vmTree: readonly LegacyVmTreeNode[] = [],
  snapshotTree: readonly LegacySnapshotTreeNode[] = [],
): LegacyVmTreeNode[] => {
  if (vmTree.length === 0 || snapshotTree.length === 0) {
    return [];
  }

  return vmTree.map((vmItem) => {
    const updatedSnapshotTree = snapshotTree.map((snapshotItem) =>
      vmItem.attr?.rootVolumeUuid === snapshotItem.volumeUuid
        ? {
            ...snapshotItem,
            parentUuid: vmItem.key,
            group: {
              ...snapshotItem.group,
              vmName: vmItem.title,
            },
          }
        : snapshotItem,
    );
    return {
      ...vmItem,
      children: updatedSnapshotTree.filter(
        (snapshotItem) => snapshotItem.parentUuid === vmItem.key,
      ),
    };
  });
};
