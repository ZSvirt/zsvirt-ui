import type { IntlShape } from "react-intl";

import type { InstallationStepStatus } from "../shared/installation-flow";
import type {
  PlatformServiceCardState,
  PlatformServiceCardStatus,
} from "./types";

export type DeploymentStep = "upload" | "deploy";

export type PlatformServiceOperation =
  | "upload-package"
  | "deploy-service"
  | "undeploy-service"
  | "delete-package";

export interface ActionMutationResult<TData> {
  data?: TData;
  errors?: Array<{
    message?: string;
  }>;
}

interface PlatformServicesRefetchResult {
  data?: {
    platformServices?: PlatformServiceCardState[];
  };
}

export function isBusy(status: PlatformServiceCardStatus): boolean {
  return ["uploading", "deploying", "undeploying"].includes(status);
}

function isUploadComplete(status: PlatformServiceCardStatus): boolean {
  return [
    "package-uploaded",
    "deploying",
    "deployed",
    "deploy-failed",
    "undeploying",
    "undeployed",
  ].includes(status);
}

export function getCurrentStep(
  service: PlatformServiceCardState,
): DeploymentStep {
  return isUploadComplete(service.status) && Boolean(service.packageUuid)
    ? "deploy"
    : "upload";
}

export function getRefetchedPlatformService(
  result: unknown,
  serviceType: PlatformServiceCardState["serviceType"],
): PlatformServiceCardState | undefined {
  const maybeResult = result as PlatformServicesRefetchResult | undefined;
  return maybeResult?.data?.platformServices?.find(
    (item) => item.serviceType === serviceType,
  );
}

function parseActionInventory(inventory: unknown): unknown {
  if (typeof inventory !== "string") {
    return inventory;
  }

  try {
    return JSON.parse(inventory);
  } catch {
    return undefined;
  }
}

export function getActionInventoryPlatformService(
  result: unknown,
  serviceType: PlatformServiceCardState["serviceType"],
): PlatformServiceCardState | undefined {
  const inventory = parseActionInventory(
    (result as { inventory?: unknown } | undefined)?.inventory,
  );
  if (!inventory || typeof inventory !== "object") {
    return undefined;
  }

  const service = inventory as Partial<PlatformServiceCardState>;
  if (service.serviceType !== serviceType || !service.status) {
    return undefined;
  }

  return service as PlatformServiceCardState;
}

export function getMutationErrorMessage(result: unknown): string | undefined {
  if (!result || typeof result !== "object") {
    return undefined;
  }

  const errors = (result as ActionMutationResult<unknown>).errors;
  const firstMessage = errors?.find((item) => item?.message)?.message;
  return typeof firstMessage === "string" && firstMessage.length
    ? firstMessage
    : undefined;
}

export function getDeploymentStageMessage(
  stage: string | undefined,
  intl: IntlShape,
): string | undefined {
  switch (stage) {
    case "UploadFile":
      return intl.formatMessage({
        id: "platformService.stage.uploadFile",
        defaultMessage: "正在上传服务安装包",
      });
    case "ImportImage":
      return intl.formatMessage({
        id: "platformService.stage.importImage",
        defaultMessage: "正在准备服务镜像",
      });
    case "Uploaded":
      return intl.formatMessage({
        id: "platformService.stage.uploaded",
        defaultMessage: "服务安装包已准备完成",
      });
    case "UploadFailed":
      return intl.formatMessage({
        id: "platformService.stage.uploadFailed",
        defaultMessage: "服务安装包上传失败",
      });
    default:
      return undefined;
  }
}

export function getStepTitle(
  step: DeploymentStep,
  serviceName: string,
  intl: IntlShape,
): string {
  return step === "upload"
    ? intl.formatMessage(
        {
          id: "platformService.deploymentDrawer.uploadTitle",
          defaultMessage: "上传 {serviceName} 安装包",
        },
        { serviceName },
      )
    : intl.formatMessage(
        {
          id: "platformService.deploymentDrawer.deployTitle",
          defaultMessage: "安装部署 {serviceName}",
        },
        { serviceName },
      );
}

export function getStepDescription(
  step: DeploymentStep,
  serviceName: string,
  intl: IntlShape,
): string {
  return step === "upload"
    ? intl.formatMessage(
        {
          id: "platformService.deploymentDrawer.uploadDescription",
          defaultMessage: "上传 {serviceName} 安装包并完成服务镜像准备。",
        },
        { serviceName },
      )
    : intl.formatMessage(
        {
          id: "platformService.deploymentDrawer.deployDescription",
          defaultMessage:
            "根据业务需求选择单节点或三节点 HA 模式，并配置运行位置、网络、IP 地址及节点规格。",
        },
        { serviceName },
      );
}

export function getPrimaryActionLabel(
  step: DeploymentStep,
  intl: IntlShape,
): string {
  return step === "upload"
    ? intl.formatMessage({
        id: "platformService.action.uploadPackage",
        defaultMessage: "去上传",
      })
    : intl.formatMessage({
        id: "platformService.action.deployService",
        defaultMessage: "去部署",
      });
}

export function getCurrentStepStatus(
  step: DeploymentStep,
  service: PlatformServiceCardState,
): InstallationStepStatus {
  if (step === "upload" && service.status === "upload-failed") {
    return "error";
  }

  if (step === "deploy" && service.status === "deploy-failed") {
    return "error";
  }

  return "current";
}

export function getOperationName(
  operation: PlatformServiceOperation,
  intl: IntlShape,
): string {
  switch (operation) {
    case "upload-package":
      return intl.formatMessage({
        id: "platformService.operation.uploadPackage",
        defaultMessage: "上传安装包",
      });
    case "deploy-service":
      return intl.formatMessage({
        id: "platformService.operation.deployService",
        defaultMessage: "部署服务",
      });
    case "undeploy-service":
      return intl.formatMessage({
        id: "platformService.operation.undeployService",
        defaultMessage: "卸载服务",
      });
    case "delete-package":
      return intl.formatMessage({
        id: "platformService.operation.deletePackage",
        defaultMessage: "删除安装包",
      });
  }
}
