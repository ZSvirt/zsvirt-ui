import { Text } from "@zstack/design";
import {
  Tag,
  ResourceName,
  Link,
  ShareType,
  useShareTypeFilters,
} from "@zstack/zsphere-components";
import { ConstantType } from "@zstack/zsphere-constant";
import { useColumnConfig as _useColumnConfig } from "@zstack/zsphere-engine/src/l2-network";
import { LeftNavType } from "@zstack/zsphere-types";
import type { L2Network as IL2Network } from "@zstack/zsphere-types/graphql";
import { useIntl } from "react-intl";

import style from "./style.module.less";

export default (...args: any) => {
  const intl = useIntl();
  const shareTypeFilters = useShareTypeFilters(args?.view);

  return _useColumnConfig([
    {
      key: "name",
      render: (current: IL2Network) => (
        <div className={style.nameCell}>
          {args?.view?.includes("select") ? (
            <Text>{current?.name}</Text>
          ) : (
            <ResourceName
              value={current?.name}
              isRouterManaged
              link={{
                to: `/l2-network`,
                microAppName: "virtualization-resource",
                uuid: current?.uuid,
                leftnav: LeftNavType.Network,
              }}
            />
          )}
          {current.isDefault && (
            <Tag round level="weak" className={style.defaultTag}>
              {intl.formatMessage({ id: "default", defaultMessage: "Default" })}
            </Tag>
          )}
        </div>
      ),
    },
    {
      key: "physicalInterface",
      title: intl.formatMessage({
        id: "virtualization.up.bond.with.nickname",
        defaultMessage: "Uplink (Bond)",
      }),
    },
    {
      key: "virtualization.vni",
      formatter: (l2: IL2Network) => l2.vlan || l2.vni || "",
      sortKey: "virtualNetworkId",
    },
    {
      key: "shareType",
      render: (row: IL2Network) => {
        return <ShareType type={row.shareType!} />;
      },
      filters: shareTypeFilters,
      filterEnumType: ConstantType.ShareType,
      auth: {
        type: "block",
        authKey: "share.type",
        resource: "common",
      },
    },
    {
      key: "owner",
      auth: { type: "block", authKey: "owner", resource: "l2.network" },
      render: (value: any) => {
        return (
          <Link.Owner uuid={value?.owner?.uuid} type={value?.owner?.type}>
            {value?.owner?.name}
          </Link.Owner>
        );
      },
    },
  ]);
};
