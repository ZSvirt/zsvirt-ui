import { usePlatformServiceVmPowerAction } from "./use-platform-service-vm-power-action";

interface UsePlatformServiceVmStartOptions {
  onFinish?: () => void;
}

export function usePlatformServiceVmStart({
  onFinish,
}: UsePlatformServiceVmStartOptions = {}) {
  return usePlatformServiceVmPowerAction({ action: "start", onFinish });
}
