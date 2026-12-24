import { isValidNetMask } from "@zstack/zsphere-utils";
import type { IntlShape } from "react-intl";
import { z } from "zod";

import type { ServicePackageUploadMethod } from "../shared/service-package-upload";
import type { PlatformServiceCardState } from "./types";

export const DIALOG_LABEL_CLASS = "w-40 min-w-40";
export const DIALOG_FIELD_SIZE_CLASS = "w-[320px]";
export const PLATFORM_PACKAGE_ACCEPT_EXTENSIONS = [".qcow2"];
export const PLATFORM_PACKAGE_ACCEPT =
  PLATFORM_PACKAGE_ACCEPT_EXTENSIONS.join(",");

export interface UploadPackageFormValues {
  uploadMethod: ServicePackageUploadMethod;
  backupStorage?: ResourceSelection[];
  backupStorageUuid?: string;
  url?: string;
  localFileName?: string;
  packageName?: string;
}

export interface ResourceSelection {
  name?: string;
  uuid: string;
  zoneUuid?: string;
}

export interface PlatformServiceNetworkService {
  networkServiceType?: string;
}

export interface PlatformServiceIpRange {
  endIp?: string;
  ipRangeType?: string;
  ipVersion?: number;
  startIp?: string;
}

export interface PlatformServiceL3NetworkSelection extends ResourceSelection {
  enableIPAM?: boolean;
  ipRanges?: PlatformServiceIpRange[];
  networkServices?: PlatformServiceNetworkService[];
}

export interface PlatformServiceClusterSelection extends ResourceSelection {
  __typename?: "Cluster";
  hostNum?: number;
  state?: string;
}

export interface PlatformServiceHostSelection extends ResourceSelection {
  __typename?: "HostVO";
  cluster?: PlatformServiceClusterSelection;
  clusterUuid?: string;
  state?: string;
  status?: string;
}

export interface PlatformServiceClusterHostQueryData {
  clusterList?: {
    list?: PlatformServiceClusterSelection[];
  };
  hostList?: {
    list?: PlatformServiceHostSelection[];
  };
}

export interface PlatformServiceClusterHostTreeNode {
  attr: PlatformServiceClusterSelection | PlatformServiceHostSelection;
  children?: PlatformServiceClusterHostTreeNode[];
  icon?: string;
  isLeaf?: boolean;
  key: string;
  name: string;
  parentUuid?: string;
  selectable?: boolean;
  title: string;
  type: "cluster" | "host";
  uuid: string;
  value: string;
}

export interface DeployServiceFormValues {
  name: string;
  host: PlatformServiceHostSelection[];
  primaryStorage: ResourceSelection[];
  l3Networks: PlatformServiceL3NetworkSelection[];
  cpuNum: string;
  memoryGiB: {
    number: string | number;
    unit: "GB";
  };
  ipAddress?: string;
  netmask?: string;
  gateway?: string;
}

const DEFAULT_DEPLOY_RESOURCE: Record<
  PlatformServiceCardState["serviceType"],
  { cpuNum: string; memoryGiB: string }
> = {
  ZCenter: {
    cpuNum: "8",
    memoryGiB: "16",
  },
  ZLR: {
    cpuNum: "8",
    memoryGiB: "16",
  },
};

function getRequiredMessage(intl: IntlShape): string {
  return intl.formatMessage({
    id: "platformService.validation.required",
    defaultMessage: "输入内容不能为空。",
  });
}

function getPositiveIntegerMessage(intl: IntlShape): string {
  return intl.formatMessage({
    id: "platformService.validation.positiveInteger",
    defaultMessage: "请输入正整数。",
  });
}

function requiredString(message: string) {
  return z.string().trim().min(1, message);
}

function positiveIntegerString(message: string) {
  return requiredString(message)
    .regex(/^\d+$/, message)
    .refine((value) => Number(value) > 0, message);
}

function positiveIntegerInputValue(message: string) {
  return z.union([z.string(), z.number()]).refine((value) => {
    const normalizedValue = String(value).trim();
    return /^\d+$/.test(normalizedValue) && Number(normalizedValue) > 0;
  }, message);
}

function isValidIpv4(value: string): boolean {
  const parts = value.trim().split(".");
  return (
    parts.length === 4 &&
    parts.every((part) => {
      if (!/^\d+$/.test(part)) {
        return false;
      }
      if (part.length > 1 && part.startsWith("0")) {
        return false;
      }
      const numberValue = Number(part);
      return (
        Number.isInteger(numberValue) && numberValue >= 0 && numberValue <= 255
      );
    })
  );
}

function ipv4ToNumber(value: string): number {
  return value
    .split(".")
    .map((part) => Number(part))
    .reduce((total, part) => total * 256 + part, 0);
}

export function isDhcpEnabled(
  network?: PlatformServiceL3NetworkSelection,
): boolean {
  return Boolean(
    network?.networkServices?.some(
      (service) => service.networkServiceType === "DHCP",
    ),
  );
}

