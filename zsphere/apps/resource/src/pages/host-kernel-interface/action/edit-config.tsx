import { gql, useMutation } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Text,
} from "@zstack/design";
import {
  CheckboxGroupField,
  FieldStack,
  InputField,
  TextareaField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { checkIpAvailability } from "@zstack/virtualization-resource/src/gql/l3-network.gql";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import { KernelTrafficTypes } from "@zstack/zsphere-types";
import type {
  HostKernelInterface,
  MutationcheckIpAvailabilityArgs as CheckIpAvailabilityArgs,
  CheckIpAvailabilityResult,
} from "@zstack/zsphere-types/graphql";
import { calculateCIDRRange, ipToInt } from "@zstack/zsphere-utils";
import React, { useMemo, useCallback, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import IpInput from "../../vm/create/hardware-and-config/hardware/netcard/components/ip-input";
import { useKernelTrafficTypesMap } from "../hooks";
import {
  createHostKernelInterfaceConfigSchema,
  type HostKernelInterfaceConfigValues,
} from "./schema";

import style from "./style.module.less";

interface CheckIpAvailabilityResp {
  checkIpAvailability?: CheckIpAvailabilityResult;
}

const updateHostKernelInterface = gql`
  mutation updateHostKernelInterface($input: UpdateHostKernelInterfaceInput!) {
    updateHostKernelInterface(input: $input) {
      actionId
    }
  }
`;

const EditConfig: React.FC<IActionWrapperProps<HostKernelInterface>> = ({
  visible,
  setVisible,
  selectedList,
  refetch,
}) => {
  const intl = useIntl();
  const doAction = useAction();
  const { kernelTrafficTypesMap, kernelTrafficTypesList } =
    useKernelTrafficTypesMap();
  const [remoteValidateIp] = useMutation<
    CheckIpAvailabilityResp,
    CheckIpAvailabilityArgs
  >(checkIpAvailability);

  const current = selectedList?.[0] ?? {};
  const title = intl.formatMessage({
    id: "zskernel.edit.config",
    defaultMessage: "Modify Configuration",
  });

  const ipRanges = useMemo(
    () =>
      current.l3Network?.ipRanges?.filter(
        (ip) => ip.ipVersion === 4 && ip.ipRangeType === "Normal",
      ) ?? [],
    [current.l3Network?.ipRanges],
  );
  const invalidAddresses = useMemo(() => {
    const { networkCidr, gateway } = ipRanges[0] ?? {};
    const addresses: string[] = [];

    if (gateway) {
      addresses.push(gateway);
    }
    if (networkCidr) {
      const { networkAddress, broadcastAddress } =
        calculateCIDRRange(networkCidr);
      addresses.push(networkAddress, broadcastAddress);
    }

    return addresses;
  }, [ipRanges]);

  const initialValues = useMemo(
    () =>
      ({
        name: current?.name ?? "",
        description: current?.description ?? "",
        trafficTypes: current?.trafficTypes ?? [],
        requiredIp: current?.usedIps?.[0]?.ip ?? "",
        netmask: current.usedIps?.[0]?.netmask ?? "",
      }) satisfies HostKernelInterfaceConfigValues,
    [current],
  );

  const validateIpAvailability = useCallback(
    async (value: string) => {
      if (value === current.usedIps?.[0]?.ip || !current.l3Network?.uuid) {
        return true;
      }

      const { data } = await remoteValidateIp({
        variables: {
          input: {
            l3NetworkUuid: current.l3Network.uuid,
            ip: value,
          },
        },
      });

      return data?.checkIpAvailability?.available ?? true;
    },
    [current, remoteValidateIp],
  );

  const formSchema = useMemo(
    () =>
      createHostKernelInterfaceConfigSchema(intl, {
        isDefault: current.isDefault,
        invalidAddresses,
        ipRanges,
        currentIp: current.usedIps?.[0]?.ip,
        validateIpAvailability,
      }),
    [
      current.isDefault,
      current.usedIps,
      intl,
      invalidAddresses,
      ipRanges,
      validateIpAvailability,
    ],
  );
  const form = useForm<HostKernelInterfaceConfigValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, initialValues);

  useEffect(() => {
    if (visible) {
      form.reset(initialValues);
    }
  }, [form, visible, initialValues]);

  const submitHandle = useCallback(
    (data: HostKernelInterfaceConfigValues) => {
      const payload: any = {
        uuid: current.uuid,
        name: data.name,
        description: data.description,
      };

      if (current.isDefault && data.trafficTypes) {
        const currentTrafficTypes = initialValues.trafficTypes || [];
        const newTrafficTypes = data.trafficTypes || [];
        const isTrafficTypesChanged =
          JSON.stringify([...currentTrafficTypes].sort()) !==
          JSON.stringify([...newTrafficTypes].sort());
        if (isTrafficTypesChanged) {
          payload.trafficTypes = data.trafficTypes;
        }
      }

      if (!current.isDefault) {
        const requiredIpChanged = data.requiredIp !== initialValues.requiredIp;
        const netmaskChanged = data.netmask !== initialValues.netmask;

        if (requiredIpChanged || netmaskChanged) {
          payload.requiredIp = data.requiredIp;
          payload.netmask = data.netmask;
        }
      }

      doAction({
        mutation: updateHostKernelInterface,
        payload,
        name: title,
        total: 1,
        type: "HostKernelInterface",
        onFinish() {
          refetch?.();
        },
      });
    },
    [doAction, current, title, refetch, initialValues],
  );

  const renderDisplayRow = (
    label: React.ReactNode,
    value: React.ReactNode,
    labelTooltip?: React.ReactNode,
  ) => (
    <FormItem className="flex flex-row gap-2">
      <FormLabel info={labelTooltip} className="mt-[5px] flex">
        {label}
      </FormLabel>
      <div className="flex min-h-8 items-center">{value}</div>
    </FormItem>
  );

  return (
    <DialogForm
      visible={visible}
      setVisible={setVisible}
      form={dialogForm}
      title={title}
      onOk={submitHandle}
      resourceName={selectedList?.[0]?.name}
    >
      <Form {...form}>
        <FieldStack>
          <InputField
            form={form}
            name="name"
            label={intl.formatMessage({
              id: "name",
              defaultMessage: "名称",
            })}
            required
            size="m"
          />
          <TextareaField
            form={form}
            name="description"
            label={intl.formatMessage({
              id: "introduction",
              defaultMessage: "简介",
            })}
            limit={256}
            size="m"
          />
          {current.isDefault ? (
            <CheckboxGroupField
              form={form}
              name="trafficTypes"
              label={intl.formatMessage({
                id: "hostKernelInterface.field.network.trafficTypes",
                defaultMessage: "Network Service",
              })}
              items={kernelTrafficTypesList.map((item) => ({
                label: <Text>{item.label}</Text>,
                value: item.key,
                disabled: item?.key === KernelTrafficTypes.Management,
              }))}
            />
          ) : (
            renderDisplayRow(
              intl.formatMessage({
                id: "hostKernelInterface.field.network.trafficTypes",
                defaultMessage: "Network Service",
              }),
              current.trafficTypes?.length ? (
                <Text>
                  {current.trafficTypes
                    .map((item) => kernelTrafficTypesMap.get(item) ?? item)
                    .join("、")}
                </Text>
              ) : (
                <span className={style.emptyText}>
                  {intl.formatMessage({ id: "empty", defaultMessage: "Empty" })}
                </span>
              ),
            )
          )}

          {renderDisplayRow(
            intl.formatMessage({
              id: "zskernel.l3network",
              defaultMessage: "Distributed Port Group",
            }),
            <Text className={style.l3networkField}>
              {current.l3Network?.name ?? "-"}
            </Text>,
          )}

          {current.isDefault ? (
            <>
              {renderDisplayRow(
                intl.formatMessage({
                  id: "zskernel.ipv4.address",
                  defaultMessage: "IPv4 Address",
                }),
                <Text>{current.usedIps?.[0]?.ip ?? "-"}</Text>,
              )}
              {renderDisplayRow(
                intl.formatMessage({
                  id: "zskernel.netmask",
                  defaultMessage: "Netmask",
                }),
                <Text>{current.usedIps?.[0]?.netmask ?? "-"}</Text>,
              )}
            </>
          ) : (
            <>
              <FormField
                control={form.control}
                name="requiredIp"
                render={({ field }) => {
                  const { ref: _ref, ...inputField } = field;

                  return (
                    <FormItem className="flex flex-row gap-2">
                      <FormLabel required className="mt-[5px] flex">
                        {intl.formatMessage({
                          id: "zskernel.ipv4.address",
                          defaultMessage: "IPv4 Address",
                        })}
                      </FormLabel>
                      <div className="flex flex-col">
                        <FormControl>
                          {current?.l3Network?.enableIPAM ? (
                            <IpInput
                              {...inputField}
                              l3NetworkUuid={current?.l3Network?.uuid}
                              ipVersion={4}
                              className={style["ip-input"]}
                            />
                          ) : (
                            <Input {...field} className="width-320" />
                          )}
                        </FormControl>
                        <FormMessage />
                      </div>
                    </FormItem>
                  );
                }}
              />

              <InputField
                form={form}
                name="netmask"
                label={intl.formatMessage({
                  id: "netmask",
                  defaultMessage: "Netmask",
                })}
                required
                size="m"
              />
            </>
          )}
        </FieldStack>
      </Form>
    </DialogForm>
  );
};

export default EditConfig;
