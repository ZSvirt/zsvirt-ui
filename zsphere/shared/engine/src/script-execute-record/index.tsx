import { useTime } from "@zstack/hooks";
import type { ITableListProps } from "@zstack/zsphere-components";
import type { Item } from "@zstack/zsphere-types";
import { useMemo } from "react";
import { useIntl } from "react-intl";

import type { ICandidate, IColumnType, IQueryProps } from "../../utils";
import { handleColumnList } from "../../utils";
import { useScriptQueryConfig } from "../script-query-config";

export function useColumnConfig<T extends Item>(
  options: IColumnType<T>[] = [],
): ITableListProps<T>["columnConfig"] {
  const intl = useIntl();
  const { getServerTime } = useTime();

  return useMemo(() => {
    const list: IColumnType<T>[] = [
      {
        key: "name",
        title: intl.formatMessage({ id: "name", defaultMessage: "Name" }),
        sorter: true,
        sortKey: "recordName",
        render: (item: T) => item.recordName,
      },
      {
        key: "scriptName",
        title: intl.formatMessage({ id: "scriptName", defaultMessage: "Script Name" }),
        render: (item: T) => item.relatedScript?.name ?? item.scriptUuid,
      },
      {
        key: "scriptType",
        title: intl.formatMessage({ id: "scriptType", defaultMessage: "Script Type" }),
        render: (item: T) => item.relatedScript?.scriptType,
      },
      {
        key: "operator",
        title: intl.formatMessage({ id: "operator", defaultMessage: "Operator" }),
        render: (item: T) => item.executor,
      },
      {
        key: "status",
        title: intl.formatMessage({ id: "status", defaultMessage: "Status" }),
        render: (item: T) => item.status,
      },
      {
        key: "startTime",
        title: intl.formatMessage({ id: "startTime", defaultMessage: "Start Time" }),
        sorter: true,
        render: (item: T) => item.startTime && getServerTime(item.startTime).format("YYYY-MM-DD HH:mm:ss"),
      },
      {
        key: "endTime",
        title: intl.formatMessage({ id: "endTime", defaultMessage: "End Time" }),
        render: (item: T) => item.endTime && getServerTime(item.endTime).format("YYYY-MM-DD HH:mm:ss"),
      },
    ];
    const columnOptions = options.map(({ filterOptions, ...option }) =>
      option.key === "scriptType" && filterOptions
        ? { ...option, filters: Object.values(filterOptions).map((value) => ({ value, text: value })) }
        : { ...option, filterOptions },
    );
    const keys = list.map(({ key }) => key);

    return { list: handleColumnList(columnOptions, list), viewMap: { main: keys, sub: keys } };
  }, [intl, options, getServerTime]);
}

export function useQueryConfig(
  options: Array<Partial<ICandidate> & Pick<ICandidate, "key">> = [],
  props?: IQueryProps,
): ICandidate[] {
  const intl = useIntl();
  return useScriptQueryConfig([
    { key: "name", searchKey: "recordName", label: intl.formatMessage({ id: "name", defaultMessage: "Name" }), type: "input" },
    { key: "operator", searchKey: "executor", label: intl.formatMessage({ id: "operator", defaultMessage: "Operator" }), type: "input" },
    { key: "uuid", label: intl.formatMessage({ id: "uuid", defaultMessage: "UUID" }), type: "input" },
  ], options, props);
}
