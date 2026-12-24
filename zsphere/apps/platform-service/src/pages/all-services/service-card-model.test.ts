import { createIntl } from "react-intl";
import { describe, expect, it } from "vitest";

import { buildServiceCardViewModel } from "./service-card-model";
import {
  PLATFORM_SERVICE_DEFINITIONS,
  formatPlatformServiceBestPractice,
  formatPlatformServiceDeploymentMode,
  formatPlatformServiceTitle,
  getPlatformServiceDefinition,
} from "./service-display-config";
import type { PlatformServiceCardState } from "./types";

function createService(
  overrides: Partial<PlatformServiceCardState>,
): PlatformServiceCardState {
  return {
    serviceType: "ZLR",
    name: "ZLR Service",
    description: "Business continuity and disaster recovery service.",
    status: "not-installed",
    healthStatus: "Unknown",
    entryPath: "/virtualization-platform-service/all-services?service=ZLR",
    overviewPath: "/virtualization-platform-service/zlr-service",
    ...overrides,
  };
}

describe("platform service card view model", () => {
  it("routes undeployed services to the unified all services drawer entry", () => {
    expect(
      buildServiceCardViewModel(createService({ status: "not-installed" })),
    ).toMatchObject({
      actionKey: "start-onboarding",
      targetPath: "/virtualization-platform-service/all-services?service=ZLR",
    });

    expect(
      buildServiceCardViewModel(createService({ status: "package-uploaded" })),
    ).toMatchObject({
      actionKey: "continue-onboarding",
      targetPath: "/virtualization-platform-service/all-services?service=ZLR",
    });
  });

  it("routes deployed ZLR and ZCenter services to their business overview", () => {
    expect(
      buildServiceCardViewModel(
        createService({
          serviceType: "ZLR",
          status: "deployed",
          overviewPath: "/virtualization-platform-service/zlr-service",
        }),
      ),
    ).toMatchObject({
      actionKey: "open-overview",
      targetPath: "/virtualization-platform-service/zlr-service",
    });

    expect(
      buildServiceCardViewModel(
        createService({
          serviceType: "ZCenter",
          name: "ZCenter Service",
          status: "deployed",
          entryPath:
            "/virtualization-platform-service/all-services?service=ZCenter",
          overviewPath: "/virtualization-platform-service/zcenter-service",
        }),
      ),
    ).toMatchObject({
      actionKey: "open-overview",
      targetPath: "/virtualization-platform-service/zcenter-service",
    });
  });

  it("keeps service cards driven by reusable service definitions", () => {
    const intl = createIntl({ locale: "zh-CN", messages: {} });

    expect(Object.keys(PLATFORM_SERVICE_DEFINITIONS).sort()).toEqual([
      "ZCenter",
      "ZLR",
    ]);

    expect(getPlatformServiceDefinition("ZCenter")).toMatchObject({
      icon: "layers",
      serviceType: "ZCenter",
    });

    expect(getPlatformServiceDefinition("ZLR")).toMatchObject({
      icon: "shield",
      serviceType: "ZLR",
    });

    expect(formatPlatformServiceTitle("ZCenter", intl)).toBe("ZCenter 服务");
    expect(formatPlatformServiceDeploymentMode("ZCenter", intl)).toBe(
      "虚拟机部署",
    );
    expect(formatPlatformServiceBestPractice("ZCenter", intl)).toBe("8C 16G");
    expect(formatPlatformServiceTitle("ZLR", intl)).toBe("ZLR 服务");
    expect(formatPlatformServiceDeploymentMode("ZLR", intl)).toBe("虚拟机部署");
    expect(formatPlatformServiceBestPractice("ZLR", intl)).toBe("8C 16G");
  });
});
