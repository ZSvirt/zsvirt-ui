import { useQuery } from "@apollo/client";
import type * as ApolloClient from "@apollo/client";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useAction, useUploadPackage } from "@zstack/zsphere-hooks";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { useNavigate, useSearchParams } from "react-router";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import AllPlatformServicesPage from "../index";
import {
  DELETE_PLATFORM_SERVICE_PACKAGE,
  DEPLOY_PLATFORM_SERVICE,
  UNDEPLOY_PLATFORM_SERVICE,
} from "../queries";
import type { PlatformServiceCardState } from "../types";

const testControls = vi.hoisted(() => ({
  freeIpQuery: vi.fn(),
  freeIpsByNetwork: {} as Record<
    string,
    {
      ipv4List?: string[];
      ipv6List?: string[];
    }
  >,
  nextL3NetworkSelection: undefined as
    | {
        enableIPAM?: boolean;
        ipRanges?: Array<{
          endIp?: string;
          ipRangeType?: string;
          ipVersion?: number;
          startIp?: string;
        }>;
        networkServices?: Array<{ networkServiceType?: string }>;
        uuid: string;
      }
    | undefined,
}));

vi.mock("@apollo/client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApolloClient>();

  return {
    ...actual,
    useLazyQuery: vi.fn(() => [
      (options?: { variables?: { l3NetworkUuid?: string } }) => {
        testControls.freeIpQuery(options);
        const l3NetworkUuid = options?.variables?.l3NetworkUuid;
        const freeIps = l3NetworkUuid
          ? testControls.freeIpsByNetwork[l3NetworkUuid]
          : undefined;

        return Promise.resolve({
          data: {
            getFreeIpOfL3Network: {
              ipv4List: freeIps?.ipv4List ?? [],
              ipv6List: freeIps?.ipv6List ?? [],
            },
          },
        });
      },
      {
        data: {
          getFreeIpOfL3Network: {
            ipv4List: [],
            ipv6List: [],
          },
        },
      },
    ]),
    useMutation: vi.fn(() => [
      vi.fn().mockResolvedValue({
        data: {
          checkIpAvailability: {
            available: true,
          },
        },
      }),
    ]),
    useApolloClient: vi.fn(() => ({
      writeQuery: vi.fn(),
    })),
    useQuery: vi.fn(),
  };
});

vi.mock("@zstack/icon", async () => {
  const React = await import("react");

  const MockIcon = ({
    className,
    type,
  }: {
    className?: string;
    type?: string;
  }) =>
    React.createElement("svg", {
      "aria-hidden": "true",
      className,
      "data-icon": type ?? "icon",
    });

  const namedIcons = [
    "IconAlertTriangleFill",
    "IconCheckmark",
    "IconCheckmarkCircleFill",
    "IconClose",
    "IconCopy",
    "IconEye",
    "IconEyeOff",
  ];

  return {
    Icon: MockIcon,
    default: MockIcon,
    ...Object.fromEntries(namedIcons.map((iconName) => [iconName, MockIcon])),
  };
});

vi.mock("@zstack/zsphere-components", async () => {
  const React = await import("react");
  let currentForm: ReturnType<typeof createMockForm> | undefined;

  function createMockForm() {
    let initialValues: Record<string, unknown> = {};
    let values: Record<string, unknown> = {};

    return {
      __setInitialValues(nextInitialValues?: Record<string, unknown>) {
        initialValues = nextInitialValues ?? {};
        values = { ...initialValues, ...values };
      },
      getFieldValue(name: string) {
        return values[name];
      },
      resetFields() {
        values = { ...initialValues };
      },
      setFieldsValue(nextValues: Record<string, unknown>) {
        values = { ...values, ...nextValues };
      },
      validateFields() {
        return Promise.resolve(values);
      },
    };
  }

  const Form = Object.assign(
    ({
      children,
      form,
      initialValues,
    }: {
      children?: ReactNode;
      form: ReturnType<typeof createMockForm>;
      initialValues?: Record<string, unknown>;
    }) => {
      currentForm = form;
      form.__setInitialValues(initialValues);
      return <div>{children}</div>;
    },
    {
      Item: ({
        children,
        label,
        name,
      }: {
        children?: ReactNode | ((form: unknown) => ReactNode);
        label?: ReactNode;
        name?: string;
      }) => {
        if (typeof children === "function") {
          return (
            <>
              {children({
                getFieldValue: (fieldName: string) =>
                  currentForm?.getFieldValue(fieldName),
              })}
            </>
          );
        }

        if (!name || !React.isValidElement(children)) {
          return (
            <div>
              {label ? <span>{label}</span> : null}
              {children}
            </div>
          );
        }

        const childProps = children.props as {
          onChange?: (value: unknown) => void;
        };
        return (
          <div>
            {label ? <span>{label}</span> : null}
            {React.cloneElement(children, {
              value: currentForm?.getFieldValue(name) ?? "",
              onChange: (eventOrValue: unknown) => {
                const nextValue =
                  eventOrValue &&
                  typeof eventOrValue === "object" &&
                  "target" in eventOrValue
                    ? (eventOrValue as { target: { value: unknown } }).target
                        .value
                    : eventOrValue;
                currentForm?.setFieldsValue({ [name]: nextValue });
                childProps.onChange?.(eventOrValue);
              },
            })}
          </div>
        );
      },
      useForm: () => {
        const formRef = React.useRef<ReturnType<typeof createMockForm>>();
        formRef.current ??= createMockForm();
        return [formRef.current];
      },
    },
  );

  return {
    Field: ({
      children,
      emptyText = "-",
      label,
    }: {
      children?: ReactNode;
      emptyText?: ReactNode;
      label: ReactNode;
    }) => (
      <div>
        <span>{label}</span>
        <span>{children || emptyText}</span>
      </div>
    ),
    Form,
    Header: {
      List: ({ title }: { title: ReactNode }) => <h1>{title}</h1>,
    },
    State: ({ name, state }: { name?: ReactNode; state?: ReactNode }) => (
      <span>{name ?? state}</span>
    ),
    ReactMarkdown: ({ children }: { children?: ReactNode }) => (
      <div>{children}</div>
    ),
    InputNumber: ({
      onChange,
      value,
    }: {
      onChange?: (value: number | string) => void;
      value?: number | string;
    }) => (
      <input
        aria-label="input-number"
        value={value ?? ""}
        onChange={(event) => onChange?.(event.target.value)}
      />
    ),
    InputUnit: ({
      onChange,
      value,
    }: {
      onChange?: (value: { number?: number | string; unit?: string }) => void;
      value?: { number?: number | string; unit?: string };
    }) => (
      <input
        aria-label="input-unit"
        value={value?.number ?? ""}
        onChange={(event) =>
          onChange?.({ number: event.target.value, unit: value?.unit ?? "GB" })
        }
      />
    ),
    ModalSelect: ({
      children,
      onChange,
      title,
    }: {
      children: ReactNode;
      onChange?: (
        value: Array<{
          cluster?: { uuid: string; zoneUuid?: string };
          name?: string;
          uuid: string;
          zoneUuid?: string;
        }>,
      ) => void;
      title: string;
    }) => {
      const value =
        title.toLowerCase().includes("cluster") || title.includes("运行位置")
          ? { uuid: "cluster-1", zoneUuid: "zone-1" }
          : title.toLowerCase().includes("host") || title.includes("主机")
            ? {
                cluster: { uuid: "cluster-1", zoneUuid: "zone-1" },
                uuid: "host-1",
                zoneUuid: "zone-1",
              }
            : title.toLowerCase().includes("backup") ||
                title.includes("镜像存储")
              ? { uuid: "bs-1", name: "sftp" }
              : title.toLowerCase().includes("storage") ||
                  title.includes("存储")
                ? { uuid: "ps-1" }
                : (testControls.nextL3NetworkSelection ?? {
                    uuid: "l3-1",
                    networkServices: [{ networkServiceType: "DHCP" }],
                  });
      return (
        <div>
          <button type="button" onClick={() => onChange?.([value])}>
            {title}
          </button>
          {children}
        </div>
      );
    },
    ModalTreeSelect: ({
      onChange,
      title,
    }: {
      onChange?: (
        value: Array<{
          cluster?: { uuid: string; zoneUuid?: string };
          uuid: string;
          zoneUuid?: string;
        }>,
      ) => void;
      title: string;
    }) => (
      <button
        data-testid="modal-tree-select"
        type="button"
        onClick={() =>
          onChange?.([
            {
              cluster: { uuid: "cluster-1", zoneUuid: "zone-1" },
              uuid: "host-1",
              zoneUuid: "zone-1",
            },
          ])
        }
      >
        {title}
      </button>
    ),
    Radio: {
      Group: ({
        onChange,
        options,
        value,
      }: {
        onChange?: (event: { target: { value: string } }) => void;
        options: Array<{ label: ReactNode; value: string }>;
        value?: string;
      }) => (
        <div>
          {options.map((option) => (
            <label key={option.value}>
              <input
                checked={value === option.value}
                name="upload-method"
                type="radio"
                onClick={() => onChange?.({ target: { value: option.value } })}
                onChange={() => onChange?.({ target: { value: option.value } })}
              />
              {option.label}
            </label>
          ))}
        </div>
      ),
    },
    Upload: {
      Select: ({
        accept,
        onChange,
        value,
      }: {
        accept?: string;
        onChange?: (file: File | null) => void;
        value?: File;
      }) => (
        <div>
          {value?.name ? <span>{value.name}</span> : null}
          <input
            accept={accept}
            type="file"
            onChange={(event) => {
              onChange?.(event.target.files?.[0] ?? null);
            }}
          />
        </div>
      ),
    },
    ZSVForm: {
      Card: ({
        children,
        extra,
        title,
      }: {
        children?: ReactNode;
        extra?: ReactNode;
        title: ReactNode;
      }) => (
        <section>
          <div>
            <h3>{title}</h3>
            {extra}
          </div>
          {children}
        </section>
      ),
    },
  };
});