function isInNormalIpv4Range(
  ipAddress: string,
  network?: PlatformServiceL3NetworkSelection,
): boolean {
  const normalIpv4Ranges =
    network?.ipRanges?.filter(
      (range) =>
        range.ipVersion === 4 &&
        range.ipRangeType === "Normal" &&
        range.startIp &&
        range.endIp &&
        isValidIpv4(range.startIp) &&
        isValidIpv4(range.endIp),
    ) ?? [];

  if (!normalIpv4Ranges.length) {
    return true;
  }

  const ipNumber = ipv4ToNumber(ipAddress);
  return normalIpv4Ranges.some((range) => {
    const start = ipv4ToNumber(range.startIp!);
    const end = ipv4ToNumber(range.endIp!);
    return ipNumber >= start && ipNumber <= end;
  });
}

export function getHostClusterUuid(
  host?: PlatformServiceHostSelection,
): string | undefined {
  return host?.cluster?.uuid ?? host?.clusterUuid;
}

export function getHostZoneUuid(
  host?: PlatformServiceHostSelection,
): string | undefined {
  return host?.zoneUuid ?? host?.cluster?.zoneUuid;
}

export function buildPlatformServiceClusterHostTree(
  clusters: PlatformServiceClusterSelection[] = [],
  hosts: PlatformServiceHostSelection[] = [],
): PlatformServiceClusterHostTreeNode[] {
  const clusterMap = new Map<string, PlatformServiceClusterSelection>();

  clusters.forEach((cluster) => {
    clusterMap.set(cluster.uuid, cluster);
  });

  hosts.forEach((host) => {
    const cluster = host.cluster;
    if (cluster?.uuid && !clusterMap.has(cluster.uuid)) {
      clusterMap.set(cluster.uuid, cluster);
    }
  });

  const hostsByClusterUuid = new Map<string, PlatformServiceHostSelection[]>();
  hosts.forEach((host) => {
    const clusterUuid = getHostClusterUuid(host);
    const cluster = clusterUuid ? clusterMap.get(clusterUuid) : undefined;

    if (!clusterUuid || !cluster) {
      return;
    }

    const enrichedHost: PlatformServiceHostSelection = {
      ...host,
      cluster,
      clusterUuid,
      zoneUuid: host.zoneUuid ?? cluster.zoneUuid,
    };
    const clusterHosts = hostsByClusterUuid.get(clusterUuid) ?? [];
    clusterHosts.push(enrichedHost);
    hostsByClusterUuid.set(clusterUuid, clusterHosts);
  });

  const treeNodes: Array<PlatformServiceClusterHostTreeNode | null> =
    Array.from(clusterMap.values()).map((cluster) => {
      const clusterHosts = hostsByClusterUuid.get(cluster.uuid) ?? [];

      if (!clusterHosts.length) {
        return null;
      }

      return {
        attr: cluster,
        children: clusterHosts.map((host) => ({
          attr: host,
          icon: "disk-2",
          isLeaf: true,
          key: host.uuid,
          name: host.name ?? host.uuid,
          parentUuid: cluster.uuid,
          title: host.name ?? host.uuid,
          type: "host",
          uuid: host.uuid,
          value: host.name ?? host.uuid,
        })),
        icon: "server-1",
        key: cluster.uuid,
        name: cluster.name ?? cluster.uuid,
        parentUuid: "",
        selectable: false,
        title: cluster.name ?? cluster.uuid,
        type: "cluster",
        uuid: cluster.uuid,
        value: cluster.name ?? cluster.uuid,
      } satisfies PlatformServiceClusterHostTreeNode;
    });

  return treeNodes.filter(
    (item): item is PlatformServiceClusterHostTreeNode => item !== null,
  );
}

export function createUploadSchema(intl: IntlShape) {
  const requiredMessage = getRequiredMessage(intl);

  return z
    .object({
      uploadMethod: z.union([z.literal("url"), z.literal("local")]),
      backupStorage: z
        .array(
          z.object({ uuid: requiredString(requiredMessage) }).passthrough(),
        )
        .optional(),
      backupStorageUuid: z.string().optional(),
      url: z.string().optional(),
      localFileName: z.string().optional(),
    })
    .superRefine((values, ctx) => {
      if (values.uploadMethod === "url" && !values.url?.trim().length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: requiredMessage,
          path: ["url"],
        });
      } else if (values.uploadMethod === "url") {
        try {
          const url = new URL(values.url!);
          if (
            !["http:", "https:"].includes(url.protocol) ||
            !url.pathname.toLowerCase().endsWith(".qcow2")
          ) {
            throw new Error("invalid package URL");
          }
        } catch {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: intl.formatMessage({
              id: "platformService.validation.packageUrl",
              defaultMessage: "请输入以 .qcow2 结尾的有效 http(s) URL。",
            }),
            path: ["url"],
          });
        }
      }
      if (
        values.uploadMethod === "local" &&
        !values.localFileName?.trim().length
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: requiredMessage,
          path: ["localFileName"],
        });
      } else if (
        values.uploadMethod === "local" &&
        !values.localFileName?.toLowerCase().endsWith(".qcow2")
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: intl.formatMessage({
            id: "platformService.validation.packageFile",
            defaultMessage: "请选择 .qcow2 安装包。",
          }),
          path: ["localFileName"],
        });
      }
    });
}

