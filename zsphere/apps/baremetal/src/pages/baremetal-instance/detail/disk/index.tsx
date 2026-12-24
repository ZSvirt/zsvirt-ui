import { gql } from "@apollo/client";
import { Text } from "@zstack/design";
import { TableList } from "@zstack/zsphere-components";
import {
  useQueryConfig,
  useColumnConfig,
} from "@zstack/zsphere-engine/src/baremetal-disk";
import type { IListProps } from "@zstack/zsphere-types";
import type { BaremetalDisk } from "@zstack/zsphere-types/graphql";
import React from "react";

const BAREMETAL_DISK_LIST = gql`
  query baremetalDiskList($conditions: [Condition!], $start: Int, $limit: Int) {
    baremetalDiskList(
      conditions: $conditions
      start: $start
      limit: $limit
      replyWithCount: true
    ) {
      list {
        name
        size
      }
      total
    }
  }
`;

const DiskList: React.FC<IListProps<BaremetalDisk>> = (props) => {
  const queryConfig = useQueryConfig();
  const columnConfig = useColumnConfig<BaremetalDisk>([
    {
      key: "name",
      render: (current: BaremetalDisk) => {
        return <Text>{current.name}</Text>;
      },
    },
  ]);

  return (
    <TableList
      toolbar={["refresh"]}
      columnConfig={columnConfig}
      queryConfig={queryConfig}
      gql={BAREMETAL_DISK_LIST}
      type="BaremetalDisk"
      rowSelection={false}
      {...props}
    />
  );
};

export default DiskList;
