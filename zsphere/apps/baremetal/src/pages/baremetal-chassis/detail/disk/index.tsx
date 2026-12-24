import { gql } from "@apollo/client";
import { TableList } from "@zstack/zsphere-components";
import {
  useQueryConfig,
  useColumnConfig,
} from "@zstack/zsphere-engine/src/baremetal-disk";
import type { IListProps } from "@zstack/zsphere-types";
import type { BaremetalChassisDiskInfo } from "@zstack/zsphere-types/graphql";
import React from "react";

const BAREMETAL_CHASSIS_DISK_INFO_LIST = gql`
  query baremetalChassisDiskInfoList(
    $conditions: [Condition!]
    $start: Int
    $limit: Int
    $extraConditions: [Condition!]
    $sortBy: String
    $sortDirection: SortDirectionValidValues
  ) {
    baremetalChassisDiskInfoList(
      start: $start
      limit: $limit
      replyWithCount: true
      conditions: $conditions
      extraConditions: $extraConditions
      sortBy: $sortBy
      sortDirection: $sortDirection
    ) {
      total
      list {
        name
        size
      }
    }
  }
`;

const DiskList: React.FC<IListProps<BaremetalChassisDiskInfo>> = (props) => {
  const queryConfig = useQueryConfig();
  const columnConfig = useColumnConfig<BaremetalChassisDiskInfo>([
    {
      key: "name",
      render: (current: BaremetalChassisDiskInfo) => {
        return current.name;
      },
    },
  ]);

  return (
    <TableList
      toolbar={["refresh"]}
      columnConfig={columnConfig}
      queryConfig={queryConfig}
      gql={BAREMETAL_CHASSIS_DISK_INFO_LIST}
      type="BaremetalDisk"
      rowSelection={false}
      {...props}
    />
  );
};

export default DiskList;
