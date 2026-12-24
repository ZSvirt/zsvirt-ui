import { useQuery } from "@apollo/client";
import { FormItem, FormLabel } from "@zstack/design";
import { FieldStack, SelectField } from "@zstack/form";
import { zoneList } from "@zstack/virtualization-resource/src/gql/zone.gql";
import { SUPPORTED_CLUSTER_ARCHITECTURE_OPTIONS } from "@zstack/zsphere-constant";
import type {
  Zone as IZone,
  ZoneResponse,
} from "@zstack/zsphere-types/graphql";
import React, { useEffect, useMemo } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";

import type { ClusterConfigFormValues } from "../../action/schema";
import { BasicInfo, Title } from "../../components";

import style from "./style.module.less";

export interface IProps {
  form: UseFormReturn<ClusterConfigFormValues>;
  zone?: IZone;
}

const ZoneSelectField: React.FC<{
  form: UseFormReturn<ClusterConfigFormValues>;
}> = ({ form }) => {
  const intl = useIntl();
  const { data } = useQuery<{ zoneList: ZoneResponse }>(zoneList);

  const options = useMemo(
    () =>
      (data?.zoneList?.list ?? []).map((zone) => ({
        label: zone.name ?? "",
        value: zone.uuid ?? "",
      })),
    [data?.zoneList?.list],
  );

  return (
    <SelectField
      form={form}
      name="zoneUuid"
      label={intl.formatMessage({
        id: "position.cluster",
        defaultMessage: "Data Center",
      })}
      required
      options={options}
      className={style["width-400"]}
    />
  );
};

const BasicConfig: React.FC<IProps> = ({ form, zone }) => {
  const intl = useIntl();

  const currentZone = useMemo(() => zone, [zone]);


  useEffect(() => {
    if (currentZone?.uuid) {
      form.setValue("zoneUuid", currentZone.uuid, {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      });
    }
  }, [currentZone?.uuid, form]);


  return (
    <div className={style.card}>
      <Title
        title={intl.formatMessage({
          id: "basic.info",
          defaultMessage: "Basic Info",
        })}
      />
      <FieldStack>
        <BasicInfo form={form} />

        {currentZone?.uuid ? (
          <FormItem className="flex min-h-8 flex-row gap-2">
            <FormLabel className="mt-[5px] flex">
              {intl.formatMessage({
                id: "position.cluster",
                defaultMessage: "Data Center",
              })}
            </FormLabel>
            <div className="flex h-8 items-center">{currentZone.name}</div>
          </FormItem>
        ) : (
          <ZoneSelectField form={form} />
        )}

        <SelectField
          form={form}
          name="architecture"
          label={intl.formatMessage({
            id: "cpuArchitecture",
            defaultMessage: "CPU Architecture",
          })}
          options={SUPPORTED_CLUSTER_ARCHITECTURE_OPTIONS}
          className={style["width-400"]}
        />
      </FieldStack>
    </div>
  );
};

export default BasicConfig;
