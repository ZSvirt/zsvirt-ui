import { gql, useLazyQuery } from "@apollo/client";
import {
  Empty,
  TabPane2 as TabPane,
  Tabs2 as Tabs,
} from "@zstack/zsphere-components";
import { useSubscribeOrgTreeChange } from "@zstack/zsphere-hooks";
import { Op } from "@zstack/zsphere-types";
import type {
  VolumeSnapshot as IVolumeSnapshot,
  VolumeSnapshotGroup as IVolumeSnapshotGroup,
} from "@zstack/zsphere-types/graphql";
import React, { useEffect, useMemo } from "react";
import { useIntl } from "react-intl";
import Audit from "zsv_auditing/auditing-sub-list";

import type { DisplayLocationType, SnapshotGroupTreeViewNode } from "../types";
import { mergeSnapshotGroupTreeDetail } from "../utils";
import Overview from "./overview";

interface IProps {
  displayLocation: DisplayLocationType;
  snapshotType?: string;
  snapshotUuid?: string;
  snapshotGroupTreeNode?: SnapshotGroupTreeViewNode;
}

interface SnapshotDetailQueryData {
  volumeSnapshotGroup?: IVolumeSnapshotGroup;
  volumeSnapshot?: IVolumeSnapshot;
}

interface SnapshotDetailQueryVariables {
  uuid: string;
  vmInstanceUuid?: string;
}
const QUERY_VOLUME_SNAPSHOT_GROUP_LIST = gql`
  query queryVolumeSnapshotGroupByUuid(
    $uuid: String!
    $vmInstanceUuid: String
  ) {
    volumeSnapshotGroup(uuid: $uuid, vmInstanceUuid: $vmInstanceUuid) {
      uuid
      incomplete
      name
      description
      snapshotCount
      totalSize
      vmInstanceUuid
      vmInstance {
        uuid
        name
        state
        type
        encrypted
        hasEncryptionResource
        keyLastOpDate
        rootVolumeUuid
        attachedShareableVolumeUuidList
        haveScsiLun
        zoneUuid
        architecture
        tpmList {
          uuid
          vmInstanceUuid
        }
        allVolumes {
          uuid
          lastAttachDate
          isShareable
          encrypted
        }
        primaryStorage {
          type
        }
        host {
          uuid
          name
          state
          status
          clusterUuid
        }
      }
      volumeSnapshotRefs {
        volumeName
        volumeUuid
        volumeType
        volumeLastAttachDate
        volumeSnapshotUuid
      }
      snapshotType
      createDate
      lastOpDate
    }
  }
`;

const QUERY_VOLUME_SNAPSHOT_LIST = gql`
  query queryVolumeSnapshotByUuid($uuid: String!) {
    volumeSnapshot(uuid: $uuid) {
      uuid
      encrypted
      name
      description
      snapshotCount
      totalSize
      vmInstanceUuid
      vmInstance {
        uuid
        name
        state
        type
        encrypted
        hasEncryptionResource
        keyLastOpDate
        rootVolumeUuid
        attachedShareableVolumeUuidList
        haveScsiLun
        zoneUuid
        architecture
        tpmList {
          uuid
          vmInstanceUuid
        }
        allVolumes {
          uuid
          lastAttachDate
          isShareable
          encrypted
        }
        primaryStorage {
          type
        }
        host {
          uuid
          name
          state
          status
          clusterUuid
        }
      }
      volumeSnapshotRefs {
        volumeName
        volumeUuid
        volumeType
        volumeLastAttachDate
        volumeSnapshotUuid
      }
      snapshotType
      createDate
      lastOpDate
    }
  }
`;
const SnapShotDetail: React.FC<IProps> = ({
  displayLocation,
  snapshotType,
  snapshotUuid = "",
  snapshotGroupTreeNode,
}) => {
  const intl = useIntl();
  const _gql = useMemo(
    () =>
      snapshotType === "Group"
        ? QUERY_VOLUME_SNAPSHOT_GROUP_LIST
        : QUERY_VOLUME_SNAPSHOT_LIST,
    [snapshotType],
  );

  const [_queryVolumeSnapshot, { data, error, loading }] = useLazyQuery<
    SnapshotDetailQueryData,
    SnapshotDetailQueryVariables
  >(_gql);
  const vmInstanceUuid =
    snapshotType === "Group"
      ? snapshotGroupTreeNode?.vmInstanceUuid
      : undefined;

  useEffect(() => {
    if (snapshotUuid) {
      _queryVolumeSnapshot({
        variables: {
          uuid: snapshotUuid,
          vmInstanceUuid,
        },
      });
    }
  }, [_queryVolumeSnapshot, snapshotUuid, vmInstanceUuid]);

  useSubscribeOrgTreeChange({
    resourceTypeList: ["VolumeSnapshot", "VolumeSnapshotGroup"],
    onFinish: () => {
      if (snapshotUuid) {
        _queryVolumeSnapshot({
          variables: {
            uuid: snapshotUuid,
            vmInstanceUuid,
          },
          fetchPolicy: "network-only",
        });
      }
    },
  });

  const detail = useMemo(() => {
    if (snapshotType === "Group") {
      const snapshotGroup = data?.volumeSnapshotGroup;
      return snapshotGroup
        ? mergeSnapshotGroupTreeDetail(snapshotGroup, snapshotGroupTreeNode)
        : undefined;
    }

    return data?.volumeSnapshot;
  }, [data, snapshotGroupTreeNode, snapshotType]);

  const defaultQuery = useMemo(
    () => ({
      conditions: [
        {
          key: "resourceUuid",
          op: Op.eq,
          value: snapshotUuid,
        },
      ],
    }),
    [snapshotUuid],
  );

  return snapshotUuid ? (
    <div className="main-list-header-tabs-container main-list-header-tabs-detail">
      <Tabs type="line" contentId="snapshot-tab">
        <TabPane
          style={{ position: "relative" }}
          tab={intl.formatMessage({
            id: "virtualization.overview",
            defaultMessage: "Overview",
          })}
          key="overview"
        >
          <Overview
            loading={loading}
            error={error}
            detail={detail}
            displayLocation={displayLocation}
          />
        </TabPane>
        <TabPane
          tab={intl.formatMessage({ id: "audit", defaultMessage: "Event" })}
          key="auditing"
          auth={{
            type: "view",
            authKey: "list",
            resource: "auditing",
          }}
        >
          <Audit view="sub" defaultQuery={defaultQuery} />
        </TabPane>
      </Tabs>
    </div>
  ) : (
    <div
      className="flex items-center justify-center"
      style={{ height: "100%" }}
    >
      <Empty
        type="Table"
        description={intl.formatMessage({
          id: "no.data",
          defaultMessage: "No Data",
        })}
      />
    </div>
  );
};

export default SnapShotDetail;
