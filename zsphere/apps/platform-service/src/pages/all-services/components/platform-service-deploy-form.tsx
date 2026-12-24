import { useQuery } from "@apollo/client";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  Input,
  InputNumber,
  FormMessage,
} from "@zstack/design";
import { FieldStack, InputField } from "@zstack/form";
import {
  InputUnit,
  ModalSelect,
  ModalTreeSelect,
  ReactMarkdown,
} from "@zstack/zsphere-components";
import { ClusterState, HostState, HostStatus, Op } from "@zstack/zsphere-types";
import { useMemo } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";
import L3NetworkList from "zsv_resource/l3-network/list";
import PrimaryStorageList from "zsv_resource/primary-storage/list";
import { L3NetworkIpInput } from "zsv_resource_shared/l3-network/mf-index";

import {
  buildPlatformServiceClusterHostTree,
  DIALOG_FIELD_SIZE_CLASS,
  DIALOG_LABEL_CLASS,
  getHostClusterUuid,
  getHostZoneUuid,
  isDhcpEnabled,
  type DeployServiceFormValues,
  type PlatformServiceL3NetworkSelection,
  type PlatformServiceClusterHostQueryData,
} from "../deployment-schema";
import { GET_PLATFORM_SERVICE_CLUSTER_HOSTS } from "../queries";

import styles from "./platform-service-deploy-form.module.less";

interface PlatformServiceDeployFormProps {
  form: UseFormReturn<DeployServiceFormValues>;
  open: boolean;
  packageUuid?: string | null;
}

function toInputNumberValue(value: unknown) {
  if (value === "" || value == null) {
    return "";
  }

  const numberValue = Number(value);

  return Number.isFinite(numberValue) ? numberValue : "";
}

