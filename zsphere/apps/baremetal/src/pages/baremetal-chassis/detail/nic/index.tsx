import { gql } from "@apollo/client";
import { TableList } from "@zstack/zsphere-components";
import {
  useQueryConfig,
  useColumnConfig,
} from "@zstack/zsphere-engine/src/baremetal-nic";
import type { IListProps } from "@zstack/zsphere-types";
import type { BaremetalChassisNicInfo as IBaremetalChassisNicInfo } from "@zstack/zsphere-types/graphql";
import React from "react";

const BAREMETAL_CHASSIS_NIC_INFO_LIST = gql`
  query baremetalChassisNicInfoList(
    $conditions: [Condition!]
    $start: Int
    $limit: Int
    $extraConditions: [Condition!]
    $sortBy: String
    $sortDirection: SortDirectionValidValues
  ) {
    baremetalChassisNicInfoList(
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
        devname
        mac
        speed
        pxe
        ip
      }
    }
  }
`;

const NicList: React.FC<IListProps<IBaremetalChassisNicInfo>> = (props) => {
  const queryConfig = useQueryConfig();
  const columnConfig = useColumnConfig<IBaremetalChassisNicInfo>([
    {
      key: "name",
      render: (current: IBaremetalChassisNicInfo) => {
        return current?.devname;
      },
    },
    {
      key: "mac",
      render: (current: IBaremetalChassisNicInfo) => {
        return current?.mac;
      },
    },
    {
      key: "internet.speed",
      render: (current: IBaremetalChassisNicInfo) => {
        return current?.speed;
      },
    },
  ]);

  return (
    <TableList
      toolbar={["refresh"]}
      columnConfig={columnConfig}
      queryConfig={queryConfig}
      gql={BAREMETAL_CHASSIS_NIC_INFO_LIST}
      rowSelection={false}
      type="BaremetalNic"
      {...props}
    />
  );
};

export default NicList;
