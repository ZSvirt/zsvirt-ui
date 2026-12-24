import { Action, Empty, Spin } from "@zstack/zsphere-components";
import type {
  VolumeSnapshot as IVolumeSnapshot,
  VolumeSnapshotGroup as IVolumeSnapshotGroup,
} from "@zstack/zsphere-types/graphql";
import React, { useMemo } from "react";
import { useIntl } from "react-intl";

import { useActionConfig } from "../../config";
import type { DisplayLocationType } from "../../types";
import BasicInfo from "./basic-info";
import List from "./list";

interface IProps {
  displayLocation: DisplayLocationType;
  detail?: IVolumeSnapshotGroup | IVolumeSnapshot;
  loading: boolean;
  error?: Error;
  refetch?: () => void;
}

const Overview: React.FC<IProps> = ({
  displayLocation,
  detail,
  loading,
  error,
  refetch,
}) => {
  const intl = useIntl();
  const { list, viewMap } = useActionConfig();

  const renderContent = useMemo(() => {
    if (loading) {
      return <Spin size="large" />;
    }
    if (error) {
      return <Empty type="Table" description={error.message} />;
    }
    if (!detail) {
      return (
        <Empty
          type="Table"
          description={intl.formatMessage({
            id: "no.data",
            defaultMessage: "No data",
          })}
        />
      );
    }
    return (
      <>
        <div style={{ marginBottom: "8px", display: "flex" }}>
          <Action
            view="main.virtualization"
            menuList={list}
            viewMap={viewMap}
            position="header"
            refetch={refetch}
            selectedList={[detail]}
            source={detail}
          />
        </div>
        <BasicInfo detail={detail} displayLocation={displayLocation} />
        <List uuid={detail?.uuid} snapshotType={detail?.snapshotType} />
      </>
    );
  }, [detail, displayLocation, error, intl, list, loading, refetch, viewMap]);

  return renderContent;
};

export default Overview;
