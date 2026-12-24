import { Text } from "@zstack/design";
import { useTime } from "@zstack/hooks";
import { IconAlertTriangleFill } from "@zstack/icon";
import type { ListItem } from "@zstack/zsphere-components";
import { List, ResourceName } from "@zstack/zsphere-components";
import { DraggableCard } from "@zstack/zsphere-components";
import { LongText, CopyableText } from "@zstack/zsphere-design-biz";
import { LeftNavType, VmInstanceState } from "@zstack/zsphere-types";
import type { VolumeSnapshot } from "@zstack/zsphere-types/graphql";
import { formatStorage } from "@zstack/zsphere-utils";
import React, { useMemo } from "react";
import { useIntl } from "react-intl";

import type { DisplayLocationType, SnapshotGroupDetail } from "../../../types";

import style from "./style.module.less";

type SnapshotDetail = SnapshotGroupDetail | VolumeSnapshot;

const isSnapshotGroupDetail = (
  detail?: SnapshotDetail,
): detail is SnapshotGroupDetail =>
  detail !== undefined && "volumeSnapshotRefs" in detail;

interface IProps {
  detail?: SnapshotDetail;
  onCollapseChange?: (e: boolean) => void;
  collapsed?: boolean;
  displayLocation: DisplayLocationType;
}

const BasicInfo: React.FC<IProps> = ({ detail, displayLocation }) => {
  const intl = useIntl();
  const { getServerTime } = useTime();
  const groupDetail =
    detail && isSnapshotGroupDetail(detail) ? detail : undefined;
  const singleDetail =
    detail && !isSnapshotGroupDetail(detail) ? detail : undefined;
  const { description, uuid, createDate } = detail ?? {};
  const volumeSnapshotRefs =
    groupDetail?.volumeSnapshotRefs ??
    singleDetail?.group?.volumeSnapshotRefs ??
    [];
  const totalSize = groupDetail?.totalSize;
  const size = singleDetail?.size;
  const vm = groupDetail?.vmInstance ?? singleDetail?.volume?.vmInstance?.[0];
  const { name: vmName, uuid: vmUuid, state: vmState } = vm || {};
  const haveMemorySnapshot = volumeSnapshotRefs.some(
    (ref) => ref.volumeType === "Memory",
  );
  const integrityStatus =
    groupDetail && typeof groupDetail.incomplete === "boolean"
      ? groupDetail.incomplete
      : undefined;

  const vmNameItem = useMemo(() => {
    if (!detail) {
      return null;
    }
    if (vmState === VmInstanceState.Destroyed) {
      return <Text>{vmName}</Text>;
    }

    return displayLocation === "list" ? (
      <ResourceName
        isRouterManaged
        value={vmName}
        link={{
          uuid: vmUuid,
          to: "/vm",
          microAppName: "virtualization-resource",
          leftnav: LeftNavType.ClusterHost,
          keepState: false,
        }}
      />
    ) : (
      <Text>{vmName}</Text>
    );
  }, [detail, displayLocation, vmName, vmState, vmUuid]);

  const list = useMemo<ListItem[]>(() => {
    if (!detail) {
      return [];
    }

    return [
      {
        label: intl.formatMessage({
          id: "virtualization.vm",
          defaultMessage: "Virtual Machine",
        }),
        value: vmNameItem,
      },
      {
        label: intl.formatMessage({
          id: "memory.snapshot",
          defaultMessage: "Memory Snapshot",
        }),
        value: haveMemorySnapshot
          ? intl.formatMessage({ id: "yes", defaultMessage: "Yes" })
          : intl.formatMessage({ id: "no", defaultMessage: "No" }),
      },
      {
        label: intl.formatMessage({
          id: "virtualization.harddisk.count",
          defaultMessage: "Disks",
        }),
        value: volumeSnapshotRefs?.length ?? 1,
      },
      {
        label: intl.formatMessage({
          id: "virtualization.totalCapacity",
          defaultMessage: "Total Capacity",
        }),
        value: formatStorage(totalSize || size || 0, 2),
      },
      {
        label: intl.formatMessage({
          id: "uuid",
          defaultMessage: "UUID",
        }),
        value: <CopyableText>{uuid || ""}</CopyableText>,
      },
      {
        label: intl.formatMessage({
          id: "description",
          defaultMessage: "Description",
        }),
        value: <LongText value={description || undefined} canModify />,
      },
      {
        label: intl.formatMessage({
          id: "createTime",
          defaultMessage: "Creation Time",
        }),
        value: createDate
          ? getServerTime(createDate).format("YYYY-MM-DD HH:mm:ss")
          : "",
      },
      ...(integrityStatus === undefined
        ? []
        : [
            {
              label: intl.formatMessage({
                id: "virtualization.snapshot.group.integrity.status",
                defaultMessage: "快照状态",
              }),
              value: integrityStatus ? (
                <span className={style.integrityStatus}>
                  <IconAlertTriangleFill
                    className={style.integrityWarningIcon}
                  />
                  <span>
                    {intl.formatMessage({
                      id: "virtualization.snapshot.group.integrity.incomplete",
                      defaultMessage: "不完整",
                    })}
                  </span>
                </span>
              ) : (
                intl.formatMessage({
                  id: "virtualization.snapshot.group.integrity.complete",
                  defaultMessage: "完整",
                })
              ),
            },
          ]),
    ];
  }, [
    createDate,
    description,
    detail,
    getServerTime,
    haveMemorySnapshot,
    integrityStatus,
    intl,
    totalSize,
    size,
    uuid,
    vmNameItem,
    volumeSnapshotRefs.length,
  ]);

  if (!detail) {
    return null;
  }

  return (
    <DraggableCard
      title={intl.formatMessage({
        id: "basic.info",
        defaultMessage: "Basic Info",
      })}
    >
      <List list={list} bordered={false} />
    </DraggableCard>
  );
};

export default BasicInfo;
