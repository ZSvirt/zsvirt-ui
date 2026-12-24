import type { IconName } from "@zstack/icon";
import type { IntlShape } from "react-intl";

import type { PlatformServiceType } from "./types";

export interface PlatformServiceDefinition {
  serviceType: PlatformServiceType;
  icon: IconName;
}

export const PLATFORM_SERVICE_DEFINITIONS: Record<
  PlatformServiceType,
  PlatformServiceDefinition
> = {
  ZCenter: {
    serviceType: "ZCenter",
    icon: "layers",
  },
  ZLR: {
    serviceType: "ZLR",
    icon: "shield",
  },
};

export function getPlatformServiceDefinition(
  serviceType: PlatformServiceType,
): PlatformServiceDefinition {
  return PLATFORM_SERVICE_DEFINITIONS[serviceType];
}

export function formatPlatformServiceTitle(
  serviceType: PlatformServiceType,
  intl: IntlShape,
): string {
  switch (serviceType) {
    case "ZCenter":
      return intl.formatMessage({
        id: "platformService.card.zcenter.title",
        defaultMessage: "ZCenter 服务",
      });
    case "ZLR":
      return intl.formatMessage({
        id: "platformService.card.zlr.title",
        defaultMessage: "ZLR 服务",
      });
  }
  return serviceType;
}

export function formatPlatformServiceDescription(
  serviceType: PlatformServiceType,
  intl: IntlShape,
): string {
  switch (serviceType) {
    case "ZCenter":
      return intl.formatMessage({
        id: "platformService.card.zcenter.description",
        defaultMessage:
          "通过安装包部署 ZCenter 服务，统一管理授权池、服务接入与高可用状态，为多集群平台提供集中运维与持续运营入口。",
      });
    case "ZLR":
      return intl.formatMessage({
        id: "platformService.card.zlr.description",
        defaultMessage:
          "部署灾备与业务连续性服务，承接跨站点复制、故障切换、灾备演练和应用一致性恢复能力。",
      });
  }
  return "";
}

export function formatPlatformServiceDeploymentMode(
  serviceType: PlatformServiceType,
  intl: IntlShape,
): string {
  switch (serviceType) {
    case "ZCenter":
      return intl.formatMessage({
        id: "platformService.card.zcenter.deploymentMode",
        defaultMessage: "虚拟机部署",
      });
    case "ZLR":
      return intl.formatMessage({
        id: "platformService.card.zlr.deploymentMode",
        defaultMessage: "虚拟机部署",
      });
  }
  return "";
}

export function formatPlatformServiceBestPractice(
  serviceType: PlatformServiceType,
  intl: IntlShape,
): string {
  switch (serviceType) {
    case "ZCenter":
      return intl.formatMessage({
        id: "platformService.card.zcenter.bestPractice",
        defaultMessage: "8C 16G",
      });
    case "ZLR":
      return intl.formatMessage({
        id: "platformService.card.zlr.bestPractice",
        defaultMessage: "8C 16G",
      });
  }
  return "";
}