vi.mock("@zstack/zsphere-design-biz", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();

  return actual;
});

vi.mock("zsv_resource_shared/l3-network/mf-index", async () => {
  const React = await import("react");

  const L3NetworkIpInput = ({
    className,
    disabled,
    ipVersion = 4,
    l3NetworkUuid,
    onChange,
    placeholder,
    value,
  }: {
    className?: string;
    disabled?: boolean;
    ipVersion?: 4 | 6;
    l3NetworkUuid?: string;
    onChange?: (value: string) => void;
    placeholder?: string;
    value?: string;
  }) => {
    const [open, setOpen] = React.useState(false);
    const freeIps = l3NetworkUuid
      ? testControls.freeIpsByNetwork[l3NetworkUuid]
      : undefined;
    const candidates = React.useMemo(
      () =>
        ipVersion === 4 ? (freeIps?.ipv4List ?? []) : (freeIps?.ipv6List ?? []),
      [freeIps?.ipv4List, freeIps?.ipv6List, ipVersion],
    );

    React.useEffect(() => {
      if (!l3NetworkUuid) {
        return;
      }

      testControls.freeIpQuery({
        variables: {
          ipVersion,
          l3NetworkUuid,
        },
      });

      if (!value && candidates[0]) {
        onChange?.(candidates[0]);
      }
    }, [candidates, ipVersion, l3NetworkUuid, onChange, value]);

    return (
      <div className={className}>
        <input
          disabled={disabled}
          placeholder={placeholder}
          value={value ?? ""}
          onChange={(event) => onChange?.(event.target.value)}
          onFocus={() => setOpen(true)}
        />
        {open ? (
          <div>
            {candidates.map((ip) => (
              <button key={ip} type="button" onMouseDown={() => onChange?.(ip)}>
                {ip}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    );
  };

  return {
    L3NetworkIpInput,
  };
});

vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: vi.fn(),
  useUploadPackage: vi.fn(),
}));

vi.mock("react-router", () => ({
  useNavigate: vi.fn(),
  useSearchParams: vi.fn(),
}));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <IntlProvider
      locale="zh-CN"
      messages={{
        "virtualization.platform.service.allServices": "全部服务",
        "platformService.action.startOnboarding": "去部署",
        "platformService.action.continueOnboarding": "继续部署",
        "platformService.action.viewProgress": "查看进度",
        "platformService.card.zcenter.title": "ZCenter 服务",
        "platformService.card.zcenter.description": "ZCenter 服务说明",
        "platformService.card.zcenter.deploymentMode": "虚拟机部署",
        "platformService.card.zcenter.bestPractice": "8C 16G",
        "platformService.card.zlr.title": "ZLR 服务",
        "platformService.card.zlr.description":
          "部署灾备与业务连续性服务，承接跨站点复制、故障切换、灾备演练和应用一致性恢复能力。",
        "platformService.card.zlr.deploymentMode": "虚拟机部署",
        "platformService.card.zlr.bestPractice": "8C 16G",
        "platformService.status.notInstalled": "未部署",
        "platformService.status.packageUploaded": "已上传待安装",
        "platformService.status.uploading": "上传中",
        "platformService.status.deploying": "部署中",
        "platformService.status.uploadFailed": "上传失败",
        "platformService.status.deployFailed": "部署失败",
        "platformService.status.undeployed": "已卸载",
        "platformService.status.undeploying": "卸载中",
        "platformService.health.unknown": "未知",
        "platformService.health.unhealthy": "异常",
        "platformService.field.deploymentMode": "部署方式",
        "platformService.field.bestPractice": "最佳实践",
        "platformService.deploymentDrawer.title": "部署 {serviceName}",
        "platformService.deploymentDrawer.functionIntroduction": "功能简介",
        "platformService.deploymentDrawer.zcenterFunctionDescription":
          "ZCenter 服务通过安装包在当前 ZSphere 中完成可视化部署。支持单节点和三节点 HA 两种模式，部署完成后可查看访问地址、默认账号和 HA 状态。",
        "platformService.deploymentDrawer.zlrFunctionDescription":
          "容灾服务提供站点级容灾保护、恢复演练和故障切换编排能力。部署完成后可统一查看访问地址、服务配置和运行状态，帮助关键业务在异常场景下快速恢复。",
        "platformService.deploymentDrawer.zlrPackageReady":
          "1. 已准备容灾服务安装包。",
        "platformService.deploymentDrawer.installTitle": "安装部署",
        "platformService.deploymentDrawer.guideTitle":
          "只需两步，快速安装部署{serviceName}",
        "platformService.deploymentDrawer.prerequisiteTitle": "部署前请确认",
        "platformService.deploymentDrawer.packageReady":
          "1. 已准备 {serviceName}安装包。",
        "platformService.deploymentDrawer.packageRequired":
          "继续安装前请先上传 {serviceName} 安装包。",
        "platformService.deploymentDrawer.resourcesReady":
          "2. 已规划运行位置、存储位置、网络、IP 地址及节点规格。",
        "platformService.deploymentDrawer.haRiskReady":
          "3. 三节点 HA 模式部署前需确认节点重启和数据库覆盖风险。",
        "platformService.deploymentDrawer.hideGuide": "隐藏指引",
        "platformService.deploymentDrawer.viewGuide": "查看指引",
        "platformService.deploymentDrawer.uploadTitle":
          "上传 {serviceName} 安装包",
        "platformService.deploymentDrawer.uploadDescription":
          "上传 {serviceName} 安装包并完成服务镜像准备。",
        "platformService.uploadDialog.title": "上传 {serviceName} 安装包",
        "platformService.uploadDialog.alert":
          "上传 {serviceName} 安装包前，请预留足够的主机和镜像存储空间。",
        "platformService.deploymentDrawer.deployTitle":
          "安装部署 {serviceName}",
        "platformService.deploymentDrawer.deployDescription":
          "根据业务需求选择单节点或三节点 HA 模式，并配置运行位置、网络、IP 地址及节点规格。",
        "platformService.deploymentDrawer.completedTitle": "部署完成",
        "platformService.deploymentDrawer.completedDescription":
          "{serviceName} 已部署完成。",
        "platformService.deploymentDrawer.overviewNotReady":
          "服务状态仍在同步，请稍后重试。",
        "platformService.deploymentDrawer.overviewReadyFailed":
          "服务状态同步失败，请稍后重试。",
        "platformService.deploymentDrawer.uploadTip":
          "上传 {serviceName} 安装包前，请预留足够的主机和镜像存储空间。",
        "platformService.zlr.guide.flow.title": "ZLR 灾备服务流程指引",
        "platformService.zlr.guide.step.uploadPackage": "上传 ZLR 服务安装包",
        "platformService.zlr.guide.step.deployService": "部署 ZLR 服务",
        "platformService.zlr.guide.step.initializeSite": "初始化灾备站点",
        "platformService.zlr.guide.step.configureProtection": "配置灾备保护",
        "platformService.zlr.guide.prerequisiteTitle": "部署前准备",
        "platformService.zlr.guide.packageReady": "ZLR 服务安装包已准备完成。",
        "platformService.zlr.guide.platformReady":
          "已确认当前平台授权和灾备站点前置条件。",
        "platformService.zlr.guide.resourcesReady":
          "已规划目标集群、镜像存储、主存储、网络和服务虚拟机规格。",
        "platformService.validation.required": "该字段必填。",
        "platformService.validation.positiveInteger": "请输入正整数。",
        "platformService.validation.packageFile": "请选择 .qcow2 安装包。",
        "platformService.validation.ipv4": "请输入正确的 IPv4 地址。",
        "platformService.validation.ipv4Range":
          "IPv4 地址不在所选分布式端口组的网络段内。",
        "platformService.validation.netmask": "请输入正确的子网掩码。",
        "platformService.validation.gateway": "请输入正确的 IPv4 网关。",
        "global.field.validator.input.required": "输入内容不能为空",
        "upload.file.cannot.be.empty": "上传文件不能为空",
        "platformService.form.packageUrl": "URL",
        "platformService.form.packageUrl.placeholder":
          "请输入 http(s) 安装包地址",
        "platformService.form.backupStorageUuid": "镜像存储",
        "platformService.form.backupStorageUuid.placeholder": "选择镜像存储",
        "select.backupStorage": "选择镜像存储",
        "upload.method": "上传方式",
        url: "URL",
        "local.file.upload": "本地上传",
        "installation.package": "安装包",
        "platformService.deployDialog.nodeInfo": "节点信息",
        "platformService.form.clusterUuid": "运行位置",
        "platformService.form.clusterUuid.placeholder": "请选择或输入运行位置",
        "platformService.form.zoneUuid": "数据中心",
        "platformService.form.zoneUuid.placeholder": "请选择或输入数据中心",
        "platformService.form.hostUuid": "运行位置",
        "platformService.form.hostUuid.placeholder": "选择运行位置",
        "platformService.form.primaryStorageUuid": "存储位置",
        "platformService.form.primaryStorageUuid.placeholder":
          "请选择或输入存储位置",
        "platformService.form.l3NetworkUuids": "分布式端口组",
        "platformService.form.l3NetworkUuids.placeholder": "请选择分布式端口组",
        "platformService.form.l3NetworkUuids.tooltip":
          "### 分布式端口组\n\n服务部署过程中使用的网络，要求该网络在运行位置（集群或主机）可用。",
        "platformService.form.cpuNum": "CPU",
        "platformService.form.memoryGiB": "内存",
        "platformService.form.serviceName": "服务名称",
        "platformService.form.diskGiB": "硬盘 1",
        "platformService.form.ipAddress": "IPv4 地址",
        "platformService.form.ipAddress.placeholder":
          "有 DHCP 时可不填 IPv4 地址",
        "platformService.form.ipAddress.tooltip":
          "### IPv4 地址\n\nIP 地址分配方式取决于所选分布式端口组的配置：\n\n- 分布式端口组启用 DHCP 时，系统自动分配 IP 地址。\n- 分布式端口组未启用 DHCP 时，需手动指定 IP 地址。\n- 分布式端口组启用 IP 地址管理后，手动指定 IP 地址时，需确保地址在所选网络段内。",
        "platformService.form.netmask": "子网掩码",
        "platformService.form.netmask.placeholder": "请输入子网掩码",
        "platformService.form.gateway": "IPv4 网关",
        "platformService.form.gateway.placeholder": "请输入 IPv4 网关",
        "platformService.form.ipAllocationMode": "IP 分配方式",
        "platformService.form.ipAllocation.dhcp": "DHCP",
        "platformService.form.ipAllocation.static": "静态",
        "platformService.deployDialog.title": "部署 ZCenter 服务",
        "platformService.action.uploadPackage": "去上传",
        "platformService.action.deployService": "去部署",
        "platformService.action.deploy": "部署",
        "platformService.action.close": "关闭",
        "platformService.action.openOverview": "查看概览",
        "platformService.action.reupload": "重新上传",
        "platformService.action.upload": "上传",
        "platformService.operation.uploadPackage": "上传安装包",
        "platformService.operation.deployService": "部署服务",
        "platformService.operation.undeployService": "卸载服务",
        "platformService.operation.failed": "{operationName}失败",
        "platformService.deployError.noAutoIpv4":
          "所选分布式端口组没有可自动分配的 IPv4 地址，请更换分布式端口组或填写 IPv4 地址。",
        "platformService.deployError.noCapablePrimaryStorage":
          "所选运行位置和存储位置不兼容，无法创建服务虚拟机。请更换运行位置或存储位置后重试。",
        "platformService.operation.deletePackage": "删除安装包",
        "platformService.reuploadDialog.title": "重新上传 ZCenter 服务",
        "platformService.reuploadDialog.description":
          "重新上传前需要先清除之前的任务。是否继续清除并返回上传步骤？",
        "platformService.reuploadDialog.confirm": "继续",
        "platformService.reuploadDialog.failed": "清除之前的任务失败。",
        "platformService.reuploadDialog.notCleared":
          "之前的任务还没有清理完成，请先清理现有部署任务后再试。",
        "platformService.redeployDialog.title": "重新部署 ZCenter 服务",
        "platformService.redeployDialog.description":
          "上一次部署失败，重新部署前需要先清除失败的部署任务。是否继续？",
        "platformService.redeployDialog.confirm": "清除并重新部署",
        "platformService.redeployDialog.failed": "清除失败的部署任务失败。",
        "platformService.redeployDialog.notCleared":
          "失败的部署任务还没有清理完成，请清除后再试。",
        "platformService.step.current": "当前步骤",
        "platformService.step.completed": "已完成",
        "platformService.step.pending": "待处理",
        "platformService.step.taskStatus": "任务状态",
        "platformService.step.number": "步骤",
        "platformService.step.status.ongoing": "进行中",
        "platformService.stage.importImage": "正在准备服务镜像",
        "migration.usage.flow.title": "迁移服务使用流程指引",
        "migration.step.upload.package": "上传迁移服务安装包",
        "migration.step.auto.extract": "自动获取文件",
        "migration.step.install.service": "安装部署迁移服务",
        "migration.step.auto.init": "自动初始化",
        "migration.step.auto.init.tip": "安装完成后自动执行初始化配置",
        "migration.step.deploy.complete": "迁移服务部署完成",
        "migration.deployment.flow.title": "迁移服务部署流程",
        "migration.usage.flow.readyForMigration":
          "迁移服务部署完成后，即可进行虚拟机迁移",
        "migration.step.add.resource": "添加迁移资源",
        "migration.step.add.resource.tip": "支持添加 VMware、阿里云等迁移源",
        "migration.step.create.task": "创建迁移任务",
        "migration.step.vm.data.sync": "虚拟机数据同步",
        "migration.step.execute.cutover": "执行切换",
        "migration.step.vm.cutover.complete": "虚拟机切换完成",
        "migration.cutover.flow.title": "虚拟机迁移流程",
        "migration.step.cutover.test": "切换测试",
        "migration.step.incremental.sync": "增量同步",
        "please.check.to.confirm.delete": "请先勾选风险提示",
        "i.have.acknowledged.above.risk": "我已知晓上述风险",
        "common.cancel": "取消",
      }}
    >
      {children}
    </IntlProvider>
  );
}

