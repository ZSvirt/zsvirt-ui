import { Text } from "@zstack/design";
import { TableDetailLink } from "@zstack/zsphere-components";
import { Constant } from "@zstack/zsphere-components";
import { ConstantEnum, ConstantType } from "@zstack/zsphere-constant";
import { useColumnConfig } from "@zstack/zsphere-engine/src/disk";
import type { HostBlockDevices } from "@zstack/zsphere-types/graphql";
import { formatStorage } from "@zstack/zsphere-utils";
import { isNil } from "lodash-es";

export default () => {
  return useColumnConfig<HostBlockDevices>([
    {
      key: "device",
      sortKey: "name",
      render: (record) => {
        return (
          <Text>
            <TableDetailLink currentRow={record}>{record.name}</TableDetailLink>
          </Text>
        );
      },
    },
    {
      key: "state",
      render: (current) => {
        if (isNil(current.smartPassed)) {
          return (
            <Constant
              enumType={ConstantType.HardwareState}
              value={ConstantEnum.Unknown}
            />
          );
        }
        if (current.smartPassed) {
          return (
            <Constant
              enumType={ConstantType.HardwareState}
              value={ConstantEnum.Normal}
            />
          );
        }
        return (
          <Constant
            enumType={ConstantType.HardwareState}
            value={ConstantEnum.Abnormal}
          />
        );
      },
    },
    {
      key: "diskType",
      formatter: (record) => record.mediaType,
    },
    {
      key: "size",
      formatter: (record) => formatStorage(record.size ?? 0, 2),
    },
  ]);
};
