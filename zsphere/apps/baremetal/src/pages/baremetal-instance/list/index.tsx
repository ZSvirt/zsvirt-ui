import { gql } from "@apollo/client";
import type { ITableListProps } from "@zstack/zsphere-components";
import { TableList } from "@zstack/zsphere-components";
import type { IListProps } from "@zstack/zsphere-types";
import type { BaremetalInstance as IBaremetalInstance } from "@zstack/zsphere-types/graphql";
import React from "react";

import { useDefaultResourceAttributeConfig } from "../../../components/resource-attribute";
import useActionConfig from "../config/useActionConfig";
import useColumnConfig from "../config/useColumnConfig";
import useQueryConfig from "../config/useQueryConfig";

const BAREMETAL_INSTANCE_LIST = gql`
  fragment baremetalInstanceFields on BaremetalInstance {
    name
    description
    uuid
    state
    status
    platform
    chassisUuid
    cluster {
      uuid
      name
    }
    managementIp
    port
    hardwareInfo {
      cpuNum
      cpuModel
      memory
    }
    tag {
      ownerUuid
      name
      uuid
      color
    }
    resourceAttributeValues {
      keyUuid
      value
    }
    owner {
      uuid
      name
    }
    image {
      uuid
      name
    }
    baremetalPxeServer {
      uuid
      attachedClusterUuids
    }
    baremetalChassis {
      name
      uuid
    }
    zone {
      uuid
      name
    }
    createDate
  }

  query baremetalInstanceList(
    $conditions: [Condition!]
    $extraConditions: [Condition!]
    $start: Int
    $limit: Int
    $sortBy: String
    $sortDirection: SortDirectionValidValues
  ) {
    baremetalInstanceList(
      conditions: $conditions
      extraConditions: $extraConditions
      start: $start
      limit: $limit
      replyWithCount: true
      sortBy: $sortBy
      sortDirection: $sortDirection
    ) {
      list {
        ...baremetalInstanceFields
      }
      total
    }
  }
`;

const toolbar: ITableListProps<IBaremetalInstance>["toolbar"] = [
  "refresh",
  "operation",
  "search",
  "setting",
  "export",
];

const BareMetalInstanceList: React.FC<IListProps<IBaremetalInstance>> = (
  props,
) => {
  const queryConfig = useQueryConfig({
    defaultQuery: props.defaultQuery,
  });
  const actionConfig = useActionConfig();
  const columnConfig = useColumnConfig();
  const resourceAttributeConfig = useDefaultResourceAttributeConfig();

  return (
    <TableList
      columnConfig={columnConfig}
      actionConfig={actionConfig}
      queryConfig={queryConfig}
      gql={BAREMETAL_INSTANCE_LIST}
      type="BaremetalInstance"
      resource="baremetal.instance"
      resourceAttributeConfig={resourceAttributeConfig}
      toolbar={toolbar}
      {...props}
    />
  );
};

export default BareMetalInstanceList;
