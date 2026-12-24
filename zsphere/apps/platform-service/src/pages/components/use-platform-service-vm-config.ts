import { gql, useQuery } from "@apollo/client";
import { useCallback, useMemo } from "react";

import type { PlatformServiceVmConfig } from "./platform-service-overview-layout";
import type { PlatformServiceConsoleVm } from "./use-platform-service-vm-console";

interface PlatformServiceVmInstancesQueryData {
  platformServiceVmInstances?: PlatformServiceVmDetail[] | null;
}

interface PlatformServiceVmDetail {
  dataCenter?: string | null;
  defaultIp?: string | null;
  distributedPortGroup?: string | null;
  gateway?: string | null;
  hostUuid?: string | null;
  hypervisorType?: string | null;
  ipAddress?: string | null;
  name?: string | null;
  netmask?: string | null;
  platform?: string | null;
  runningLocation?: string | null;
  state?: string | null;
  storageLocation?: string | null;
  type?: string | null;
  uuid?: string | null;
}

const GET_PLATFORM_SERVICE_VMS = gql`
  query platformServiceVmInstances($instanceUuid: String!) {
    platformServiceVmInstances(instanceUuid: $instanceUuid) {
      uuid
      name
      state
      type
      hypervisorType
      platform
      hostUuid
      defaultIp
      ipAddress
      netmask
      gateway
      dataCenter
      runningLocation
      storageLocation
      distributedPortGroup
    }
  }
`;

export function usePlatformServiceVmConfig(instanceUuid?: string | null): {
  consoleVm?: PlatformServiceConsoleVm;
  refreshVmConfig: () => Promise<unknown>;
  vmConfig?: PlatformServiceVmConfig;
  vmUuids: string[];
} {
  const { data: vmData, refetch } =
    useQuery<PlatformServiceVmInstancesQueryData>(GET_PLATFORM_SERVICE_VMS, {
      fetchPolicy: "no-cache",
      skip: !instanceUuid,
      variables: { instanceUuid: instanceUuid ?? "" },
    });
  const refreshVmConfig = useCallback(() => {
    if (!instanceUuid) {
      return Promise.resolve();
    }

    return refetch({ instanceUuid });
  }, [instanceUuid, refetch]);
  const vmUuids = useMemo(
    () =>
      vmData?.platformServiceVmInstances
        ?.map((vm) => vm.uuid)
        .filter((uuid): uuid is string => Boolean(uuid)) ?? [],
    [vmData?.platformServiceVmInstances],
  );
  const primaryVmUuid = vmUuids[0];
  const primaryVm = vmData?.platformServiceVmInstances?.[0];

  const vmConfig = useMemo<PlatformServiceVmConfig | undefined>(() => {
    const vm = primaryVm;
    if (!vm && !primaryVmUuid) {
      return;
    }

    return {
      dataCenter: vm?.dataCenter,
      distributedPortGroup: vm?.distributedPortGroup,
      gateway: vm?.gateway,
      ipAddress: vm?.ipAddress ?? vm?.defaultIp,
      netmask: vm?.netmask,
      runningLocation: vm?.runningLocation,
      state: vm?.state,
      storageLocation: vm?.storageLocation,
      uuid: vm?.uuid ?? primaryVmUuid,
    };
  }, [primaryVm, primaryVmUuid]);
  const consoleVm = useMemo<PlatformServiceConsoleVm | undefined>(() => {
    const vm = primaryVm;
    if (!vm && !primaryVmUuid) {
      return;
    }

    return {
      defaultIp: vm?.defaultIp ?? vm?.ipAddress,
      hostUuid: vm?.hostUuid,
      hypervisorType: vm?.hypervisorType,
      name: vm?.name,
      platform: vm?.platform,
      state: vm?.state,
      type: vm?.type,
      uuid: vm?.uuid ?? primaryVmUuid,
    };
  }, [primaryVm, primaryVmUuid]);

  return { consoleVm, refreshVmConfig, vmConfig, vmUuids };
}
