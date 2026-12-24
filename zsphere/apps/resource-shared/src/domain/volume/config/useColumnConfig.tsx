import { Text } from "@zstack/design";
import {
  Constant,
  Link,
  ResourceName,
  useAuth,
} from "@zstack/zsphere-components";
import { ConstantType } from "@zstack/zsphere-constant";
import { useColumnConfig } from "@zstack/zsphere-engine/src/volume";
import type { IOption } from "@zstack/zsphere-engine/src/volume/useColumnConfig";
import {
  LeftNavType,
  NavView,
  VolumeStatus,
  VolumeType,
} from "@zstack/zsphere-types";
import type { Volume as IVolume } from "@zstack/zsphere-types/graphql";
import { formatStorage } from "@zstack/zsphere-utils";
import { omit as _omit } from "lodash-es";
import { useCallback, useMemo } from "react";
import { useIntl } from "react-intl";
import { useSearchParams } from "react-router";

import { AssociatedObjectNames } from "./associated-object-names";

import style from "./style.module.less";

export default ({ view }: { view: string }) => {
  const intl = useIntl();
  const { hasAuth } = useAuth();
  const [searchParams] = useSearchParams();
  const filterStatus = searchParams.get("dashboardState") as string | null;
  const getFilteredAttached = useCallback(() => {
    switch (filterStatus) {
      case "Attached":
        return ["true"];
      case "NotAttached":
        return ["false"];
      default:
        return [];
    }
  }, [filterStatus]);

  const hasBackupdataAuth = useMemo(
    () =>
      hasAuth({
        type: "view",
        authKey: "list",
        resource: "local.backup.data.vo",
      }),
    [],
  );

  const typeFilterOptions = useMemo(
    () => _omit(VolumeType, [VolumeType.Memory]),
    [],
  );

  const option: IOption<IVolume> = useMemo(
    () => [
      {
        key: "name",
        render: ({ name }) => {
          return <Text>{name}</Text>;
        },
      },
      {
        key: "backupDataCount",
        render: ({ relatedResource, uuid, status }) => {
          if (hasBackupdataAuth && status !== VolumeStatus.Deleted) {
            return (
              <Link
                to={{
                  pathname: `/volume/detail?uuid=${uuid}`,
                  state: {
                    _keyArr: ["volume", "backup.data"],
                  },
                }}
                microAppName="resource-pool"
                key={uuid}
              >
                {relatedResource?.backupData || 0}
              </Link>
            );
          }
          return relatedResource?.backupData || 0;
        },
      },
      {
        key: "type",
        filterEnumType: ConstantType.VolumeType,
        filterOptions: typeFilterOptions,
      },
      {
        key: "actualSize",
        formatter: ({ actualSize = 0 }) => formatStorage(actualSize, 2),
      },
      {
        key: "size",
        formatter: ({ size = 0 }) => formatStorage(size, 2),
      },
      {
        key: "vm-instance",
        searchKey: "__attachedVm__",
        filterMultiple: false,
        gqlKey: "vmInstance",
        filters:
          view !== "sub.virtualization.zone.recyle"
            ? [
                {
                  text: intl.formatMessage({
                    id: "loaded",
                    defaultMessage: "Attached",
                  }),
                  value: "true",
                },
                {
                  text: intl.formatMessage({
                    id: "notLoaded",
                    defaultMessage: "Unattached",
                  }),
                  value: "false",
                },
              ]
            : null,
        defaultFilteredValue: getFilteredAttached(),
        render: ({
          vmInstance,
          templatedVmInstance,
          templatedVmInstanceCache,
        }) => {
          if (vmInstance?.length > 0) {
            return (
              <AssociatedObjectNames
                items={vmInstance}
                getLink={(item) =>
                  item.uuid
                    ? {
                        to: "/vm",
                        microAppName: "virtualization-resource",
                        uuid: item.uuid,
                        leftnav: LeftNavType.ClusterHost,
                        navView: NavView.Resource,
                      }
                    : undefined
                }
              />
            );
          }
          if (templatedVmInstance?.length > 0) {
            return (
              <AssociatedObjectNames
                items={templatedVmInstance}
                getLink={(item) =>
                  item.uuid
                    ? {
                        to: "/vm-template",
                        microAppName: "virtualization-resource",
                        uuid: item.uuid,
                        leftnav: LeftNavType.TemplateVm,
                        navView: NavView.Template,
                      }
                    : undefined
                }
              />
            );
          }
          if (templatedVmInstanceCache?.length > 0) {
            return <AssociatedObjectNames items={templatedVmInstanceCache} />;
          }
          return (
            <span className={style[`text-color`]}>
              {intl.formatMessage({ id: "none", defaultMessage: "None" })}
            </span>
          );
        },
      },
      {
        key: "primary-storage",
        gqlKey: "primaryStorage",
        auth: {
          type: "block",
          authKey: "primary.storage",
          resource: "volume",
        },
        render: ({ primaryStorage }) => (
          <Text>{primaryStorage ? primaryStorage.name : ""}</Text>
        ),
      },
      {
        key: "backup.task.status",
        render: ({ backupTaskStatus }: IVolume) => {
          return <Constant value={backupTaskStatus as any} />;
        },
      },
      {
        key: "lastDetachTime",
        formatter: (value) => value?.lastDetachDate,
      },
      {
        key: "isShareable",
        auth: {
          type: "block",
          authKey: "isShareable",
          resource: "volume",
        },
        searchKey: "__shareable__",
        filters: [
          {
            text: intl.formatMessage({ id: "yes", defaultMessage: "Yes" }),
            value: "true",
          },
          {
            text: intl.formatMessage({ id: "no", defaultMessage: "No" }),
            value: "false",
          },
        ],
        render: ({ isShareable = false }) =>
          isShareable
            ? intl.formatMessage({ id: "yes", defaultMessage: "Yes" })
            : intl.formatMessage({ id: "no", defaultMessage: "No" }),
      },
      {
        key: "encrypted",
        filters: [
          {
            text: intl.formatMessage({
              id: "encrypted",
              defaultMessage: "加密",
            }),
            value: "true",
          },
          {
            text: intl.formatMessage({
              id: "not.encrypted",
              defaultMessage: "不加密",
            }),
            value: "false",
          },
        ],
        render: ({ encrypted = false }) =>
          encrypted
            ? intl.formatMessage({ id: "encrypted", defaultMessage: "加密" })
            : intl.formatMessage({
                id: "not.encrypted",
                defaultMessage: "不加密",
              }),
      },
      {
        key: "zone",
        render: (current) => {
          return (
            <ResourceName
              value={current.primaryStorage?.zone?.name}
              link={{
                leftnav: LeftNavType.ClusterHost,
                to: `/zone`,
                microAppName: "virtualization-resource",
                uuid: current.primaryStorage?.zone?.uuid,
              }}
            />
          );
        },
      },
    ],
    [hasBackupdataAuth, intl, typeFilterOptions],
  );

  return useColumnConfig<IVolume>(option);
};