describe("AllPlatformServicesPage", () => {
  const navigate = vi.fn();
  const doAction = vi.fn();
  const refetch = vi.fn();
  const setSearchParams = vi.fn();
  const submitUploadPackage = vi.fn();

  interface ActionFinishMockResult {
    total: number;
    current: number;
    success: number;
    suspended: number;
    running: number;
    fail: number;
    exception: number;
    inventory?: unknown;
  }

  function clickUploadPackageSubmit() {
    const buttons = screen.getAllByRole("button", { name: "上传" });
    fireEvent.click(buttons[buttons.length - 1]);
  }

  function clickDeploySubmit() {
    const buttons = screen.getAllByRole("button", { name: "部署" });
    fireEvent.click(buttons[buttons.length - 1]);
  }

  function getUploadUrlInput() {
    const textboxes = screen.getAllByRole("textbox");
    return textboxes[textboxes.length - 1];
  }

  function selectUploadBackupStorage() {
    fireEvent.click(screen.getByRole("button", { name: "选择镜像存储" }));
  }

  function resolveAction(
    options: {
      onFinish?: (result: ActionFinishMockResult) => void;
      onProgress?: (result: {
        current: number;
        error?: unknown;
        inventory?: unknown;
      }) => void;
    },
    response: unknown,
    finishResult?: Partial<ActionFinishMockResult>,
  ) {
    queueMicrotask(() =>
      options.onFinish?.({
        total: 1,
        current: 1,
        success: 1,
        suspended: 0,
        running: 0,
        fail: 0,
        exception: 0,
        ...finishResult,
      }),
    );
    return Promise.resolve(response);
  }

  beforeAll(() => {
    globalThis.ResizeObserver ??= class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };

    const createElement = Document.prototype.createElement;
    vi.spyOn(Document.prototype, "createElement").mockImplementation(function (
      this: Document,
      tagName: string,
      options?: ElementCreationOptions,
    ) {
      if (tagName.startsWith("data:image/svg+xml")) {
        return createElement.call(this, "svg", options);
      }

      return createElement.call(this, tagName, options);
    });
  });

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    testControls.freeIpsByNetwork = {};
    testControls.nextL3NetworkSelection = undefined;
    vi.mocked(useNavigate).mockReturnValue(navigate);
    vi.mocked(useSearchParams).mockReturnValue([
      new URLSearchParams(),
      setSearchParams,
    ] as never);
    vi.mocked(useAction).mockReturnValue(doAction as never);
    vi.mocked(useUploadPackage).mockReturnValue({
      submitHandle: submitUploadPackage,
    } as never);
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "not-installed",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);
  });

  it("opens the deployment drawer from a service card instead of navigating to a service page", () => {
    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "去部署" }));

    expect(navigate).not.toHaveBeenCalled();
    expect(screen.getByText("部署 ZCenter 服务")).toBeTruthy();
    expect(
      screen.getAllByText("上传 ZCenter 服务 安装包").length,
    ).toBeGreaterThan(1);
  });

  it("passes the package UUID to the primary storage query", () => {
    const service = {
      serviceType: "ZCenter",
      name: "ZCenter Service",
      description: "ZCenter service",
      status: "package-uploaded",
      healthStatus: "Unknown",
      entryPath:
        "/virtualization-platform-service/all-services?service=ZCenter",
      overviewPath: "/virtualization-platform-service/zcenter-service",
      packageUuid: "pkg-zcenter",
    };
    vi.mocked(useQuery).mockImplementation(() => {
      return {
        data: { platformServices: [service] },
        loading: false,
        refetch,
      } as never;
    });

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去部署" }));

    const primaryStorageList = screen
      .getAllByTestId("resource-list-stub")
      .find((element) =>
        element.hasAttribute("data-platform-service-package-uuid-condition"),
      );

    expect(
      primaryStorageList?.getAttribute(
        "data-platform-service-package-uuid-condition",
      ),
    ).toBe("pkg-zcenter");
  });

  it("disables resume and recovery for platform service package uploads", () => {
    render(<AllPlatformServicesPage />, { wrapper });

    expect(useUploadPackage).toHaveBeenCalledWith(
      expect.objectContaining({
        registerSession: false,
        resumeEnabled: false,
        completeUpload: expect.any(Function),
      }),
    );
  });

  it("does not render service card errors", () => {
    const longError =
      "Failed to deploy service because the management node returned a very long diagnostic message with repeated network validation details and host reachability checks.";
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "deploy-failed",
            healthStatus: "Unknown",
            lastError: longError,
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);

    render(<AllPlatformServicesPage />, { wrapper });

    expect(screen.getByText("部署失败")).toBeTruthy();
    expect(screen.queryByText(longError)).toBeNull();
  });

  it("keeps long drawer step errors clamped without expanding the step card", () => {
    const longError =
      "Failed to deploy service because the selected host, primary storage, distributed port group, and package metadata returned a very long compatibility diagnostic message.";
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "deploy-failed",
            healthStatus: "Unknown",
            packageUuid: "pkg-zcenter",
            lastError: longError,
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));

    const stepError = screen.getByText(longError);
    const errorBox = stepError.closest("[title]");
    expect(stepError.classList.contains("line-clamp-2")).toBe(true);
    expect(stepError.classList.contains("break-all")).toBe(true);
    expect(errorBox?.classList.contains("h-15")).toBe(true);
    expect(errorBox?.classList.contains("overflow-hidden")).toBe(true);
    expect(errorBox?.getAttribute("title")).toBe(longError);
  });

  it("opens the deployment drawer from the service query parameter on all services", async () => {
    vi.mocked(useSearchParams).mockReturnValue([
      new URLSearchParams("service=ZCenter"),
      setSearchParams,
    ] as never);

    render(<AllPlatformServicesPage />, { wrapper });

    await waitFor(() => {
      expect(screen.getByText("部署 ZCenter 服务")).toBeTruthy();
    });
    expect(setSearchParams).toHaveBeenCalledWith(expect.any(URLSearchParams), {
      replace: true,
    });
  });

  it("maps the backend upload stage to user-facing text", async () => {
    vi.mocked(useSearchParams).mockReturnValue([
      new URLSearchParams("service=ZCenter"),
      setSearchParams,
    ] as never);
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "uploading",
            healthStatus: "Unknown",
            currentStage: "ImportImage",
            progress: 48,
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);

    render(<AllPlatformServicesPage />, { wrapper });

    await waitFor(() => {
      expect(screen.getByText("正在准备服务镜像")).toBeTruthy();
    });
    expect(screen.queryByText("ImportImage")).toBeNull();
  });

  it("opens the progress drawer when the service is deploying", () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "deploying",
            healthStatus: "Unknown",
            packageUuid: "pkg-zcenter",
            progress: 36,
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "查看进度" }));

    expect(screen.getByText("部署 ZCenter 服务")).toBeTruthy();
    expect(screen.getAllByText("安装部署 ZCenter 服务").length).toBeGreaterThan(
      1,
    );
    expect(screen.getAllByText("部署中").length).toBeGreaterThan(0);
  });

  it("polls platform services while a service is busy", async () => {
    const startPolling = vi.fn();
    const stopPolling = vi.fn();
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "deploying",
            healthStatus: "Unknown",
            packageUuid: "pkg-zcenter",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
          },
        ],
      },
      loading: false,
      refetch,
      startPolling,
      stopPolling,
    } as never);

    const { unmount } = render(<AllPlatformServicesPage />, { wrapper });

    await waitFor(() => {
      expect(startPolling).toHaveBeenCalledWith(3000);
    });
    unmount();
    expect(stopPolling).toHaveBeenCalled();
  });

  it("keeps upload progress visible when the post-submit query still returns no package", async () => {
    const initialService = {
      serviceType: "ZCenter",
      name: "ZCenter Service",
      description: "ZCenter service",
      status: "not-installed",
      healthStatus: "Unknown",
      entryPath:
        "/virtualization-platform-service/all-services?service=ZCenter",
      overviewPath: "/virtualization-platform-service/zcenter-service",
    };
    refetch.mockResolvedValue({
      data: { platformServices: [initialService] },
    });
    doAction.mockResolvedValue({
      data: {
        uploadPlatformServicePackage: { actionId: "action-upload" },
      },
    });

    render(<AllPlatformServicesPage />, { wrapper });
    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去上传" }));
    fireEvent.change(getUploadUrlInput(), {
      target: {
        value: "https://downloads.example.local/zcenter-service.qcow2",
      },
    });
    selectUploadBackupStorage();
    clickUploadPackageSubmit();

    await waitFor(() => {
      expect(refetch).toHaveBeenCalled();
      expect(screen.queryByRole("button", { name: "上传" })).toBeNull();
    });
    expect(screen.getByRole("button", { name: "查看进度" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "去上传" })).toBeNull();
  });

  it("accepts an undeployed package from page polling only after upload created the package", async () => {
    const startPolling = vi.fn();
    const stopPolling = vi.fn();
    let platformServices: PlatformServiceCardState[] = [
      {
        serviceType: "ZCenter",
        name: "ZCenter Service",
        description: "ZCenter service",
        status: "not-installed",
        healthStatus: "Unknown",
        entryPath:
          "/virtualization-platform-service/all-services?service=ZCenter",
        overviewPath: "/virtualization-platform-service/zcenter-service",
      },
    ];
    vi.mocked(useQuery).mockImplementation(
      () =>
        ({
          data: { platformServices },
          loading: false,
          refetch,
          startPolling,
          stopPolling,
        }) as never,
    );
    refetch.mockResolvedValue({
      data: {
        platformServices: [
          {
            ...platformServices[0],
            status: "uploading",
          },
        ],
      },
    });
    doAction.mockResolvedValue({
      data: {
        uploadPlatformServicePackage: {
          actionId: "action-upload",
        },
      },
    });

    const { rerender } = render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去上传" }));
    fireEvent.change(getUploadUrlInput(), {
      target: {
        value: "https://downloads.example.local/zcenter-service.qcow2",
      },
    });
    selectUploadBackupStorage();
    clickUploadPackageSubmit();

    await waitFor(() => {
      expect(startPolling).toHaveBeenCalledWith(3000);
      expect(screen.getAllByText("上传中").length).toBeGreaterThan(0);
    });

    platformServices = [
      {
        ...platformServices[0],
        status: "undeployed",
      },
    ];
    rerender(<AllPlatformServicesPage />);

    await waitFor(() => {
      expect(screen.getAllByText("上传中").length).toBeGreaterThan(0);
    });

    platformServices = [
      {
        ...platformServices[0],
        status: "undeployed",
        packageUuid: "pkg-zcenter",
      },
    ];
    rerender(<AllPlatformServicesPage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "重新上传" })).toBeTruthy();
    });
    expect(screen.getAllByRole("button", { name: "去部署" })).toHaveLength(2);
  });

  it("replaces optimistic deploying state with the polled deployed state", async () => {
    const startPolling = vi.fn();
    const stopPolling = vi.fn();
    let platformServices: PlatformServiceCardState[] = [
      {
        serviceType: "ZCenter",
        name: "ZCenter Service",
        description: "ZCenter service",
        status: "package-uploaded",
        healthStatus: "Unknown",
        entryPath:
          "/virtualization-platform-service/all-services?service=ZCenter",
        overviewPath: "/virtualization-platform-service/zcenter-service",
        packageUuid: "pkg-zcenter",
      },
    ];
    vi.mocked(useQuery).mockImplementation(
      () =>
        ({
          data: { platformServices },
          loading: false,
          refetch,
          startPolling,
          stopPolling,
        }) as never,
    );
    doAction.mockResolvedValue({
      data: {
        deployPlatformService: {
          actionId: "action-deploy",
        },
      },
    });

    const { rerender } = render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "选择运行位置" }));
    fireEvent.click(
      screen.getByRole("button", { name: "请选择或输入存储位置" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "请选择分布式端口组" }));
    clickDeploySubmit();

    await waitFor(() => {
      expect(screen.getAllByText("部署中").length).toBeGreaterThan(0);
    });

    platformServices = [
      {
        ...platformServices[0],
        status: "deployed",
        instanceUuid: "instance-zcenter",
        managementAddress: "https://zcenter.example.local",
      },
    ];
    rerender(<AllPlatformServicesPage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "查看概览" })).toBeTruthy();
    });
    expect(screen.queryByRole("button", { name: "去部署" })).toBeNull();
    expect(screen.getByText("部署完成")).toBeTruthy();
  });

  it("updates ZCenter deploy progress from polled platformServices instead of keeping stale package progress", async () => {
    const startPolling = vi.fn();
    const stopPolling = vi.fn();
    let platformServices: PlatformServiceCardState[] = [
      {
        serviceType: "ZCenter",
        name: "ZCenter Service",
        description: "ZCenter service",
        status: "package-uploaded",
        healthStatus: "Unknown",
        entryPath: "/virtualization-platform-service/all-services?service=ZCenter",
        overviewPath: "/virtualization-platform-service/zcenter-service",
        packageUuid: "pkg-zcenter",
        packageName: "zcenter-service.qcow2",
        currentStage: "UploadFile",
        currentStep: "upload completed",
        progress: 100,
      },
    ];
    vi.mocked(useQuery).mockImplementation(
      () =>
        ({
          data: { platformServices },
          loading: false,
          refetch,
          startPolling,
          stopPolling,
        }) as never,
    );
    doAction.mockResolvedValue({
      data: {
        deployPlatformService: {
          actionId: "action-deploy-zcenter",
        },
      },
    });

    const { rerender } = render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "选择运行位置" }));
    fireEvent.click(
      screen.getByRole("button", { name: "请选择或输入存储位置" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "请选择分布式端口组" }));
    clickDeploySubmit();

    await waitFor(() => {
      expect(screen.getAllByText("部署中").length).toBeGreaterThan(0);
    });
    expect(screen.queryByText("100%")).toBeNull();

    platformServices = [
      {
        ...platformServices[0],
        status: "deploying",
        instanceUuid: "instance-zcenter",
        currentStage: "WaitSsh",
        currentStep: "wait service VM SSH ready",
        progress: 35,
      },
    ];
    rerender(<AllPlatformServicesPage />);

    await waitFor(() => {
      expect(screen.getByText("35%")).toBeTruthy();
    });
    expect(screen.queryByText("100%")).toBeNull();
  });

  it("keeps ZCenter deploying when action finish refetch is still package-uploaded", async () => {
    const startPolling = vi.fn();
    const stopPolling = vi.fn();
    const platformServices: PlatformServiceCardState[] = [
      {
        serviceType: "ZCenter",
        name: "ZCenter Service",
        description: "ZCenter service",
        status: "package-uploaded",
        healthStatus: "Unknown",
        entryPath: "/virtualization-platform-service/all-services?service=ZCenter",
        overviewPath: "/virtualization-platform-service/zcenter-service",
        packageUuid: "pkg-zcenter",
        packageName: "zcenter-service.qcow2",
      },
    ];
    vi.mocked(useQuery).mockReturnValue({
      data: { platformServices },
      loading: false,
      refetch,
      startPolling,
      stopPolling,
    } as never);
    refetch.mockResolvedValue({
      data: { platformServices },
    });
    doAction.mockImplementation((options) =>
      resolveAction(options, {
        data: {
          deployPlatformService: {
            actionId: "action-deploy-zcenter",
          },
        },
      }),
    );

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "选择运行位置" }));
    fireEvent.click(
      screen.getByRole("button", { name: "请选择或输入存储位置" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "请选择分布式端口组" }));
    clickDeploySubmit();

    await waitFor(() => {
      expect(screen.getAllByText("部署中").length).toBeGreaterThan(0);
    });
    expect(screen.queryByRole("button", { name: "重新上传" })).toBeNull();
  });

  it("shows deploy success when the drawer was closed before polling reaches deployed", async () => {
    const startPolling = vi.fn();
    const stopPolling = vi.fn();
    let platformServices: PlatformServiceCardState[] = [
      {
        serviceType: "ZCenter",
        name: "ZCenter Service",
        description: "ZCenter service",
        status: "package-uploaded",
        healthStatus: "Unknown",
        entryPath: "/virtualization-platform-service/all-services?service=ZCenter",
        overviewPath: "/virtualization-platform-service/zcenter-service",
        packageUuid: "pkg-zcenter",
        packageName: "zcenter-service.qcow2",
      },
    ];
    vi.mocked(useQuery).mockImplementation(
      () =>
        ({
          data: { platformServices },
          loading: false,
          refetch,
          startPolling,
          stopPolling,
        }) as never,
    );
    doAction.mockResolvedValue({
      data: {
        deployPlatformService: {
          actionId: "action-deploy-zcenter",
        },
      },
    });

    const { rerender } = render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "选择运行位置" }));
    fireEvent.click(
      screen.getByRole("button", { name: "请选择或输入存储位置" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "请选择分布式端口组" }));
    clickDeploySubmit();

    await waitFor(() => {
      expect(screen.getAllByText("部署中").length).toBeGreaterThan(0);
    });

    fireEvent.keyDown(screen.getByRole("dialog"), {
      code: "Escape",
      key: "Escape",
    });

    platformServices = [
      {
        ...platformServices[0],
        status: "deployed",
        healthStatus: "Healthy",
        instanceUuid: "instance-zcenter",
        currentStage: "Deployed",
        progress: 100,
        currentStep: "service deployed",
      },
    ];
    rerender(<AllPlatformServicesPage />);

    await waitFor(() => {
      expect(screen.getByText("部署完成")).toBeTruthy();
    });
  });

  it("ignores a hidden ZLR failure while ZCenter is deploying", async () => {
    const startPolling = vi.fn();
    const stopPolling = vi.fn();
    let platformServices: PlatformServiceCardState[] = [
      {
        serviceType: "ZLR",
        name: "ZLR Service",
        description: "ZLR service",
        status: "deploy-failed",
        healthStatus: "Unknown",
        entryPath:
          "/virtualization-platform-service/all-services?service=ZLR",
        overviewPath: "/virtualization-platform-service/zlr-service",
        packageUuid: "pkg-zlr",
        packageName: "zlr-service.qcow2",
        instanceUuid: "instance-zlr",
      },
      {
        serviceType: "ZCenter",
        name: "ZCenter Service",
        description: "ZCenter service",
        status: "package-uploaded",
        healthStatus: "Unknown",
        entryPath: "/virtualization-platform-service/all-services?service=ZCenter",
        overviewPath: "/virtualization-platform-service/zcenter-service",
        packageUuid: "pkg-zcenter",
        packageName: "zcenter-service.qcow2",
      },
    ];
    vi.mocked(useQuery).mockImplementation(
      () =>
        ({
          data: { platformServices },
          loading: false,
          refetch,
          startPolling,
          stopPolling,
        }) as never,
    );
    refetch.mockImplementation(() =>
      Promise.resolve({
        data: { platformServices },
      }),
    );
    doAction.mockImplementation((options) => {
      platformServices = [
        platformServices[0],
        {
          ...platformServices[1],
          status: "deploying",
          currentStage: "WaitSsh",
          currentStep: "wait service VM SSH ready",
          progress: 35,
        },
      ];

      return resolveAction(
        options,
        {
          data: {
            deployPlatformService: {
              actionId: "action-deploy-zcenter",
            },
          },
        },
        {
          success: 0,
          fail: 1,
        },
      );
    });

    const { rerender } = render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "选择运行位置" }));
    fireEvent.click(
      screen.getByRole("button", { name: "请选择或输入存储位置" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "请选择分布式端口组" }));
    clickDeploySubmit();
    rerender(<AllPlatformServicesPage />);

    await waitFor(() => {
      expect(screen.getByText("35%")).toBeTruthy();
    });
    expect(screen.queryByText("部署服务失败")).toBeNull();
  });

  it("shows the upload step when an undeployed service has no package", () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "not-installed",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "去部署" }));

    expect(screen.getByRole("button", { name: "去上传" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "重新上传" })).toBeNull();
  });

  it("clears the previous package before re-uploading from upload failure", async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "upload-failed",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-zcenter-failed",
            lastError: "uploading has been inactive more than 60 sec",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);
    doAction.mockImplementation((options) =>
      resolveAction(options, {
        data: {
          deletePlatformServicePackage: {
            actionId: "action-delete",
            platformService: null,
          },
        },
      }),
    );

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));

    expect(
      screen.getByText("uploading has been inactive more than 60 sec"),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "重新上传" }));

    expect(screen.getByText("重新上传 ZCenter 服务")).toBeTruthy();
    fireEvent.click(screen.getByTestId("delete-checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "继续" }));

    await waitFor(() => {
      expect(doAction).toHaveBeenCalledWith(
        expect.objectContaining({
          mutation: DELETE_PLATFORM_SERVICE_PACKAGE,
          payload: expect.objectContaining({
            serviceType: "ZCenter",
            packageUuid: "pkg-zcenter-failed",
          }),
        }),
      );
    });
    expect(screen.queryByRole("button", { name: "去上传" })).toBeNull();
  });

  it("does not offer a deployment action for a ZLR card returned by an older server", () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZLR",
            name: "ZLR Service",
            description: "ZLR service",
            status: "not-installed",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZLR",
            overviewPath: "/virtualization-platform-service/zlr-service",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);

    render(<AllPlatformServicesPage />, { wrapper });

    expect(screen.queryByRole("button", { name: "去部署" })).toBeNull();
    expect(screen.queryByText("ZLR 服务")).toBeNull();
  });

  it("shows the deploy step when an undeployed service still has a package", () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "undeployed",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-zcenter",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "去部署" }));

    expect(screen.getAllByRole("button", { name: "去部署" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "重新上传" })).toBeTruthy();
  });

  it("falls back to the upload step when package-uploaded has no package UUID", () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "package-uploaded",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));

    expect(screen.getByRole("button", { name: "去上传" })).toBeTruthy();
  });

  it("switches to deploy when upload polling returns undeployed with a package", async () => {
    refetch
      .mockResolvedValueOnce({
        data: {
          platformServices: [
            {
              serviceType: "ZCenter",
              status: "uploading",
              healthStatus: "Unknown",
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          platformServices: [
            {
              serviceType: "ZCenter",
              status: "undeployed",
              healthStatus: "Unknown",
              packageUuid: "pkg-zcenter",
            },
          ],
        },
      });
    doAction.mockResolvedValue({
      data: {
        uploadPlatformServicePackage: {
          actionId: "action-upload",
        },
      },
    });

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去上传" }));
    fireEvent.change(getUploadUrlInput(), {
      target: {
        value: "https://downloads.example.local/zcenter-service.qcow2",
      },
    });
    selectUploadBackupStorage();
    clickUploadPackageSubmit();

    await waitFor(() => {
      expect(refetch).toHaveBeenCalledTimes(2);
      expect(screen.getByRole("button", { name: "重新上传" })).toBeTruthy();
    });
    expect(screen.getAllByRole("button", { name: "去部署" })).toHaveLength(2);
  });

  it("submits URL upload through the platform-service action and switches the drawer to install", async () => {
    refetch.mockResolvedValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            status: "package-uploaded",
            healthStatus: "Unknown",
            packageUuid: "pkg-zcenter",
          },
        ],
      },
    });
    doAction.mockImplementation((options) =>
      resolveAction(options, {
        data: {
          uploadPlatformServicePackage: {
            actionId: "action-upload",
            platformService: {
              serviceType: "ZCenter",
              name: "ZCenter Service",
              description: "ZCenter service",
              status: "package-uploaded",
              healthStatus: "Unknown",
              entryPath:
                "/virtualization-platform-service/all-services?service=ZCenter",
              overviewPath: "/virtualization-platform-service/zcenter-service",
              packageUuid: "pkg-zcenter",
              packageName: "zcenter-service.qcow2",
            },
          },
        },
      }),
    );

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去上传" }));
    fireEvent.change(getUploadUrlInput(), {
      target: {
        value: "https://downloads.example.local/zcenter-service.qcow2",
      },
    });
    selectUploadBackupStorage();
    clickUploadPackageSubmit();

    await waitFor(() => {
      expect(doAction).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({
            backupStorageUuid: "bs-1",
            serviceType: "ZCenter",
            name: "zcenter-service.qcow2",
            url: "https://downloads.example.local/zcenter-service.qcow2",
          }),
        }),
      );
    });
    expect(screen.getByRole("button", { name: "去部署" })).toBeTruthy();
  });

  it("submits URL upload without selecting image storage", async () => {
    refetch.mockResolvedValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            status: "package-uploaded",
            healthStatus: "Unknown",
            packageUuid: "pkg-zcenter",
          },
        ],
      },
    });
    doAction.mockImplementation((options) =>
      resolveAction(options, {
        data: {
          uploadPlatformServicePackage: {
            actionId: "action-upload",
          },
        },
      }),
    );

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去上传" }));
    fireEvent.change(getUploadUrlInput(), {
      target: {
        value: "https://downloads.example.local/zcenter-service.qcow2",
      },
    });
    clickUploadPackageSubmit();

    await waitFor(() => {
      expect(doAction).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({
            serviceType: "ZCenter",
            name: "zcenter-service.qcow2",
            url: "https://downloads.example.local/zcenter-service.qcow2",
          }),
        }),
      );
    });
    expect(doAction).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.not.objectContaining({
          backupStorageUuid: expect.any(String),
        }),
      }),
    );
  });

  it("shows URL upload submit errors on the outer upload step", async () => {
    doAction.mockResolvedValue({
      errors: [
        {
          message:
            "platform service package for serviceType[ZCenter] already exists",
        },
      ],
      data: {
        uploadPlatformServicePackage: {
          actionId: "action-upload",
        },
      },
    });

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去上传" }));
    fireEvent.change(getUploadUrlInput(), {
      target: {
        value: "https://downloads.example.local/zcenter-service.qcow2",
      },
    });
    clickUploadPackageSubmit();

    await waitFor(() => {
      expect(
        screen.queryByText(
          "上传 ZCenter 服务安装包前，请预留足够的主机和镜像存储空间。",
        ),
      ).toBeNull();
    });
    expect(
      screen.getAllByText(
        "platform service package for serviceType[ZCenter] already exists",
      ).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it("shows the selected local package file name in the upload dialog", async () => {
    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去上传" }));
    fireEvent.click(screen.getByLabelText("本地上传"));

    let fileInput: HTMLInputElement | null = null;
    await waitFor(() => {
      fileInput =
        document.querySelector<HTMLInputElement>('input[type="file"]');
      expect(fileInput).toBeTruthy();
    });
    const file = new File(["test"], "zcenter-local.qcow2", {
      type: "application/octet-stream",
    });

    fireEvent.change(fileInput!, {
      target: {
        files: [file],
      },
    });

    await waitFor(() => {
      expect(screen.getByText("zcenter-local.qcow2")).toBeTruthy();
    });

    clickUploadPackageSubmit();

    await waitFor(() => {
      expect(submitUploadPackage).toHaveBeenCalledWith(
        expect.objectContaining({
          packageName: "zcenter-local.qcow2",
          serviceType: "ZCenter",
          uploadMethod: "local",
        }),
        file,
      );
    });
  });

  it("opens install form in a dialog and submits deploy action", async () => {
    window.localStorage.setItem("locale", "en-US");

    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "package-uploaded",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-zcenter",
            packageName: "zcenter-service.qcow2",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);
    refetch.mockResolvedValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "deployed",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-zcenter",
            instanceUuid: "instance-zcenter",
            instanceName: "ZCenter Service",
            managementAddress: "https://zcenter.example.local",
          },
        ],
      },
    });
    doAction.mockImplementation((options) =>
      resolveAction(options, {
        data: {
          deployPlatformService: {
            actionId: "action-deploy",
            platformService: {
              serviceType: "ZCenter",
              name: "ZCenter Service",
              description: "ZCenter service",
              status: "deploying",
              healthStatus: "Unknown",
              entryPath:
                "/virtualization-platform-service/all-services?service=ZCenter",
              overviewPath: "/virtualization-platform-service/zcenter-service",
              packageUuid: "pkg-zcenter",
            },
          },
        },
      }),
    );

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    expect(screen.getAllByText("部署 ZCenter 服务").length).toBeGreaterThan(1);
    expect(screen.getAllByText("安装部署 ZCenter 服务").length).toBeGreaterThan(
      0,
    );
    expect(
      screen.getAllByText("只需两步，快速安装部署ZCenter 服务"),
    ).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "隐藏指引" })).toHaveLength(1);
    const deployFormItems = [
      "服务名称",
      "运行位置",
      "CPU",
      "内存",
      "存储位置",
      "分布式端口组",
      "IPv4 地址",
    ].map((label) => screen.getByText(label));
    deployFormItems.slice(1).forEach((item, index) => {
      expect(
        deployFormItems[index].compareDocumentPosition(item) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
    expect(screen.getByTestId("modal-tree-select")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "选择运行位置" }));
    fireEvent.click(
      screen.getByRole("button", { name: "请选择或输入存储位置" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "请选择分布式端口组" }));
    clickDeploySubmit();

    await waitFor(() => {
      expect(doAction).toHaveBeenCalledWith(
        expect.objectContaining({
          mutation: DEPLOY_PLATFORM_SERVICE,
          payload: expect.objectContaining({
            serviceType: "ZCenter",
            packageUuid: "pkg-zcenter",
            clusterUuid: "cluster-1",
            hostUuid: "host-1",
            primaryStorageUuidForRootVolume: "ps-1",
            l3NetworkUuids: ["l3-1"],
            cpuNum: 8,
            memorySize: 16 * 1024 ** 3,
            allocatorStrategy: "LeastVmPreferredHostAllocatorStrategy",
            language: "en_US",
          }),
        }),
      );
    });
    await waitFor(() => {
      expect(refetch).toHaveBeenCalled();
    });
  });

  it("uses shared IPAM candidate input and submits the edited static IP", async () => {
    testControls.nextL3NetworkSelection = {
      enableIPAM: true,
      ipRanges: [
        {
          endIp: "192.168.0.254",
          ipRangeType: "Normal",
          ipVersion: 4,
          startIp: "192.168.0.2",
        },
      ],
      networkServices: [{ networkServiceType: "DHCP" }],
      uuid: "l3-ipam",
    };
    testControls.freeIpsByNetwork = {
      "l3-ipam": {
        ipv4List: ["192.168.0.10", "192.168.0.11"],
      },
    };
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "package-uploaded",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-zcenter",
            packageName: "zcenter-service.qcow2",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);
    doAction.mockResolvedValue({
      data: {
        deployPlatformService: {
          actionId: "action-deploy",
        },
      },
    });

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "选择运行位置" }));
    fireEvent.click(
      screen.getByRole("button", { name: "请选择或输入存储位置" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "请选择分布式端口组" }));

    await waitFor(() => {
      expect(testControls.freeIpQuery).toHaveBeenCalledWith({
        variables: {
          ipVersion: 4,
          l3NetworkUuid: "l3-ipam",
        },
      });
    });
    await waitFor(() => {
      expect(
        (
          screen.getByPlaceholderText(
            "有 DHCP 时可不填 IPv4 地址",
          ) as HTMLInputElement
        ).value,
      ).toBe("192.168.0.10");
    });
    expect(document.querySelector("datalist")).toBeNull();

    const ipInput = screen.getByPlaceholderText("有 DHCP 时可不填 IPv4 地址");
    fireEvent.focus(ipInput);
    expect(screen.getByText("192.168.0.11")).toBeTruthy();
    fireEvent.change(ipInput, {
      target: { value: "192.168.0.20" },
    });

    clickDeploySubmit();

    await waitFor(() => {
      expect(doAction).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({
            l3NetworkUuids: ["l3-ipam"],
            staticIp: "192.168.0.20",
          }),
        }),
      );
    });
  });

  it("shows and submits netmask and gateway when the selected distributed port group has no DHCP", async () => {
    testControls.nextL3NetworkSelection = {
      uuid: "l3-1",
      networkServices: [],
    };
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "package-uploaded",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-zcenter",
            packageName: "zcenter-service.qcow2",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);
    doAction.mockResolvedValue({
      data: {
        deployPlatformService: {
          actionId: "action-deploy",
        },
      },
    });

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "选择运行位置" }));
    fireEvent.click(
      screen.getByRole("button", { name: "请选择或输入存储位置" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "请选择分布式端口组" }));

    expect(screen.getByText("子网掩码")).toBeTruthy();
    expect(screen.getByText("IPv4 网关")).toBeTruthy();

    fireEvent.change(
      screen.getByPlaceholderText("有 DHCP 时可不填 IPv4 地址"),
      {
        target: { value: "192.168.0.10" },
      },
    );
    fireEvent.change(screen.getByPlaceholderText("请输入子网掩码"), {
      target: { value: "255.255.255.0" },
    });
    fireEvent.change(screen.getByPlaceholderText("请输入 IPv4 网关"), {
      target: { value: "192.168.0.1" },
    });

    clickDeploySubmit();

    await waitFor(() => {
      expect(doAction).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({
            gateway: "192.168.0.1",
            netmask: "255.255.255.0",
            staticIp: "192.168.0.10",
          }),
        }),
      );
    });
  });

  it("closes the deploy form after the deployment action is accepted", async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "package-uploaded",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-zcenter",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);
    doAction.mockResolvedValue({
      data: {
        deployPlatformService: {
          actionId: "action-deploy",
        },
      },
    });

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.change(screen.getByDisplayValue("ZCenter 服务"), {
      target: { value: "custom-zcenter" },
    });
    fireEvent.click(screen.getByRole("button", { name: "选择运行位置" }));
    fireEvent.click(
      screen.getByRole("button", { name: "请选择或输入存储位置" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "请选择分布式端口组" }));
    clickDeploySubmit();

    await waitFor(() => {
      expect(doAction).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(screen.queryByDisplayValue("custom-zcenter")).toBeNull();
    });
    expect(screen.getAllByText("部署中").length).toBeGreaterThan(0);
  });

  it("shows the async deploy failure reason on the deploy step panel", async () => {
    const service: PlatformServiceCardState = {
      serviceType: "ZCenter",
      name: "ZCenter Service",
      description: "ZCenter service",
      status: "package-uploaded",
      healthStatus: "Unknown",
      entryPath:
        "/virtualization-platform-service/all-services?service=ZCenter",
      overviewPath: "/virtualization-platform-service/zcenter-service",
      packageUuid: "pkg-zcenter",
    };
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [service],
      },
      loading: false,
      refetch,
    } as never);
    refetch.mockResolvedValue({
      data: {
        platformServices: [service],
      },
    });
    vi.mocked(doAction).mockImplementation((options) => {
      queueMicrotask(() => {
        options.onProgress?.({
          current: 1,
          error: {
            error: {
              details:
                "staticIp is not specified, L3 network[uuid:l3-1] has no available normal IPv4 range for automatic IP allocation",
            },
          },
        });
        options.onFinish?.({
          total: 1,
          current: 1,
          success: 0,
          suspended: 0,
          running: 0,
          fail: 1,
          exception: 0,
        });
      });

      return Promise.resolve({
        data: {
          deployPlatformService: {
            actionId: "action-deploy",
          },
        },
      });
    });

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "选择运行位置" }));
    fireEvent.click(
      screen.getByRole("button", { name: "请选择或输入存储位置" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "请选择分布式端口组" }));
    clickDeploySubmit();

    const deployError =
      "所选分布式端口组没有可自动分配的 IPv4 地址，请更换分布式端口组或填写 IPv4 地址。";
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: "部署 ZCenter 服务" }),
      ).toBeNull();
    });
    expect(screen.getAllByText(deployError).length).toBeGreaterThanOrEqual(1);
  });

  it("treats deployed refetch state as success even when the action finish reports failure", async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "package-uploaded",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-zcenter",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);
    refetch.mockResolvedValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "deployed",
            healthStatus: "Healthy",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-zcenter",
            instanceUuid: "instance-zcenter",
            currentStage: "Deployed",
            progress: 100,
            currentStep: "service deployed",
          },
        ],
      },
    });
    vi.mocked(doAction).mockImplementation((options) => {
      queueMicrotask(() => {
        options.onProgress?.({
          current: 1,
          error: {
            error: {
              details: "late action failure should not override deployed state",
            },
          },
        });
        options.onFinish?.({
          total: 1,
          current: 1,
          success: 0,
          suspended: 0,
          running: 0,
          fail: 1,
          exception: 0,
        });
      });

      return Promise.resolve({
        data: {
          deployPlatformService: {
            actionId: "action-deploy-zcenter",
          },
        },
      });
    });

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "选择运行位置" }));
    fireEvent.click(
      screen.getByRole("button", { name: "请选择或输入存储位置" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "请选择分布式端口组" }));
    clickDeploySubmit();

    await waitFor(() => {
      expect(screen.getByText("部署完成")).toBeTruthy();
    });
    expect(
      screen.queryByText(
        "late action failure should not override deployed state",
      ),
    ).toBeNull();
  });

  it("replaces local deploy failure with polled deployed state", async () => {
    let platformServices: PlatformServiceCardState[] = [
      {
        serviceType: "ZCenter",
        name: "ZCenter Service",
        description: "ZCenter service",
        status: "deploy-failed",
        healthStatus: "Unknown",
        entryPath: "/virtualization-platform-service/all-services?service=ZCenter",
        overviewPath: "/virtualization-platform-service/zcenter-service",
        packageUuid: "pkg-zcenter",
        instanceUuid: "instance-zcenter",
        lastError: "deploy failed",
      },
    ];
    vi.mocked(useQuery).mockImplementation(
      () =>
        ({
          data: { platformServices },
          loading: false,
          refetch,
          startPolling: vi.fn(),
          stopPolling: vi.fn(),
        }) as never,
    );

    const { rerender } = render(<AllPlatformServicesPage />, { wrapper });

    expect(screen.queryByText("deploy failed")).toBeNull();

    platformServices = [
      {
        ...platformServices[0],
        status: "deployed",
        healthStatus: "Healthy",
        lastError: undefined,
        currentStage: "Deployed",
        progress: 100,
        currentStep: "service deployed",
      },
    ];
    rerender(<AllPlatformServicesPage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "查看概览" })).toBeTruthy();
    });
    expect(screen.queryByText("deploy failed")).toBeNull();
  });

  it("shows deploy success when the action finish inventory is deployed before refetch catches up", async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "package-uploaded",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-zcenter",
            packageName: "zcenter-service.qcow2",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);
    refetch.mockResolvedValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "package-uploaded",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-zcenter",
          },
        ],
      },
    });
    doAction.mockImplementation((options) =>
      resolveAction(
        options,
        {
          data: {
            deployPlatformService: {
              actionId: "action-deploy",
            },
          },
        },
        {
          inventory: {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "deployed",
            healthStatus: "Healthy",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-zcenter",
            instanceUuid: "instance-zcenter",
            instanceName: "ZCenter Service",
            managementAddress: "172.0.0.1",
          },
        },
      ),
    );

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    fireEvent.click(screen.getByRole("button", { name: "选择运行位置" }));
    fireEvent.click(
      screen.getByRole("button", { name: "请选择或输入存储位置" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "请选择分布式端口组" }));
    clickDeploySubmit();

    await waitFor(() => {
      expect(screen.getByText("部署完成")).toBeTruthy();
    });
  });

  it("continues redeploy cleanup when the polled undeploy result is not-installed", async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "deploy-failed",
            healthStatus: "Unhealthy",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-zcenter",
            packageName: "zcenter-service.qcow2",
            instanceUuid: "instance-failed",
            instanceName: "ZCenter Service",
            lastError: "SSH port is not open",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);
    refetch.mockResolvedValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            status: "undeployed",
            healthStatus: "Unknown",
            packageUuid: "pkg-zcenter",
          },
        ],
      },
    });
    doAction.mockImplementation((options) =>
      resolveAction(options, {
        data: {
          undeployPlatformService: {
            actionId: "action-undeploy",
            platformService: {
              serviceType: "ZCenter",
              name: "ZCenter Service",
              description: "ZCenter service",
              status: "not-installed",
              healthStatus: "Unknown",
              entryPath:
                "/virtualization-platform-service/all-services?service=ZCenter",
              overviewPath: "/virtualization-platform-service/zcenter-service",
              packageUuid: "pkg-zcenter",
              packageName: "zcenter-service.qcow2",
            },
          },
        },
      }),
    );

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    expect(screen.getByText("SSH port is not open")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "去部署" }));
    expect(screen.getByText("重新部署 ZCenter 服务")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "清除并重新部署" }));

    await waitFor(() => {
      expect(doAction).toHaveBeenCalledWith(
        expect.objectContaining({
          mutation: UNDEPLOY_PLATFORM_SERVICE,
          payload: expect.objectContaining({
            serviceType: "ZCenter",
            instanceUuid: "instance-failed",
          }),
        }),
      );
    });
    await waitFor(() => {
      expect(screen.getAllByText("部署 ZCenter 服务").length).toBeGreaterThan(
        1,
      );
    });
  });

  it("confirms before clearing the previous package and re-uploading", async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "package-uploaded",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-existing",
            packageName: "zcenter-old.qcow2",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);
    refetch.mockResolvedValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "not-installed",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
          },
        ],
      },
    });
    doAction.mockImplementation((options) => {
      const { payload } = options;
      if (payload.operation === "delete-package") {
        return resolveAction(options, {
          data: {
            deletePlatformServicePackage: {
              actionId: "action-delete",
              platformService: null,
            },
          },
        });
      }

      return resolveAction(options, {
        data: {
          uploadPlatformServicePackage: {
            actionId: "action-upload",
            platformService: {
              serviceType: "ZCenter",
              name: "ZCenter Service",
              description: "ZCenter service",
              status: "package-uploaded",
              healthStatus: "Unknown",
              entryPath:
                "/virtualization-platform-service/all-services?service=ZCenter",
              overviewPath: "/virtualization-platform-service/zcenter-service",
              packageUuid: "pkg-new",
              packageName: "zcenter-new.qcow2",
            },
          },
        },
      });
    });

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "重新上传" }));
    expect(screen.getByText("重新上传 ZCenter 服务")).toBeTruthy();
    fireEvent.click(screen.getByTestId("delete-checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "继续" }));

    await waitFor(() => {
      expect(doAction).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          mutation: DELETE_PLATFORM_SERVICE_PACKAGE,
          payload: expect.objectContaining({
            serviceType: "ZCenter",
            packageUuid: "pkg-existing",
          }),
        }),
      );
    });

    fireEvent.change(getUploadUrlInput(), {
      target: {
        value: "https://downloads.example.local/zcenter-new.qcow2",
      },
    });
    selectUploadBackupStorage();
    clickUploadPackageSubmit();

    await waitFor(() => {
      expect(doAction).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          payload: expect.objectContaining({
            backupStorageUuid: "bs-1",
            serviceType: "ZCenter",
            name: "zcenter-new.qcow2",
            url: "https://downloads.example.local/zcenter-new.qcow2",
          }),
        }),
      );
    });
  });

  it("runs undeploy before deleting the package during re-upload", async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "deploy-failed",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-existing",
            packageName: "zcenter-old.qcow2",
            instanceUuid: "instance-1",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);
    refetch
      .mockResolvedValueOnce({
        data: {
          platformServices: [
            {
              serviceType: "ZCenter",
              status: "not-installed",
              healthStatus: "Unknown",
              packageUuid: "pkg-existing",
              instanceUuid: "instance-1",
            },
          ],
        },
      })
      .mockResolvedValue({
        data: {
          platformServices: [
            {
              serviceType: "ZCenter",
              status: "not-installed",
              healthStatus: "Unknown",
            },
          ],
        },
      });
    doAction.mockImplementation((options) => {
      const { payload } = options;
      if (payload.operation === "undeploy-service") {
        return resolveAction(options, {
          data: {
            undeployPlatformService: {
              actionId: "action-undeploy",
              platformService: {
                serviceType: "ZCenter",
                name: "ZCenter Service",
                description: "ZCenter service",
                status: "undeployed",
                healthStatus: "Unknown",
                entryPath:
                  "/virtualization-platform-service/all-services?service=ZCenter",
                overviewPath:
                  "/virtualization-platform-service/zcenter-service",
                packageUuid: "pkg-existing",
                packageName: "zcenter-old.qcow2",
                instanceUuid: "instance-1",
              },
            },
          },
        });
      }

      return resolveAction(options, {
        data: {
          deletePlatformServicePackage: {
            actionId: "action-delete",
            platformService: null,
          },
        },
      });
    });

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "重新上传" }));
    fireEvent.click(screen.getByTestId("delete-checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "继续" }));

    await waitFor(() => {
      expect(doAction).toHaveBeenCalledTimes(2);
      expect(doAction).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          mutation: UNDEPLOY_PLATFORM_SERVICE,
          payload: expect.objectContaining({
            serviceType: "ZCenter",
            instanceUuid: "instance-1",
          }),
        }),
      );
      expect(doAction).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          mutation: DELETE_PLATFORM_SERVICE_PACKAGE,
          payload: expect.objectContaining({
            serviceType: "ZCenter",
            packageUuid: "pkg-existing",
          }),
        }),
      );
    });
  });

  it("shows the cleanup error when undeploy fails during re-upload", async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServices: [
          {
            serviceType: "ZCenter",
            name: "ZCenter Service",
            description: "ZCenter service",
            status: "deploy-failed",
            healthStatus: "Unknown",
            entryPath:
              "/virtualization-platform-service/all-services?service=ZCenter",
            overviewPath: "/virtualization-platform-service/zcenter-service",
            packageUuid: "pkg-existing",
            packageName: "zcenter-old.qcow2",
            instanceUuid: "instance-1",
            lastError:
              "platform service package is still used by instance, undeploy it before deleting package",
          },
        ],
      },
      loading: false,
      refetch,
    } as never);
    doAction.mockResolvedValue({
      errors: [
        {
          message: "instance is busy, try undeploy later",
        },
      ],
      data: {
        undeployPlatformService: {
          actionId: "action-undeploy",
          platformService: null,
        },
      },
    });

    render(<AllPlatformServicesPage />, { wrapper });

    fireEvent.click(screen.getByRole("button", { name: "继续部署" }));
    fireEvent.click(screen.getByRole("button", { name: "重新上传" }));
    fireEvent.click(screen.getByTestId("delete-checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "继续" }));

    await waitFor(() => {
      expect(screen.queryByText("重新上传 ZCenter 服务")).toBeNull();
    });
    expect(
      screen.getAllByText("instance is busy, try undeploy later").length,
    ).toBeGreaterThanOrEqual(1);
    expect(doAction).toHaveBeenCalledTimes(1);
  });
});
