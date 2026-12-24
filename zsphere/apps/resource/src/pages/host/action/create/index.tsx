import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type {
  AddKVMHostPayload,
  Cluster as ICluster,
  Host as IHost,
  Zone as IZone,
} from "@zstack/zsphere-types/graphql";
import { intToIp, ipToInt } from "@zstack/zsphere-utils";
import { usePersistFn } from "ahooks";
import { map } from "lodash-es";
import type { FC } from "react";
import { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import BasicConfig from "./basic-config";
import FormContext from "./context";
import HostConfig from "./host-config";
import OtherConfig from "./other-config";
import { createHostCreateSchema, type HostCreateFormValues } from "./schema";

const addKvmHost = gql`
  mutation addKvmHost($input: AddKVMHostInput!) {
    addKvmHost(input: $input) {
      actionId
    }
  }
`;

type ISource =
  | (ICluster & { __typename: string })
  | (IZone & { __typename: string });

const Action: FC<IActionWrapperProps<IHost, ISource>> = ({
  visible,
  setVisible,
  source,
}) => {
  const intl = useIntl();
  const [eptVisible, setEptVisible] = useState(false);
  const doAction = useAction();

  const title = intl.formatMessage({
    id: "add.host",
    defaultMessage: "Add Host",
  });

  const zone = source?.__typename === "Zone" ? (source as IZone) : undefined;
  const cluster =
    source?.__typename === "Cluster" ? (source as ICluster) : undefined;

  const defaultValues = useMemo<HostCreateFormValues>(
    () => ({
      addMode: "single",
      name: "",
      description: undefined,
      clusterUuid: cluster?.uuid ?? "",
      tags: [],
      managementIp: "",
      startIp: "",
      endIp: "",
      username: "root",
      sshPort: "22",
      password: "",
      iommu: false,
      ept: true,
    }),
    [cluster?.uuid],
  );

  const schema = useMemo(() => createHostCreateSchema(intl), [intl]);

  const form = useForm<HostCreateFormValues>({
    defaultValues,
    resolver: zodResolver(schema),
    mode: "onChange",
  });

  const dialogForm = useDialogHookFormAdapter(form, defaultValues);
  const formContextValue = useMemo(
    () => ({ eptVisible, setEptVisible }),
    [eptVisible],
  );

  useEffect(() => {
    if (visible) {
      setEptVisible(cluster?.architecture === "x86_64");
      form.reset(defaultValues);
    }
  }, [cluster?.architecture, defaultValues, form, visible]);

  const onOk = usePersistFn((currentValues: HostCreateFormValues) => {
    const {
      name,
      description,
      clusterUuid,
      tags = [],
      addMode,
      startIp,
      endIp,
      managementIp,
      sshPort,
      username,
      password,
      iommu,
      ept,
    } = currentValues;
    const tagUuids = map(tags, "uuid");
    const systemTags = [];
    if (iommu) {
      systemTags.push("iommuState::Enabled");
    }
    // The old form only submitted mounted fields, even when hidden values were retained.
    if (!eptVisible || !ept) {
      systemTags.push("pageTableExtensionDisabled");
    }

    const commonParams: AddKVMHostPayload = {
      name,
      description,
      clusterUuid,
      tagUuids,
      sshPort: Number(sshPort),
      username,
      password,
      systemTags,
    };
    const payload: AddKVMHostPayload[] = [];
    if (addMode === "single") {
      payload.push({
        ...commonParams,
        managementIp,
      });
    } else if (startIp && endIp) {
      const _start = ipToInt(startIp);
      const _end = ipToInt(endIp);
      let [start, end] = [_start, _end];
      if (start > end) {
        [start, end] = [_end, _start];
      }
      for (let i = start; i <= end; i += 1) {
        const ip = intToIp(i);
        payload.push({
          ...commonParams,
          name: `${name}-${ip}`,
          managementIp: ip,
        });
      }
    }

    doAction({
      mutation: addKvmHost,
      payload,
      name: title,
      total: payload.length,
      type: "HostVO",
    });
  });

  return (
    <DialogForm
      form={dialogForm}
      title={title}
      visible={visible}
      setVisible={setVisible}
      widthClassName="w-200"
      onOk={onOk}
      onCancel={() => setVisible(false)}
    >
      <FormContext.Provider value={formContextValue}>
        <Form {...form}>
          <BasicConfig form={form} isCreate cluster={cluster} zone={zone} />
          <HostConfig form={form} />
          <OtherConfig form={form} />
        </Form>
      </FormContext.Provider>
    </DialogForm>
  );
};

export default Action;
