import { useQuery } from "@apollo/client";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Text,
} from "@zstack/design";
import type { SelectOptions } from "@zstack/design";
import {
  FieldStack,
  InputField,
  SelectField,
  TextareaField,
} from "@zstack/form";
import { queryClusterList } from "@zstack/virtualization-resource/src/gql/cluster.gql";
import SelectTag from "@zstack/virtualization-resource/src/pages/tag/components/select-tag/index";
import { ZSVForm } from "@zstack/zsphere-components";
import { ClusterQueryType, Op } from "@zstack/zsphere-types";
import type {
  Zone as IZone,
  Cluster as ICluster,
  Tag as ITag,
} from "@zstack/zsphere-types/graphql";
import { get } from "lodash-es";
import type { FC } from "react";
import React, { useMemo, useContext, useEffect } from "react";
import type { Path, UseFormReturn } from "react-hook-form";
import { useWatch } from "react-hook-form";
import { useIntl } from "react-intl";

import FormContext from "./context";
import type { HostCreateFormValues, HostEditConfigFormValues } from "./schema";

import style from "./style.module.less";

const { Card } = ZSVForm;

type HostBaseFormValues = Pick<HostCreateFormValues, "name" | "description">;

interface CreateProps {
  isCreate: true;
  form: UseFormReturn<HostCreateFormValues>;
  cluster?: ICluster;
  zone?: IZone;
}

interface EditProps {
  isCreate?: false;
  form: UseFormReturn<HostEditConfigFormValues>;
  cluster?: never;
  zone?: never;
}

type IProps = CreateProps | EditProps;

const ClusterSelect: FC<{
  form: UseFormReturn<HostCreateFormValues>;
  zone: IZone;
}> = ({ form, zone }) => {
  const intl = useIntl();
  const { setEptVisible } = useContext(FormContext);

  const clusterDefaultQuery = {
    type: ClusterQueryType.Normal,
    conditions: [
      {
        key: "hypervisorType",
        op: Op.notIn,
        values: ["ESX", "baremetal", "baremetal2"],
      },
      {
        key: "zoneUuid",
        op: Op.eq,
        value: zone?.uuid,
      },
    ],
  };

  const { loading, data } = useQuery(queryClusterList, {
    variables: clusterDefaultQuery,
  });

  const clusterList = get(data, "clusterList.list", []) as ICluster[];

  const options = useMemo(() => {
    const _options = clusterList.map((item) => ({
      label: item.name,
      value: item.uuid,
    })) satisfies SelectOptions[];
    return _options;
  }, [clusterList]);

  const selectedClusterUuid = useWatch({
    control: form.control,
    name: "clusterUuid",
  });

  useEffect(() => {
    if (selectedClusterUuid) {
      const selectedCluster = clusterList.find(
        (item) => item.uuid === selectedClusterUuid,
      );
      if (selectedCluster) {
        const supportEpt = selectedCluster.architecture === "x86_64";
        setEptVisible?.(supportEpt);
      }
    }
  }, [clusterList, selectedClusterUuid, setEptVisible]);

  return (
    <SelectField
      form={form}
      name="clusterUuid"
      label={intl.formatMessage({ id: "cluster", defaultMessage: "Cluster" })}
      required
      allowClear
      size="l"
      disabled={loading}
      options={options}
    />
  );
};

const SelectTagField: FC<{
  form: UseFormReturn<HostCreateFormValues>;
}> = ({ form }) => {
  const intl = useIntl();

  return (
    <FormField
      control={form.control}
      name="tags"
      render={({ field }) => (
        <FormItem className="flex flex-row gap-2">
          <FormLabel className="mt-[5px] flex">
            {intl.formatMessage({ id: "tag", defaultMessage: "Tag" })}
          </FormLabel>
          <div className="flex flex-col">
            <FormControl>
              <div>
                <SelectTag
                  value={field.value as ITag[]}
                  onChange={field.onChange}
                  className={style["width-400"]}
                />
              </div>
            </FormControl>
            <FormMessage />
          </div>
        </FormItem>
      )}
    />
  );
};

const FixedClusterField: FC<{
  form: UseFormReturn<HostCreateFormValues>;
  cluster: ICluster;
}> = ({ form, cluster }) => {
  const intl = useIntl();

  return (
    <FormField
      control={form.control}
      name="clusterUuid"
      render={() => (
        <FormItem className="flex flex-row gap-2">
          <FormLabel required className="mt-[5px] flex">
            {intl.formatMessage({ id: "cluster", defaultMessage: "Cluster" })}
          </FormLabel>
          <div className="flex h-8 items-center">
            <Text>{cluster.name}</Text>
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};

const BasicFields = <T extends HostBaseFormValues>({
  form,
}: {
  form: UseFormReturn<T>;
}) => {
  const intl = useIntl();

  return (
    <>
      <InputField
        form={form}
        label={intl.formatMessage({ id: "name", defaultMessage: "Name" })}
        name={"name" as Path<T>}
        required
        size="l"
      />
      <TextareaField
        form={form}
        name={"description" as Path<T>}
        label={intl.formatMessage({
          id: "introduction",
          defaultMessage: "Description",
        })}
        limit={2000}
        rows={4}
        size="l"
      />
    </>
  );
};

const BasicConfig: FC<IProps> = (props) => {
  const intl = useIntl();

  if (!props.isCreate) {
    return (
      <Card
        title={intl.formatMessage({
          id: "basic.info",
          defaultMessage: "Basic Info",
        })}
      >
        <FieldStack>
          <BasicFields form={props.form} />
        </FieldStack>
      </Card>
    );
  }

  return (
    <Card
      title={intl.formatMessage({
        id: "basic.info",
        defaultMessage: "Basic Info",
      })}
    >
      <FieldStack>
        <BasicFields form={props.form} />
        {props.cluster && (
          <FixedClusterField form={props.form} cluster={props.cluster} />
        )}
        {props.zone && <ClusterSelect form={props.form} zone={props.zone} />}
        <SelectTagField form={props.form} />
      </FieldStack>
    </Card>
  );
};

export default BasicConfig;
