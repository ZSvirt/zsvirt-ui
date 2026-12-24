import type {
  IBusinessMonitorProps,
  IBusinessMonitorValueType,
} from "@zstack/zsphere-components";
import { BusinessMonitor } from "@zstack/zsphere-components";
import type { FC } from "react";
import { useState } from "react";
import { useIntl } from "react-intl";

import {
  buildMonitoringMetricQuery,
  type MonitoringResource,
} from "./metric-config";

const { MonitorChart, MonitorTitle } = BusinessMonitor;

interface IProps extends IBusinessMonitorProps {
  monitorKey: string;
}

interface INetworkDroppedPacketsChartProps extends IProps {
  contractResource: MonitoringResource;
}

export const NetworkDroppedPacketsChart: FC<
  INetworkDroppedPacketsChartProps
> = ({ contractResource, monitorKey, labels, isEmpty, ...props }) => {
  const intl = useIntl();
  const query = buildMonitoringMetricQuery(
    contractResource,
    monitorKey,
    labels,
  );
  const metricNameMap = new Map([
    [
      "NetworkReceiveDroppedPackets",
      intl.formatMessage({
        id: "NetworkReceiveDroppedPackets",
        defaultMessage: "网卡接收丢包数",
      }),
    ],
    [
      "NetworkTransmitDroppedPackets",
      intl.formatMessage({
        id: "NetworkTransmitDroppedPackets",
        defaultMessage: "网卡发送丢包数",
      }),
    ],
  ]);

  return (
    <MonitorChart
      title={
        <MonitorTitle
          title={intl.formatMessage({
            id: "network.dropped.packets",
            defaultMessage: "网卡丢包数",
          })}
        />
      }
      labelName={query.labelName}
      labels={query.labels}
      metricNameMap={metricNameMap}
      metricNames={query.metricNames}
      metricNamesWithoutLabel={query.metricNamesWithoutLabel}
      isEmpty={isEmpty || query.isEmpty}
      tooltipExtra={() =>
        contractResource === "vm"
          ? intl.formatMessage({
              id: "tooltip.basic.monitor",
              defaultMessage: "（基础监控）",
            })
          : ""
      }
      {...props}
    />
  );
};

const NetworkChart: FC<IProps> = ({ monitorKey, isEmpty, ...props }) => {
  const intl = useIntl();
  let title: string = "";
  let initMetricNames: string[] = [];
  let metricNameList: [string, string][] = [];
  let valueType: IBusinessMonitorValueType = "bytesSpeed";

  switch (monitorKey) {
    case "NetworkOutBytes":
      title = intl.formatMessage({
        id: "network.bytes.speed",
        defaultMessage: "NIC Data Transfer Rate",
      });
      initMetricNames = ["NetworkOutBytes", "NetworkInBytes"];
      metricNameList = [
        [
          "NetworkOutBytes",
          intl.formatMessage({ id: "dataOut", defaultMessage: "Out" }),
        ],
        [
          "NetworkInBytes",
          intl.formatMessage({ id: "dataIn", defaultMessage: "In" }),
        ],
      ];
      valueType = "bytesSpeed";
      break;
    case "NetworkOutPackets":
      title = intl.formatMessage({
        id: "network.packets.speed",
        defaultMessage: "NIC Packet Rate",
      });
      initMetricNames = ["NetworkOutPackets", "NetworkInPackets"];
      metricNameList = [
        [
          "NetworkOutPackets",
          intl.formatMessage({ id: "dataOut", defaultMessage: "Out" }),
        ],
        [
          "NetworkInPackets",
          intl.formatMessage({ id: "dataIn", defaultMessage: "In" }),
        ],
      ];
      valueType = "pps";
      break;
    case "NetworkOutErrors":
      title = intl.formatMessage({
        id: "network.error.speed",
        defaultMessage: "NIC Packet Discard Rate",
      });
      initMetricNames = ["NetworkOutErrors", "NetworkInErrors"];
      metricNameList = [
        [
          "NetworkOutErrors",
          intl.formatMessage({ id: "out", defaultMessage: "Exit" }),
        ],
        [
          "NetworkInErrors",
          intl.formatMessage({ id: "in", defaultMessage: "Entry" }),
        ],
      ];
      valueType = "pps";
      break;
  }

  const [metricNames, setMetricNames] = useState(initMetricNames);
  const metricNameMap = new Map(metricNameList);

  return (
    <MonitorChart
      title={
        <MonitorTitle
          title={title}
          value={metricNames}
          onChange={setMetricNames}
          metricNameMap={metricNameMap}
          multiple
        />
      }
      valueType={valueType}
      metricNameMap={metricNameMap}
      metricNames={metricNames}
      isEmpty={isEmpty || metricNames.length === 0}
      {...props}
      tooltipExtra={() => {
        if (props.resourceType === "VmInstance") {
          return intl.formatMessage({
            id: "tooltip.basic.monitor",
            defaultMessage: "Basic Monitoring",
          });
        }
        return "";
      }}
    />
  );
};

export default NetworkChart;
