import { FieldStack } from "@zstack/form";
import type { Cluster as ICluster } from "@zstack/zsphere-types/graphql";
import React from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";

import { Title, BasicInfo } from "../../components";
import type { ClusterConfigFormValues } from "../schema";

import style from "./style.module.less";

export interface IProps {
  form: UseFormReturn<ClusterConfigFormValues>;
  selectedList?: ICluster[];
}

const BasicConfig: React.FC<IProps> = ({ form }) => {
  const intl = useIntl();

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
      </FieldStack>
    </div>
  );
};

export default BasicConfig;
