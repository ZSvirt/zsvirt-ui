import { Text } from "@zstack/design";
import { useColumnConfig } from "@zstack/zsphere-engine/src/lun-device";
import type { CandidateSharedBlock as ICandidateSharedBlock } from "@zstack/zsphere-types/graphql";
import { formatStorage } from "@zstack/zsphere-utils";
import { useMemo } from "react";
import { useIntl } from "react-intl";

export default (managed: boolean) => {
  const intl = useIntl();
  const columnConfig = useColumnConfig<ICandidateSharedBlock>([
    {
      key: "size",
      render: (value) => formatStorage(value.size || 0),
    },
  ]);
  return useMemo(
    () => ({
      ...columnConfig,
      list: [
        ...columnConfig.list,
        {
          key: "managedLunUuid",
          title: intl.formatMessage({ id: "uuid", defaultMessage: "UUID" }),
          width: 200,
          render: (item: ICandidateSharedBlock) => (
            <Text>{item.managedLunUuid}</Text>
          ),
        },
      ],
      viewMap: {
        ...columnConfig.viewMap,
        select: managed
          ? ["managedLunUuid", ...columnConfig.viewMap.select]
          : columnConfig.viewMap.select,
      },
    }),
    [columnConfig, intl, managed],
  );
};
