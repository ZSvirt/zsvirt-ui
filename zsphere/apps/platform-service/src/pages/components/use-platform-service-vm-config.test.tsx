import { useQuery } from "@apollo/client";
import type * as ApolloClient from "@apollo/client";
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { usePlatformServiceVmConfig } from "./use-platform-service-vm-config";

vi.mock("@apollo/client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApolloClient>();

  return {
    ...actual,
    useQuery: vi.fn(),
  };
});

describe("usePlatformServiceVmConfig", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps overview config fields from platform service VM inventory", () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformServiceVmInstances: [
          {
            uuid: "vm-1",
            name: "service-vm",
            state: "Running",
            type: "MevocoVm",
            hypervisorType: "KVM",
            platform: "Linux",
            hostUuid: "host-1",
            defaultIp: "192.168.0.10",
            ipAddress: "192.168.0.10",
            netmask: "255.255.255.0",
            gateway: "192.168.0.1",
            dataCenter: "zone-1",
            runningLocation: "host-1",
            storageLocation: "ps-1",
            distributedPortGroup: "network-1",
          },
        ],
      },
    } as never);

    const { result } = renderHook(() =>
      usePlatformServiceVmConfig("service-instance-1"),
    );

    expect(result.current.vmUuids).toEqual(["vm-1"]);
    expect(result.current.consoleVm).toEqual({
      defaultIp: "192.168.0.10",
      hostUuid: "host-1",
      hypervisorType: "KVM",
      name: "service-vm",
      platform: "Linux",
      state: "Running",
      type: "MevocoVm",
      uuid: "vm-1",
    });
    expect(result.current.vmConfig).toEqual({
      dataCenter: "zone-1",
      distributedPortGroup: "network-1",
      gateway: "192.168.0.1",
      ipAddress: "192.168.0.10",
      netmask: "255.255.255.0",
      runningLocation: "host-1",
      state: "Running",
      storageLocation: "ps-1",
      uuid: "vm-1",
    });
    expect(useQuery).toHaveBeenCalledTimes(1);
  });
});
