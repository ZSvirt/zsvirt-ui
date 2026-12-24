import type {
  IDraggableCardProps,
  IBusinessMonitorProps,
} from "@zstack/zsphere-components";
import { BusinessMonitor } from "@zstack/zsphere-components";
import type { FC } from "react";
import { useState } from "react";
import { useIntl } from "react-intl";

import {
  getMonitoringMetricSeries,
  type MonitoringResource,
} from "./metric-config";
import NetworkChart, { NetworkDroppedPacketsChart } from "./network-chart";

const { MonitorSelect, MonitorCard } = BusinessMonitor;

interface IProps {
  monitorKeys: string[];
  monitorProps: IBusinessMonitorProps;
  cardProps: IDraggableCardProps;
}

interface INetworkDroppedPacketsCardProps extends IProps {
  contractResource: MonitoringResource;
}

export const NetworkDroppedPacketsCard: FC<INetworkDroppedPacketsCardProps> = ({
  contractResource,
  monitorKeys,
  monitorProps,
  cardProps,
}) => {
  const { namespace, uuid, resourceKey } = monitorProps;
  const series = getMonitoringMetricSeries(contractResource, monitorKeys[0]);
  const [labels, setLabels] = useState<string[]>([]);
  const intl = useIntl();

  if (!series.labelName || !series.selectorMetricName) {
    throw new Error(
      `Network dropped packet metric requires a label: ${contractResource}/${monitorKeys[0]}`,
    );
  }

  return (
    <MonitorCard
      title={intl.formatMessage({
        id: "network.dropped.packets",
        defaultMessage: "网卡丢包数",
      })}
      extra={
        <MonitorSelect
          namespace={namespace}
          metricName={series.selectorMetricName}
          labelName={series.labelName}
          filterLabels={`${resourceKey}=${uuid}`}
          labels={labels}
          setLabels={setLabels}
        />
      }
      monitorKeys={monitorKeys}
      {...cardProps}
    >
      <NetworkDroppedPacketsChart
        monitorKey=""
        contractResource={contractResource}
        labels={labels}
        {...monitorProps}
      />
    </MonitorCard>
  );
};

const NetworkCard: FC<IProps> = ({ monitorKeys, monitorProps, cardProps }) => {
  const { namespace, uuid, resourceKey } = monitorProps;
  const [labels, setLabels] = useState<string[]>([]);

  const intl = useIntl();
  const labelName = "NetworkDeviceLetter";

  return (
    <MonitorCard
      title={intl.formatMessage({
        id: "nic",
        defaultMessage: "NIC",
      })}
      extra={
        <MonitorSelect
          namespace={namespace}
          metricName="NetworkOutBytes"
          labelName={labelName}
          filterLabels={`${resourceKey}=${uuid}`}
          labels={labels}
          setLabels={setLabels}
        />
      }
      monitorKeys={monitorKeys}
      {...cardProps}
    >
      <NetworkChart
        monitorKey=""
        labelName={labelName}
        labels={labels}
        isEmpty={labels.length === 0}
        {...monitorProps}
      />
    </MonitorCard>
  );
};

export default NetworkCard;
