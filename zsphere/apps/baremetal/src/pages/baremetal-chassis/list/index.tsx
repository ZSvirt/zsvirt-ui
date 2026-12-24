import { gql } from "@apollo/client";
import { TableList } from "@zstack/zsphere-components";
import { useQueryConfig } from "@zstack/zsphere-engine/src/baremetal-chassis";
import type { IListProps } from "@zstack/zsphere-types";
import type { BaremetalChassis as IBaremetalChassis } from "@zstack/zsphere-types/graphql";
import React from "react";

import useAtionConfig from "../config/useActionConfig";
import useColumnConfig from "../config/useColumnConfig";

const BAREMETAL_CHASSIS_LIST = gql`
  fragment BaremetalChassisFields on BaremetalChassis {
    uuid
    name
    description
    ipmiAddress
    ipmiPort
    ipmiUsername
    ipmiPassword
    zoneUuid
    clusterUuid
    cluster {
      uuid
      name
    }
    pxeServerUuid
    state
    status
    powerStatus
    hardwareInfos {
      uuid
      type
      content
      chassisUuid
      createDate
      lastOpDate
    }
    baremetalInstance {
      uuid
      name
      state
    }
    zone {
      uuid
      name
    }
    createDate
    lastOpDate
  }

  query baremetalChassisList(
    $conditions: [Condition!]
    $start: Int
    $limit: Int
    $extraConditions: [Condition!]
    $sortBy: String
    $sortDirection: SortDirectionValidValues
  ) {
    baremetalChassisList(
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
        ...BaremetalChassisFields
      }
    }
  }
`;

const BareMetalChassisList: React.FC<IListProps<IBaremetalChassis>> = (
  props,
) => {
  const queryConfig = useQueryConfig();
  const actionConfig = useAtionConfig();
  const columnConfig = useColumnConfig();

  return (
    <TableList
      columnConfig={columnConfig}
      actionConfig={actionConfig}
      queryConfig={queryConfig}
      gql={BAREMETAL_CHASSIS_LIST}
      type="BaremetalChassis"
      resource="baremetal.chassis"
      {...props}
    />
  );
};

export default BareMetalChassisList;