export function createDeploySchema(intl: IntlShape) {
  const requiredMessage = getRequiredMessage(intl);
  const positiveIntegerMessage = getPositiveIntegerMessage(intl);
  const invalidIpv4Message = intl.formatMessage({
    id: "platformService.validation.ipv4",
    defaultMessage: "请输入正确的 IPv4 地址。",
  });
  const ipv4RangeMessage = intl.formatMessage({
    id: "platformService.validation.ipv4Range",
    defaultMessage: "IPv4 地址不在所选分布式端口组的网络段内。",
  });
  const invalidNetmaskMessage = intl.formatMessage({
    id: "platformService.validation.netmask",
    defaultMessage: "请输入正确的子网掩码。",
  });
  const invalidGatewayMessage = intl.formatMessage({
    id: "platformService.validation.gateway",
    defaultMessage: "请输入正确的 IPv4 网关。",
  });

  return z
    .object({
      name: requiredString(requiredMessage),
      host: z
        .array(
          z
            .object({
              cluster: z
                .object({
                  uuid: requiredString(requiredMessage),
                })
                .passthrough()
                .optional(),
              clusterUuid: z.string().optional(),
              uuid: requiredString(requiredMessage),
            })
            .passthrough(),
        )
        .min(1, requiredMessage)
        .refine((value) => Boolean(getHostClusterUuid(value[0])), {
          message: requiredMessage,
        }),
      primaryStorage: z
        .array(
          z.object({ uuid: requiredString(requiredMessage) }).passthrough(),
        )
        .min(1, requiredMessage),
      l3Networks: z
        .array(
          z.object({ uuid: requiredString(requiredMessage) }).passthrough(),
        )
        .min(1, requiredMessage),
      cpuNum: positiveIntegerString(positiveIntegerMessage),
      memoryGiB: z.object({
        number: positiveIntegerInputValue(positiveIntegerMessage),
        unit: z.literal("GB"),
      }),
      ipAddress: z.string().optional(),
      netmask: z.string().optional(),
      gateway: z.string().optional(),
    })
    .superRefine((value, ctx) => {
      const selectedNetwork = value.l3Networks[0] as
        | PlatformServiceL3NetworkSelection
        | undefined;
      const ipAddress = value.ipAddress?.trim();
      const netmask = value.netmask?.trim();
      const gateway = value.gateway?.trim();
      const requireManualIpv4 = Boolean(
        selectedNetwork?.uuid && !isDhcpEnabled(selectedNetwork),
      );

      if (requireManualIpv4 && !ipAddress) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: requiredMessage,
          path: ["ipAddress"],
        });
      }

      if (requireManualIpv4 && !netmask) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: requiredMessage,
          path: ["netmask"],
        });
      } else if (netmask && !isValidNetMask(netmask)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: invalidNetmaskMessage,
          path: ["netmask"],
        });
      }

      if (requireManualIpv4 && !gateway) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: requiredMessage,
          path: ["gateway"],
        });
      } else if (gateway && !isValidIpv4(gateway)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: invalidGatewayMessage,
          path: ["gateway"],
        });
      }

      if (!ipAddress) {
        return;
      }

      if (!isValidIpv4(ipAddress)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: invalidIpv4Message,
          path: ["ipAddress"],
        });
        return;
      }

      if (!isInNormalIpv4Range(ipAddress, selectedNetwork)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: ipv4RangeMessage,
          path: ["ipAddress"],
        });
      }
    });
}

export function getDefaultDeployValues(
  service: PlatformServiceCardState,
  serviceName?: string,
): DeployServiceFormValues {
  const defaultResource = DEFAULT_DEPLOY_RESOURCE[service.serviceType];

  return {
    name: service.instanceName ?? serviceName ?? service.serviceType,
    host: [],
    primaryStorage: [],
    l3Networks: [],
    cpuNum: defaultResource.cpuNum,
    memoryGiB: {
      number: defaultResource.memoryGiB,
      unit: "GB",
    },
    ipAddress: "",
    netmask: "",
    gateway: "",
  };
}

function getDefaultPackageName(service: PlatformServiceCardState): string {
  return (
    service.packageName ??
    `${service.serviceType === "ZCenter" ? "zcenter" : "zlr"}-service.qcow2`
  );
}

function getFileNameFromUrl(url?: string): string | undefined {
  const trimmedUrl = url?.trim();
  if (!trimmedUrl) {
    return undefined;
  }
  const path = trimmedUrl.split("?")[0]?.split("#")[0];
  return path?.split("/").filter(Boolean).pop();
}

export function getNonEmptyText(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function getUploadPackageName(
  service: PlatformServiceCardState,
  values: UploadPackageFormValues,
): string {
  return (
    getNonEmptyText(values.localFileName) ??
    getFileNameFromUrl(values.url) ??
    getDefaultPackageName(service)
  );
}
