import { describe, expect, it } from "vitest";

import menuList from "../../config/src/menu/list.json";
import {
  getI18nCopyConfig,
  getMfConfig,
  getRemote,
  getRemoteResourceOrigins,
  getServerPort,
  getSourceConfig,
} from "./config-generator";
import { MF_CONFIG } from "./mf-config";

describe("ZSV module federation shared dependencies", () => {
  const localeModeEnvKeys = [
    "ENGLISH_ONLY",
    "I18N_ENGLISH",
    "ZSV_ENGLISH_ONLY",
  ] as const;

  const withLocaleModeEnv = (
    values: Partial<Record<(typeof localeModeEnvKeys)[number], string>>,
    testFn: () => void,
  ) => {
    const previous = Object.fromEntries(
      localeModeEnvKeys.map((key) => [key, process.env[key]]),
    );

    for (const key of localeModeEnvKeys) {
      if (values[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = values[key];
      }
    }

    try {
      testFn();
    } finally {
      for (const key of localeModeEnvKeys) {
        if (previous[key] === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = previous[key];
        }
      }
    }
  };

  it("shares zsphere hooks as a singleton so upload session stores are not duplicated", () => {
    expect(MF_CONFIG.globalShared["@zstack/zsphere-hooks"]).toEqual({
      eager: false,
      singleton: true,
      requiredVersion: false,
      strictVersion: false,
    });
  });

  it("includes zsphere hooks in generated app shared config", () => {
    const config = getMfConfig("zsv-core-shell", "production");

    expect(config.shared["@zstack/zsphere-hooks"]).toBe(
      MF_CONFIG.globalShared["@zstack/zsphere-hooks"],
    );
  });

  it("includes nested Remote origins required by appearance resource loading", () => {
    const nodeEnv = "development";
    const directRemoteOrigins = new Set(
      Object.values(getMfConfig("zsv-core-shell", nodeEnv).remotes ?? {}).map(
        (remote) => new URL(remote.slice(remote.indexOf("@") + 1)).origin,
      ),
    );
    const allowedOrigins = getRemoteResourceOrigins("zsv-core-shell", nodeEnv);
    const resourceSharedOrigin = new URL(
      getRemote("zsv-resource-shared", nodeEnv).slice(
        getRemote("zsv-resource-shared", nodeEnv).indexOf("@") + 1,
      ),
    ).origin;
    const administrationSharedOrigin = new URL(
      getRemote("zsv-administration-shared", nodeEnv).slice(
        getRemote("zsv-administration-shared", nodeEnv).indexOf("@") + 1,
      ),
    ).origin;

    expect(directRemoteOrigins).not.toContain(resourceSharedOrigin);
    expect(directRemoteOrigins).not.toContain(administrationSharedOrigin);
    expect(allowedOrigins).toContain(resourceSharedOrigin);
    expect(allowedOrigins).toContain(administrationSharedOrigin);
    expect(new Set(allowedOrigins).size).toBe(allowedOrigins.length);
  });

  it("omits platform-service from the menu and production core-shell remotes", () => {
    const platformServiceMenu = menuList.filter(
      ({ key, parentKey, path }) =>
        key === "virtualization.platform.service" ||
        parentKey === "virtualization.platform.service" ||
        path?.startsWith("/virtualization-platform-service") ||
        path?.startsWith("/virtualization-monitoring-om/platform-service"),
    );
    expect(platformServiceMenu).toEqual([]);
    expect(MF_CONFIG.apps["zsv-core-shell"].remotes).not.toContain(
      "zsv-platform-service",
    );

    const config = getMfConfig("zsv-core-shell", "production");

    expect(config.remotes).not.toHaveProperty("zsv_platform_service");
  });

  it("registers resource-shared and baremetal as production monitoring-om remotes", () => {
    const config = getMfConfig("zsv-monitoring-om", "production");

    expect(config.remotes).toMatchObject({
      zsv_resource_shared:
        "zsv_resource_shared@/zsv-resource-shared/mf-manifest.json",
      zsv_baremetal: "zsv_baremetal@/zsv-baremetal/mf-manifest.json",
    });
  });

  it("applies ZSV_PORT_OFFSET to dev server ports", () => {
    const previous = process.env.ZSV_PORT_OFFSET;
    process.env.ZSV_PORT_OFFSET = "1000";

    try {
      expect(getServerPort("zsv-core-shell")).toBe(4000);
      expect(getServerPort("zsv-resource")).toBe(8002);
    } finally {
      if (previous === undefined) {
        delete process.env.ZSV_PORT_OFFSET;
      } else {
        process.env.ZSV_PORT_OFFSET = previous;
      }
    }
  });

  it("injects the English Only compile-time flag when I18N_ENGLISH is enabled", () => {
    withLocaleModeEnv({ I18N_ENGLISH: "true" }, () => {
      expect(getSourceConfig()).toMatchObject({
        define: {
          __ZSV_ENGLISH_ONLY__: "true",
        },
      });
    });
  });

  it("recognizes the CI ENGLISH_ONLY checkbox as an English Only build", () => {
    withLocaleModeEnv({ ENGLISH_ONLY: "true" }, () => {
      expect(getSourceConfig()).toMatchObject({
        define: {
          __ZSV_ENGLISH_ONLY__: "true",
        },
      });
    });
  });

  it("does not enable English Only unless the CI checkbox or explicit env is true", () => {
    withLocaleModeEnv({}, () => {
      expect(getSourceConfig()).toMatchObject({
        define: {
          __ZSV_ENGLISH_ONLY__: "false",
        },
      });
    });
  });

  it("copies both ZSV locale assets in a regular build", () => {
    withLocaleModeEnv({}, () => {
      expect(getI18nCopyConfig()).toEqual([
        {
          from: "node_modules/@zstack/i18n/src/zstack/zsv/locale/en-US.json",
          to: "i18n/zstack/zsv/locale/en-US.json",
        },
        {
          from: "node_modules/@zstack/i18n/src/zstack/zsv/locale/zh-CN.json",
          to: "i18n/zstack/zsv/locale/zh-CN.json",
        },
      ]);
    });
  });

  it("copies only the ZSV English locale asset in English Only mode", () => {
    withLocaleModeEnv({ I18N_ENGLISH: "true" }, () => {
      expect(getI18nCopyConfig()).toEqual([
        {
          from: "node_modules/@zstack/i18n/src/zstack/zsv/locale/en-US.json",
          to: "i18n/zstack/zsv/locale/en-US.json",
        },
      ]);
    });
  });
});
