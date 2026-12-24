import type {
  PlatformServiceCardState,
  PlatformServiceType,
  PlatformServiceCardViewModel,
} from "./types";

const BUSY_STATUSES = new Set<PlatformServiceCardState["status"]>([
  "uploading",
  "deploying",
  "undeploying",
]);

function getUnifiedDeploymentPath(serviceType: PlatformServiceType): string {
  return `/virtualization-platform-service/all-services?service=${serviceType}`;
}

export function buildServiceCardViewModel(
  service: PlatformServiceCardState,
): PlatformServiceCardViewModel {
  const busy = BUSY_STATUSES.has(service.status);

  if (busy) {
    return {
      ...service,
      actionKey: "view-progress",
      busy,
      targetPath: getUnifiedDeploymentPath(service.serviceType),
    };
  }

  if (service.status === "deployed") {
    return {
      ...service,
      actionKey: "open-overview",
      busy,
      targetPath: service.overviewPath,
    };
  }

  return {
    ...service,
    actionKey:
      service.status === "not-installed" || service.status === "undeployed"
        ? "start-onboarding"
        : "continue-onboarding",
    busy,
    targetPath: getUnifiedDeploymentPath(service.serviceType),
  };
}
