import { gql, useLazyQuery } from "@apollo/client";
import type { IconTypes } from "@zstack/icon";
import type { VirtualizationDirDataNode } from "@zstack/zsphere-types";
import type {
  SnapshotGroupByVolume,
  SnapshotGroupByVolumeList,
  VmInstance,
  ZSVVolumeSnapshotGroupTree,
} from "@zstack/zsphere-types/graphql";
import type { Key } from "react";
import { createContext, useCallback } from "react";

import type {
  ISnapShotContext,
  SnapshotGroupTreeViewNode,
  SnapshotVmTreeViewNode,
} from "./types";
import { buildSnapshotGroupTree } from "./utils";

export const SnapshotContext = createContext<ISnapShotContext>({
  store: {},
  setStore: () => {},
});

const getZSVSnapshotGroupVMList = gql`
  query getZSVSnapshotGroupVMList($conditions: [Condition!], $sortBy: String) {
    zsvSnapshotGroupList(conditions: $conditions, sortBy: $sortBy) {
      total
      list {
        volumeUuid
        count
        size
        vm {
          uuid
          name
          state
          hasEncryptionResource
          keyLastOpDate
          rootVolumeUuid
          type
          attachedShareableVolumeUuidList
          haveScsiLun
          zoneUuid
          allVolumes {
            uuid
            name
            primaryStorageUuid
            size
            actualSize
            isShareable
            encrypted
            type
            installPath
            primaryStorage {
              type
              uuid
            }
          }
        }
      }
    }
  }
`;

export const ZSV_VOLUME_SNAPSHOT_GROUP_TREE_QUERY = gql`
  query getZSVVolumeSnapshotGroupTree($vmInstanceUuid: String!) {
    zsvVolumeSnapshotGroupTree(vmInstanceUuid: $vmInstanceUuid) {
      rootUuids
      nodes {
        uuid
        name
        description
        vmInstanceUuid
        parentGroupUuid
        current
        incomplete
        refs {
          volumeUuid
          volumeName
          volumeType
          volumeSnapshotUuid
          snapshotDeleted
          snapshot {
            uuid
          }
        }
      }
    }
  }
`;

interface SnapshotGroupVmListQueryData {
  zsvSnapshotGroupList: SnapshotGroupByVolumeList;
}

export interface SnapshotGroupTreeQueryData {
  zsvVolumeSnapshotGroupTree: ZSVVolumeSnapshotGroupTree;
}

export interface SnapshotGroupTreeQueryVariables {
  vmInstanceUuid: string;
}

/** @deprecated Kept for existing snapshot MF consumers. */
export const updateTreeData = (
  list: VirtualizationDirDataNode[],
  key: Key,
  children: VirtualizationDirDataNode[],
  loadStatus: boolean,
): VirtualizationDirDataNode[] =>
  list.map((node) => {
    if (node.key === key) {
      return {
        ...node,
        expandLoading: loadStatus,
        children,
      };
    }
    if (node.children) {
      return {
        ...node,
        children: updateTreeData(node.children, key, children, loadStatus),
      };
    }
    return node;
  });

export const transformSnapshotGroupVmList = (
  list: readonly SnapshotGroupByVolume[],
  icon: IconTypes,
): SnapshotVmTreeViewNode[] =>
  list.flatMap((snapshotGroupByVolume) => {
    const vm = snapshotGroupByVolume.vm;
    if (!vm) {
      return [];
    }

    return [
      {
        key: vm.uuid,
        uuid: vm.uuid,
        title: vm.name,
        name: vm.name,
        snapshotCount: snapshotGroupByVolume.count,
        snapshotSize: snapshotGroupByVolume.size,
        volumeUuid: vm.rootVolumeUuid,
        allVolumes: vm.allVolumes,
        hasEncryptionResource: vm.hasEncryptionResource,
        keyLastOpDate: vm.keyLastOpDate,
        attachedShareableVolumeUuidList: vm.attachedShareableVolumeUuidList,
        state: vm.state,
        haveScsiLun: vm.haveScsiLun,
        rootVolumeUuid: vm.rootVolumeUuid,
        zoneUuid: vm.zoneUuid,
        type: vm.type,
        vmInstance: vm,
        attr: {
          state: vm.state,
          rootVolumeUuid: vm.rootVolumeUuid,
          iconType: icon,
          encryptionResource: vm,
        },
        children: [],
        parentUuid: "-1",
        resourceType: "vm",
        isLeaf: false,
      },
    ];
  });

export const useGetData = () => {
  const [getVmList, { loading: vmListLoading }] =
    useLazyQuery<SnapshotGroupVmListQueryData>(getZSVSnapshotGroupVMList, {
      fetchPolicy: "no-cache",
    });
  const [querySnapshotGroupTree, { loading: snapShotTreeLoading }] =
    useLazyQuery<SnapshotGroupTreeQueryData, SnapshotGroupTreeQueryVariables>(
      ZSV_VOLUME_SNAPSHOT_GROUP_TREE_QUERY,
      {
        fetchPolicy: "no-cache",
      },
    );

  const getSnapshotTree = useCallback(
    async (
      vmInstanceUuid: string,
      vmInstance?: VmInstance,
    ): Promise<SnapshotGroupTreeViewNode[]> => {
      const normalizedVmInstanceUuid = vmInstanceUuid.trim();
      if (!normalizedVmInstanceUuid) {
        throw new Error("vmInstanceUuid must be a non-empty string");
      }

      const result = await querySnapshotGroupTree({
        variables: { vmInstanceUuid: normalizedVmInstanceUuid },
      });
      if (result.error) {
        throw result.error;
      }
      if (!result.data?.zsvVolumeSnapshotGroupTree) {
        throw new Error("zsvVolumeSnapshotGroupTree returned no data");
      }

      return buildSnapshotGroupTree(
        result.data.zsvVolumeSnapshotGroupTree,
        vmInstance,
      );
    },
    [querySnapshotGroupTree],
  );

  return {
    getVmList,
    getSnapshotTree,
    vmListLoading,
    snapShotTreeLoading,
  };
};