export function PlatformServiceDeployForm({
  form,
  open,
  packageUuid,
}: PlatformServiceDeployFormProps) {
  const intl = useIntl();
  const { data: clusterHostData, loading: clusterHostLoading } =
    useQuery<PlatformServiceClusterHostQueryData>(
      GET_PLATFORM_SERVICE_CLUSTER_HOSTS,
      {
        fetchPolicy: "no-cache",
        skip: !open,
        variables: {
          clusterConditions: [
            { key: "state", op: Op.eq, value: ClusterState.Enabled },
          ],
          hostConditions: [
            { key: "state", op: Op.eq, value: HostState.Enabled },
            { key: "status", op: Op.eq, value: HostStatus.Connected },
          ],
        },
      },
    );
  const clusterHostTreeData = useMemo(
    () =>
      buildPlatformServiceClusterHostTree(
        clusterHostData?.clusterList?.list,
        clusterHostData?.hostList?.list,
      ),
    [clusterHostData],
  );
  const selectedHost = form.watch("host")?.[0];
  const selectedClusterUuid = getHostClusterUuid(selectedHost);
  const platformServicePackageConditions = packageUuid
    ? [
        {
          key: "__PlatformServicePackageUuid__",
          op: Op.eq,
          value: packageUuid,
        },
      ]
    : [];
  const selectedZoneUuid = getHostZoneUuid(selectedHost);
  const selectedL3Network = form.watch("l3Networks")?.[0] as
    | PlatformServiceL3NetworkSelection
    | undefined;
  const ipAddressRequired = Boolean(
    selectedL3Network?.uuid && !isDhcpEnabled(selectedL3Network),
  );
  const clearManualNetworkConfig = () => {
    form.setValue("ipAddress", "", {
      shouldDirty: true,
    });
    form.setValue("netmask", "", {
      shouldDirty: true,
    });
    form.setValue("gateway", "", {
      shouldDirty: true,
    });
    form.clearErrors(["ipAddress", "netmask", "gateway"]);
  };

  return (
    <Form {...form}>
      <FieldStack>
        <InputField
          className={DIALOG_FIELD_SIZE_CLASS}
          form={form}
          label={intl.formatMessage({
            id: "platformService.form.serviceName",
            defaultMessage: "服务名称",
          })}
          labelClassName={DIALOG_LABEL_CLASS}
          name="name"
          required
          size="m"
        />
        <FormField
          control={form.control}
          name="host"
          render={({ field }) => (
            <FormItem className="flex min-h-8 flex-row items-start gap-2">
              <FormLabel
                className={`${DIALOG_LABEL_CLASS} mt-[5px] flex`}
                required
              >
                {intl.formatMessage({
                  id: "platformService.form.hostUuid",
                  defaultMessage: "运行位置",
                })}
              </FormLabel>
              <div className={`flex flex-col ${DIALOG_FIELD_SIZE_CLASS}`}>
                <FormControl>
                  <ModalTreeSelect
                    className="!w-full"
                    loading={clusterHostLoading}
                    modalWidth={600}
                    title={intl.formatMessage({
                      id: "platformService.form.hostUuid.placeholder",
                      defaultMessage: "选择运行位置",
                    })}
                    treeData={clusterHostTreeData}
                    value={field.value}
                    onChange={(value) => {
                      const previousClusterUuid = getHostClusterUuid(
                        field.value?.[0],
                      );
                      const nextClusterUuid = getHostClusterUuid(value?.[0]);
                      field.onChange(value);
                      form.clearErrors("host");
                      if (previousClusterUuid !== nextClusterUuid) {
                        form.setValue("primaryStorage", [], {
                          shouldDirty: true,
                        });
                        form.setValue("l3Networks", [], {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                        clearManualNetworkConfig();
                      }
                    }}
                  />
                </FormControl>
                <FormMessage />
              </div>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="cpuNum"
          render={({ field }) => (
            <FormItem className="flex min-h-8 flex-row items-start gap-2">
              <FormLabel
                className={`${DIALOG_LABEL_CLASS} mt-[5px] flex`}
                required
              >
                {intl.formatMessage({
                  id: "platformService.form.cpuNum",
                  defaultMessage: "CPU",
                })}
              </FormLabel>
              <div className="flex flex-col">
                <FormControl>
                  <InputNumber
                    className={styles.centeredInputNumber}
                    max={2000}
                    min={1}
                    value={toInputNumberValue(field.value)}
                    onValueChange={(value) => {
                      field.onChange(value === "" ? "" : String(value));
                      form.clearErrors("cpuNum");
                    }}
                  />
                </FormControl>
                <FormMessage />
              </div>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="memoryGiB"
          render={({ field }) => (
            <FormItem className="flex min-h-8 flex-row items-start gap-2">
              <FormLabel
                className={`${DIALOG_LABEL_CLASS} mt-[5px] flex`}
                required
              >
                {intl.formatMessage({
                  id: "platformService.form.memoryGiB",
                  defaultMessage: "内存",
                })}
              </FormLabel>
              <div className="flex flex-col">
                <FormControl>
                  <InputUnit
                    className={styles.centeredInputUnit}
                    min={1}
                    unitList={["GB"]}
                    value={{
                      number: Number(field.value?.number),
                      unit: field.value?.unit,
                    }}
                    onChange={(value) => {
                      field.onChange({
                        number: value.number ?? "",
                        unit: "GB",
                      });
                      form.clearErrors("memoryGiB");
                    }}
                  />
                </FormControl>
                <FormMessage />
              </div>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="primaryStorage"
          render={({ field }) => (
            <FormItem className="flex min-h-8 flex-row items-start gap-2">
              <FormLabel
                className={`${DIALOG_LABEL_CLASS} mt-[5px] flex`}
                required
              >
                {intl.formatMessage({
                  id: "platformService.form.primaryStorageUuid",
                  defaultMessage: "存储位置",
                })}
              </FormLabel>
              <div className={`flex flex-col ${DIALOG_FIELD_SIZE_CLASS}`}>
                <FormControl>
                  <ModalSelect
                    className="!w-full"
                    modalWidth={600}
                    selectType="radio"
                    title={intl.formatMessage({
                      id: "platformService.form.primaryStorageUuid.placeholder",
                      defaultMessage: "选择主存储",
                    })}
                    value={field.value}
                    onChange={(value) => {
                      field.onChange(value);
                      form.clearErrors("primaryStorage");
                    }}
                  >
                    <PrimaryStorageList
                      view="select"
                      defaultQuery={{
                        conditions: [
                          { key: "state", value: "Enabled" },
                          { key: "status", value: "Connected" },
                          ...(selectedClusterUuid
                            ? [
                                {
                                  key: "cluster.uuid",
                                  value: selectedClusterUuid,
                                },
                              ]
                            : []),
                          ...platformServicePackageConditions,
                        ],
                      }}
                    />
                  </ModalSelect>
                </FormControl>
                <FormMessage />
              </div>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="l3Networks"
          render={({ field }) => (
            <FormItem className="flex min-h-8 flex-row items-start gap-2">
              <FormLabel
                className={`${DIALOG_LABEL_CLASS} mt-[5px] flex`}
                info={
                  <ReactMarkdown>
                    {intl.formatMessage({
                      id: "platformService.form.l3NetworkUuids.tooltip",
                      defaultMessage: `### 分布式端口组

服务部署过程中使用的网络，要求该网络在运行位置（集群或主机）可用。`,
                    })}
                  </ReactMarkdown>
                }
                required
              >
                {intl.formatMessage({
                  id: "platformService.form.l3NetworkUuids",
                  defaultMessage: "分布式端口组",
                })}
              </FormLabel>
              <div className={`flex flex-col ${DIALOG_FIELD_SIZE_CLASS}`}>
                <FormControl>
                  <ModalSelect
                    className="!w-full"
                    modalWidth={600}
                    selectType="radio"
                    title={intl.formatMessage({
                      id: "platformService.form.l3NetworkUuids.placeholder",
                      defaultMessage: "选择分布式端口组",
                    })}
                    value={field.value}
                    onChange={(value) => {
                      const previousNetworkUuid = field.value?.[0]?.uuid;
                      const nextNetwork = value?.[0] as
                        | PlatformServiceL3NetworkSelection
                        | undefined;
                      field.onChange(value);
                      form.clearErrors("l3Networks");
                      if (previousNetworkUuid !== nextNetwork?.uuid) {
                        clearManualNetworkConfig();
                      }
                    }}
                  >
                    <L3NetworkList
                      view="select"
                      defaultQuery={{
                        conditions: [
                          ...(selectedZoneUuid
                            ? [
                                {
                                  key: "zoneUuid",
                                  op: Op.eq,
                                  value: selectedZoneUuid,
                                },
                              ]
                            : []),
                          { key: "defaultFilter", value: "NOT_DEFAULT" },
                        ],
                      }}
                    />
                  </ModalSelect>
                </FormControl>
                <FormMessage />
              </div>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="ipAddress"
          render={({ field }) => (
            <FormItem className="flex min-h-8 flex-row items-start gap-2">
              <FormLabel
                className={`${DIALOG_LABEL_CLASS} mt-[5px] flex`}
                info={
                  <ReactMarkdown>
                    {intl.formatMessage({
                      id: "platformService.form.ipAddress.tooltip",
                      defaultMessage: `### IPv4 地址

IP 地址分配方式取决于所选分布式端口组的配置：

- 分布式端口组启用 DHCP 时，系统自动分配 IP 地址。
- 分布式端口组未启用 DHCP 时，需手动指定 IP 地址。
- 分布式端口组启用 IP 地址管理后，手动指定 IP 地址时，需确保地址在所选网络段内。`,
                    })}
                  </ReactMarkdown>
                }
                required={ipAddressRequired}
              >
                {intl.formatMessage({
                  id: "platformService.form.ipAddress",
                  defaultMessage: "IPv4 地址",
                })}
              </FormLabel>
              <div className={`flex flex-col ${DIALOG_FIELD_SIZE_CLASS}`}>
                <FormControl>
                  {selectedL3Network?.enableIPAM ? (
                    <L3NetworkIpInput
                      className="width-320"
                      ipVersion={4}
                      l3NetworkUuid={selectedL3Network.uuid}
                      placeholder={intl.formatMessage({
                        id: "platformService.form.ipAddress.placeholder",
                        defaultMessage: "使用 DHCP 时可不填写",
                      })}
                      value={field.value ?? ""}
                      onChange={(value) => {
                        field.onChange(value);
                        form.clearErrors("ipAddress");
                      }}
                    />
                  ) : (
                    <Input
                      className="!w-full"
                      placeholder={intl.formatMessage({
                        id: "platformService.form.ipAddress.placeholder",
                        defaultMessage: "使用 DHCP 时可不填写",
                      })}
                      value={field.value ?? ""}
                      onChange={(event) => {
                        field.onChange(event.target.value);
                        form.clearErrors("ipAddress");
                      }}
                    />
                  )}
                </FormControl>
                <FormMessage />
              </div>
            </FormItem>
          )}
        />
        {ipAddressRequired && (
          <>
            <FormField
              control={form.control}
              name="netmask"
              render={({ field }) => (
                <FormItem className="flex min-h-8 flex-row items-start gap-2">
                  <FormLabel
                    className={`${DIALOG_LABEL_CLASS} mt-[5px] flex`}
                    required
                  >
                    {intl.formatMessage({
                      id: "platformService.form.netmask",
                      defaultMessage: "子网掩码",
                    })}
                  </FormLabel>
                  <div className={`flex flex-col ${DIALOG_FIELD_SIZE_CLASS}`}>
                    <FormControl>
                      <Input
                        className="!w-full"
                        placeholder={intl.formatMessage({
                          id: "platformService.form.netmask.placeholder",
                          defaultMessage: "请输入子网掩码",
                        })}
                        value={field.value ?? ""}
                        onChange={(event) => {
                          field.onChange(event.target.value);
                          form.clearErrors("netmask");
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </div>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="gateway"
              render={({ field }) => (
                <FormItem className="flex min-h-8 flex-row items-start gap-2">
                  <FormLabel
                    className={`${DIALOG_LABEL_CLASS} mt-[5px] flex`}
                    required
                  >
                    {intl.formatMessage({
                      id: "platformService.form.gateway",
                      defaultMessage: "IPv4 网关",
                    })}
                  </FormLabel>
                  <div className={`flex flex-col ${DIALOG_FIELD_SIZE_CLASS}`}>
                    <FormControl>
                      <Input
                        className="!w-full"
                        placeholder={intl.formatMessage({
                          id: "platformService.form.gateway.placeholder",
                          defaultMessage: "请输入 IPv4 网关",
                        })}
                        value={field.value ?? ""}
                        onChange={(event) => {
                          field.onChange(event.target.value);
                          form.clearErrors("gateway");
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </div>
                </FormItem>
              )}
            />
          </>
        )}
      </FieldStack>
    </Form>
  );
}
