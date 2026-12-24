import { FormItem, FormLabel } from "@zstack/design";
import { SelectField } from "@zstack/form";
import { useMetricNameConfig } from "@zstack/zsphere-components";
import type { EmergencyLevel } from "@zstack/zsphere-types/graphql";
import React, { useMemo } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";

import Level from "../../components/level";
import type { ModifyEventAlarmFormValues } from "./schema";

const emergencyLevelList = ["Emergent", "Important", "Normal"];

export const initialValuesByBasicConfig = {
  namespace: "",
  eventName: "",
  actions: [] as Array<{ key: string; op: string; value: string }>,
  labels: {},
  emergencyLevel: "Important" as const,
};

interface IProps {
  form: UseFormReturn<ModifyEventAlarmFormValues>;
  init: typeof initialValuesByBasicConfig;
}

const BasicConfig: React.FC<IProps> = ({ form, init }) => {
  const intl = useIntl();
  const { translateNamespaceToName } = useMetricNameConfig();
  const emergencyLevelOptions = useMemo(
    () =>
      emergencyLevelList.map((item) => ({
        value: item,
        label: <Level level={item as EmergencyLevel} />,
      })),
    [],
  );

  return (
    <>
      <FormItem className="flex flex-row gap-2">
        <FormLabel required className="mt-[5px] flex">
          {intl.formatMessage({
            id: "resourceType",
            defaultMessage: "Resource Type",
          })}
        </FormLabel>
        <div className="min-h-8 leading-8">
          {translateNamespaceToName(init?.namespace)}
        </div>
      </FormItem>

      <SelectField
        form={form}
        name="emergencyLevel"
        label={intl.formatMessage({
          id: "alarmLevel",
          defaultMessage: "Severity",
        })}
        options={emergencyLevelOptions}
        required
        size="s"
      />
    </>
  );
};

export default BasicConfig;
