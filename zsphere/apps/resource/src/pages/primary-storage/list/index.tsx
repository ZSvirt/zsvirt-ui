import { gql } from "@apollo/client";
import { TableList } from "@zstack/zsphere-components";
import type { IListProps } from "@zstack/zsphere-types";
import type { PrimaryStorageVO } from "@zstack/zsphere-types/graphql";

import { useDefaultResourceAttributeConfig } from "../../../components/resource-attribute";
import { useActionConfig, useColumnConfig, useQueryConfig } from "../config";

const PRIMARY_STORAGE_LIST = gql`
  query primaryStorageList(
    $conditions: [Condition!]
    $start: Int
    $limit: Int
    $sortBy: String
    $sortDirection: SortDirectionValidValues
    $type: PrimaryStorageQueryType
    $extraConditions: [Condition!]
  ) {
    primaryStorageList(
      conditions: $conditions
      extraConditions: $extraConditions
      start: $start
      limit: $limit
      sortBy: $sortBy
      sortDirection: $sortDirection
      type: $type
      replyWithCount: true
    ) {
      total
      list {
        uuid
        name
        description
        createDate
        lastOpDate
        attachedClusterUuids
        reservedCapacity
        reservedPhysicalCapacity
        availableCapacity
        availablePhysicalCapacity
        fsid
        defaultProtocol
        mons {
          hostname
        }
        mountPath
        pools {
          uuid
          type
          aliasName
          poolName
          availableCapacity
        }
        sharedBlockGroupType
        sharedBlocks {
          uuid
          name
        }
        state
        status
        systemUsedCapacity
        totalCapacity
        totalPhysicalCapacity
        type
        url
        volumeCount
        vmInstanceCount
        cbdMdsCount
        systemTag {
          nocephx
          thinProvision
          thinProvisionUuid
          gatewayCidr
          rootVolumePoolName
          dataVolumePoolName
          imageCachePoolName
          nfsMountOptions
          cephToken
          cephVendor
          coldMigrateNetwork
        }
        expired {
          isExpired
          dayDifference
        }
        zone {
          uuid
          name
        }
        clusters {
          uuid
          name
        }
        primaryStorageCapacity {
          totalPhysicalCapacity
          availablePhysicalCapacity
          overProvisioningPrimaryStorage
          thresholdPrimaryStoragePhysicalCapacity
          systemUsedCapacity
          reservedCapacity
          volumeSnapshotSize
          imageCacheSize
          volumeSize
          vmTemplateVolumeCacheSize
        }
        storageCapacityForLocalStorage {
          reservedPhysicalCapacity
          totalPhysicalCapacity
          availablePhysicalCapacity
          availableCapacity
        }
        zoneUuid
      }
    }
  }
`;

export default function PrimaryStorageList(
  props: IListProps<PrimaryStorageVO> & { gql?: any },
) {
  const queryConfig = useQueryConfig(props.defaultQuery);
  const actionConfig = useActionConfig();
  const columnConfig = useColumnConfig({
    view: props.view,
    defaultQuery: props.defaultQuery,
  });
  const resourceAttributeConfig = useDefaultResourceAttributeConfig();

  return (
    <TableList
      columnConfig={columnConfig}
      actionConfig={actionConfig}
      queryConfig={queryConfig}
      gql={props?.gql ?? PRIMARY_STORAGE_LIST}
      type="PrimaryStorageVO"
      resource="primary.storage"
      toolbar={["search", "refresh", "operation", "setting"]}
      resourceAttributeConfig={resourceAttributeConfig}
      {...props}
    />
  );
}
