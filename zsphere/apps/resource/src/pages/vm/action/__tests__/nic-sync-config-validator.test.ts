import type { VmInstance } from "@zstack/zsphere-types/graphql";
import { afterAll, describe, expect, it, vi } from "vitest";

import { verifyNicSyncConfig } from "../validators";

vi.hoisted(() => {
  vi.stubGlobal("g_main", { apolloClient: {} });
});

vi.mock("@zstack/zsphere-utils", () => ({
  isVhostStorage: () => false,
  isZbsStorage: () => false,
}));

afterAll(() => {
  vi.unstubAllGlobals();
});

describe("network configuration dispatch availability", () => {
  it.each([
    { qgaState: "NotInstalled", zwatchState: "Running", enabled: false },
    { qgaState: "NotInstalled", zwatchState: "NotRunning", enabled: false },
    { qgaState: "NotUpgraded", zwatchState: "Running", enabled: false },
    { qgaState: "Running", zwatchState: "NotInstalled", enabled: true },
    { qgaState: "NotRunning", zwatchState: "NotInstalled", enabled: true },
    { qgaState: null, zwatchState: "Running", enabled: false },
  ])(
    "QGA=$qgaState, ZWatch=$zwatchState enables dispatch: $enabled",
    ({ qgaState, zwatchState, enabled }) => {
      const vm = {
        platform: "Windows",
        state: "Running",
        toolsState: "Installed",
        guestToolsState: { qgaState, zwatchState },
      } as VmInstance;

      expect(verifyNicSyncConfig(vm)).toBe(enabled);
    },
  );

  it.each([null, undefined])(
    "disables dispatch when guest tool details are %s",
    (guestToolsState) => {
      const vm = { toolsState: "Installed", guestToolsState } as VmInstance;
      expect(verifyNicSyncConfig(vm)).toBe(false);
    },
  );
});
