import { TabsRoot, TabsList, TabsTrigger, TabsContent } from "@zstack/design";
import { TableList } from "@zstack/zsphere-components";
import { Op, type IListProps } from "@zstack/zsphere-types";
import type { CandidateSharedBlock as ICandidateSharedBlock } from "@zstack/zsphere-types/graphql";
import React, { useMemo, useState } from "react";
import { useIntl } from "react-intl";

import { candidateSharedBlockList } from "../../../../gql/shared-block.gql";
import { useQueryConfig, useColumnConfig } from "../config/index";
import UnmanagedLunWarning from "../unmanaged-warning";

import styles from "../style.module.less";

const SharedBlockList: React.FC<IListProps<ICandidateSharedBlock>> = (
  props,
) => {
  const intl = useIntl();
  const [managementStatus, setManagementStatus] = useState("managed");
  const defaultQuery = useMemo(
    () => ({
      ...props.defaultQuery,
      start: 0,
      conditions: [
        ...(props.defaultQuery?.conditions ?? []),
        { key: "managementStatus", op: Op.eq, value: managementStatus },
      ],
    }),
    [props.defaultQuery, managementStatus],
  );
  const queryConfig = useQueryConfig(defaultQuery);
  const columnConfig = useColumnConfig(managementStatus === "managed");
  const columnKeys =
    props.columnKeys &&
    (managementStatus === "managed"
      ? ["managedLunUuid" as const, ...props.columnKeys]
      : props.columnKeys);
  const showWarning =
    managementStatus === "unmanaged" ||
    props.value?.some((item) => item.managementStatus === "unmanaged");

  return (
    <TabsRoot
      className={styles.container}
      value={managementStatus}
      onValueChange={(value) => {
        props.onChange?.([]);
        setManagementStatus(value);
      }}
    >
      <TabsList variant="line" className="border-x-0 border-t-0">
        <TabsTrigger
          value="managed"
          variant="line"
          className="border-0"
          label={intl.formatMessage({
            id: "san.lun.managed",
            defaultMessage: "已纳管",
          })}
        />
        <TabsTrigger
          value="unmanaged"
          variant="line"
          className="border-0"
          label={intl.formatMessage({
            id: "san.lun.unmanaged",
            defaultMessage: "未纳管",
          })}
        />
      </TabsList>
      {showWarning && <UnmanagedLunWarning />}
      <TabsContent value={managementStatus} className={styles.content}>
        <TableList
          {...props}
          key={managementStatus}
          rowKey="uuid"
          toolbar={[]}
          columnKeys={columnKeys}
          columnConfig={columnConfig}
          queryConfig={queryConfig}
          defaultQuery={defaultQuery}
          preserveSelectedOnQueryChange
          gql={candidateSharedBlockList}
          resource="candidate.shared.block"
          type="CandidateSharedBlock"
        />
      </TabsContent>
    </TabsRoot>
  );
};

export default SharedBlockList;
