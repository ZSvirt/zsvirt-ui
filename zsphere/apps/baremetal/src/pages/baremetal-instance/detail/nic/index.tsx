import { gql } from "@apollo/client";
import { Text } from "@zstack/design";
import { ResourceName, TableList } from "@zstack/zsphere-components";
import {
  useQueryConfig,
  useColumnConfig,
} from "@zstack/zsphere-engine/src/baremetal-nic";
import type { IListProps } from "@zstack/zsphere-types";
import { LeftNavType } from "@zstack/zsphere-types";
import type { BaremetalNic as IBaremetalNic } from "@zstack/zsphere-types/graphql";
import React from "react";

const BAREMETAL_NIC_LIST = gql`
  query baremetalNicList($conditions: [Condition!], $start: Int, $limit: Int) {
    baremetalNicList(
      conditions: $conditions
      start: $start
      limit: $limit
      replyWithCount: true
    ) {
      list {
        uuid
        ip
        mac
        netmask
        pxe
        gateway
        l3Network {
          name
          uuid
          networkType
        }
        createDate
      }
      total
    }
  }
`;

const NicList: React.FC<IListProps<IBaremetalNic>> = (props) => {
  const queryConfig = useQueryConfig();
  const columnConfig = useColumnConfig<IBaremetalNic>([
    {
      key: "pxe",
      render: (current: IBaremetalNic) => {
        return `${current?.pxe}`;
      },
    },
    {
      key: "network",
      render: (current: IBaremetalNic) => {
        return (
          <ResourceName
            value={current?.l3Network?.name}
            link={{
              uuid: current.l3Network?.uuid,
              to: "/l3-network",
              microAppName: "virtualization-resource",
              leftnav: LeftNavType.Network,
            }}
          />
        );
      },
    },
    {
      key: "mac",
      render: (current: IBaremetalNic) => {
        return <Text>{current.mac}</Text>;
      },
    },
  ]);

  return (
    <TableList
      toolbar={["refresh"]}
      columnConfig={columnConfig}
      queryConfig={queryConfig}
      gql={BAREMETAL_NIC_LIST}
      rowSelection={false}
      type="BaremetalNic"
      {...props}
    />
  );
};

export default NicList;
