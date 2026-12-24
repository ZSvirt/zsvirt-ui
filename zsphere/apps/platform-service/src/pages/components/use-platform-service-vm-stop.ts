import { usePlatformServiceVmPowerAction } from "./use-platform-service-vm-power-action";

interface UsePlatformServiceVmStopOptions {
  onFinish?: () => void;
}

export function usePlatformServiceVmStop({
  onFinish,
}: UsePlatformServiceVmStopOptions = {}) {
  return usePlatformServiceVmPowerAction({ action: "stop", onFinish });
}
