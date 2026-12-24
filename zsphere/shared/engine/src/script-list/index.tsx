import { Constant, Text } from "@zstack/design";
import { useTime } from "@zstack/hooks";
import type { ITableListProps } from "@zstack/zsphere-components";
import { ConstantType } from "@zstack/zsphere-constant";
import type { Item } from "@zstack/zsphere-types";
import { useMemo } from "react";
import { useIntl } from "react-intl";

import type { ICandidate, IColumnType, IQueryProps } from "../../utils";
import { formatLinkUuid, formatValue, getOption, handleColumnList, Link } from "../../utils";
import { useScriptQueryConfig } from "../script-query-config";

export { default as useActionConfig } from "./useActionConfig";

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
        width: 200,
        sorter: true,
        render: (item: T) => {
          const value = formatValue("name", item, options);
          const target = getOption("name", options)?.linkResource;
          return target && value ? (
            <Link to={target} uuid={formatLinkUuid("name", item, options)}>{value}</Link>
          ) : <Text>{value}</Text>;
        },
      },
      {
        key: "platform",
        title: intl.formatMessage({ id: "platform", defaultMessage: "Platform" }),
        render: (item: T) => <Constant value={item.platform} enumType={ConstantType.ImagePlatform} />,
      },
      {
        key: "scriptType",
        title: intl.formatMessage({ id: "scriptType", defaultMessage: "Script Type" }),
        render: (item: T) => item.scriptType,
      },
      {
        key: "description",
        title: intl.formatMessage({ id: "description", defaultMessage: "Description" }),
        width: 280,
        render: (item: T) => <Text>{item.description}</Text>,
      },
      {
        key: "createDate",
        title: intl.formatMessage({ id: "createDate", defaultMessage: "Creation Time" }),
        sorter: true,
        render: (item: T) => item.createDate && getServerTime(item.createDate).format("YYYY-MM-DD HH:mm:ss"),
      },
    ];
    const columnOptions = options.map(({ filterOptions, ...option }) => {
      if (option.key === "platform") {
        return { ...option, filterOptions, filterEnumType: ConstantType.ImagePlatform };
      }
      if (option.key === "scriptType" && filterOptions) {
        return { ...option, filters: Object.values(filterOptions).map((value) => ({ value, text: value })) };
      }
      return { ...option, filterOptions };
    });

    return { list: handleColumnList(columnOptions, list), viewMap: { main: list.map(({ key }) => key) } };
  }, [intl, options, getServerTime]);
}

export function useQueryConfig(
  options: Array<Partial<ICandidate> & Pick<ICandidate, "key">> = [],
  props?: IQueryProps,
): ICandidate[] {
  const intl = useIntl();
  return useScriptQueryConfig([
    { key: "name", label: intl.formatMessage({ id: "name", defaultMessage: "Name" }), type: "input" },
    { key: "uuid", label: intl.formatMessage({ id: "uuid", defaultMessage: "UUID" }), type: "input" },
  ], options, props);
}
