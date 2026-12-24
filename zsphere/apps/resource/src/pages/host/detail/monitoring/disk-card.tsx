import type {
  IDraggableCardProps,
  IBusinessMonitorProps,
} from "@zstack/zsphere-components";
import { BusinessMonitor } from "@zstack/zsphere-components";
import type { FC } from "react";
import { useState } from "react";
import { useIntl } from "react-intl";

import DiskChart, { DiskLatencyChart } from "./disk-chart";
import {
  AGGREGATE_LABEL,
  getMonitoringMetricSeries,
  type MonitoringResource,
} from "./metric-config";

const { MonitorSelect, MonitorCard } = BusinessMonitor;

interface IProps {
  monitorKeys: string[];
  monitorProps: IBusinessMonitorProps;
  cardProps: IDraggableCardProps;
}

interface IDiskLatencyCardProps extends IProps {
  contractResource: MonitoringResource;
}

export const DiskLatencyCard: FC<IDiskLatencyCardProps> = ({
  contractResource,
  monitorKeys,
  monitorProps,
  cardProps,
}) => {
  const { namespace, uuid, resourceKey } = monitorProps;
  const series = getMonitoringMetricSeries(contractResource, monitorKeys[0]);
  const [labels, setLabels] = useState<string[]>(() =>
    series.aggregateMetricNames.length > 0 ? [AGGREGATE_LABEL] : [],
  );
  const intl = useIntl();

  return (
    <MonitorCard
      title={intl.formatMessage({
        id: "disk.latency",
        defaultMessage: "IO 延迟",
      })}
      extra={
        series.labelName && series.selectorMetricName ? (
          <MonitorSelect
            namespace={namespace}
            metricName={series.selectorMetricName}
            labelName={series.labelName}
            filterLabels={`${resourceKey}=${uuid}`}
            labels={labels}
            setLabels={setLabels}
            staticOptions={
              series.aggregateMetricNames.length > 0
                ? [
                    {
                      label: intl.formatMessage({
                        id: "monitor.aggregate",
                        defaultMessage: "汇总值",
                      }),
                      value: AGGREGATE_LABEL,
                    },
                  ]
                : undefined
            }
            selectFirstOption={series.aggregateMetricNames.length === 0}
          />
        ) : undefined
      }
      monitorKeys={monitorKeys}
      {...cardProps}
    >
      <DiskLatencyChart
        monitorKey=""
        contractResource={contractResource}
        labels={labels}
        {...monitorProps}
      />
    </MonitorCard>
  );
};

const DiskCard: FC<IProps> = ({ monitorKeys, monitorProps, cardProps }) => {
  const { namespace, uuid, resourceKey } = monitorProps;
  const [labels, setLabels] = useState<string[]>([]);

  const intl = useIntl();
  const labelName = "DiskDeviceLetter";

  return (
    <MonitorCard
      title={intl.formatMessage({
        id: "disk",
        defaultMessage: "Disk",
      })}
      extra={
        <MonitorSelect
          namespace={namespace}
          metricName="DiskReadBytes"
          labelName={labelName}
          filterLabels={`${resourceKey}=${uuid}`}
          labels={labels}
          setLabels={setLabels}
        />
      }
      monitorKeys={monitorKeys}
      {...cardProps}
    >
      <DiskChart
        monitorKey=""
        labelName={labelName}
        labels={labels}
        isEmpty={labels.length === 0}
        {...monitorProps}
      />
    </MonitorCard>
  );
};

export default DiskCard;
