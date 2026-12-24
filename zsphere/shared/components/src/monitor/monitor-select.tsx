import { concat, map, sortBy } from "lodash-es";
import React, { useMemo, useEffect, useRef } from "react";
import { useIntl } from "react-intl";

import { Select } from "../a-cloud-old-components";
import { useMonitorLabels } from "./hooks";
import { monitorStore } from "./store";
import { IBusinessMonitorSelectProps, IMonitorSelectProps } from "./type";

import style from "./style.module.less";

export const MonitorSelect: React.FC<IMonitorSelectProps> = ({
  trigger,
  value,
  options = [],
  onChange,
  ...props
}) => {
  const intl = useIntl();

  const text = intl.formatMessage(
    {
      id: "monitorObject.total",
      defaultMessage: "Monitoring Objects ({total})",
    },
    { total: value?.length || 0 },
  );

  return (
    <div className={style["chart-monitor-select"]}>
      <Select
        mode="multiple"
        checkable
        showToggleAll
        dropdownWidth="s"
        value={value}
        options={options}
        onChange={(list) => {
          if (onChange) {
            const orderList = map(options, "value");
            const newList = sortBy(list, (v: any) => orderList.indexOf(v));
            onChange(newList);
          }
        }}
        dropdownAlign={{ points: ["tr", "br"] }}
        showArrow
        {...props}
      >
        {trigger || text}
      </Select>
    </div>
  );
};

const BusinessMonitorSelect: React.FC<IBusinessMonitorSelectProps> = ({
  namespace,
  metricName,
  labelName,
  filterLabels,
  labels,
  setLabels,
  staticOptions,
  selectFirstOption = true,
  ...props
}) => {
  const { getMonitorLabels, monitorLabels } = useMonitorLabels();
  const { startTime, endTime } = monitorStore();
  const selectionChanged = useRef(false);

  useEffect(() => {
    selectionChanged.current = false;
  }, [filterLabels, labelName, metricName, namespace]);

  useEffect(() => {
    if (!startTime || !endTime) {
      return;
    }
    getMonitorLabels({
      variables: {
        namespace,
        metricName,
        labelName,
        filterLabels,
        startTime,
        endTime,
      },
    });
  }, [
    filterLabels,
    getMonitorLabels,
    labelName,
    metricName,
    namespace,
    startTime,
    endTime,
  ]);

  const options = useMemo(() => {
    if (staticOptions) {
      return concat(staticOptions, monitorLabels);
    }
    return monitorLabels;
  }, [staticOptions, monitorLabels]);

  useEffect(() => {
    if (selectFirstOption && !selectionChanged.current && options.length > 0) {
      setLabels([options[0].value]);
    }
  }, [selectFirstOption, options, setLabels]);

  return (
    <MonitorSelect
      value={labels}
      onChange={(value) => {
        selectionChanged.current = true;
        setLabels(value);
      }}
      options={options}
      {...props}
    />
  );
};

export default React.memo(BusinessMonitorSelect);
