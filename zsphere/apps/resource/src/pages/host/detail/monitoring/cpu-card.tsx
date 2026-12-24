import type {
  IDraggableCardProps,
  IBusinessMonitorProps,
} from "@zstack/zsphere-components";
import { BusinessMonitor } from "@zstack/zsphere-components";
import type { FC } from "react";
import { useState, useMemo } from "react";
import { useIntl } from "react-intl";

import CPUChart, { CPUReadyChart } from "./cpu-chart";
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

interface ICPUReadyCardProps extends IProps {
  contractResource: MonitoringResource;
}

export const CPUReadyCard: FC<ICPUReadyCardProps> = ({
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
  const isReadinessOnly =
    monitorKeys.length === 1 && monitorKeys[0] === "CPUReadinessPercent";

  return (
    <MonitorCard
      title={intl.formatMessage(
        isReadinessOnly
          ? {
              id: "CPUReadinessPercent",
              defaultMessage: "CPU 就绪率",
            }
          : {
              id: "cpu.ready",
              defaultMessage: "CPU 就绪",
            },
      )}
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
      <CPUReadyChart
        monitorKey=""
        contractResource={contractResource}
        labels={labels}
        {...monitorProps}
      />
    </MonitorCard>
  );
};

const CPUCard: FC<IProps> = ({ monitorKeys, monitorProps, cardProps }) => {
  const { namespace, uuid, resourceKey } = monitorProps;
  const [labels, setLabels] = useState(["Average"]);

  const intl = useIntl();
  const labelName = "CPUNum";

  const staticOptions = useMemo(() => {
    return [
      {
        label: intl.formatMessage({
          id: "average",
          defaultMessage: "Average",
        }),
        value: "Average",
      },
    ];
  }, [intl]);

  return (
    <MonitorCard
      title={intl.formatMessage({
        id: "cpu",
        defaultMessage: "CPU",
      })}
      extra={
        <MonitorSelect
          namespace={namespace}
          metricName="CPUUsedUtilization"
          labelName={labelName}
          filterLabels={`${resourceKey}=${uuid}`}
          labels={labels}
          setLabels={setLabels}
          staticOptions={staticOptions}
        />
      }
      monitorKeys={monitorKeys}
      {...cardProps}
    >
      <CPUChart
        monitorKey=""
        labelName={labelName}
        labels={labels}
        isEmpty={labels.length === 0}
        {...monitorProps}
      />
    </MonitorCard>
  );
};

export default CPUCard;
