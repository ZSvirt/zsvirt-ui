import type { VmInstanceState } from "@zstack/zsphere-types";
import { useCallback, useEffect, useState } from "react";

const POWER_REFRESH_INTERVAL_MS = 3000;
const POWER_REFRESH_TIMEOUT_MS = 60_000;

type PowerTargetState = VmInstanceState.Running | VmInstanceState.Stopped;
type PowerOptimisticState = VmInstanceState.Starting | VmInstanceState.Stopping;

interface UsePlatformServiceVmPowerRefreshOptions {
  currentState?: string | null;
  refresh: () => void;
}

export function usePlatformServiceVmPowerRefresh({
  currentState,
  refresh,
}: UsePlatformServiceVmPowerRefreshOptions) {
  const [targetState, setTargetState] = useState<PowerTargetState | null>(null);
  const [optimisticState, setOptimisticState] =
    useState<PowerOptimisticState | null>(null);

  const startPowerRefresh = useCallback(
    (target: PowerTargetState, optimistic: PowerOptimisticState) => {
      setTargetState(target);
      setOptimisticState(optimistic);
      refresh();
    },
    [refresh],
  );

  useEffect(() => {
    if (!targetState) {
      return;
    }

    if (currentState === targetState) {
      setTargetState(null);
      setOptimisticState(null);
      return;
    }

    const intervalId = window.setInterval(refresh, POWER_REFRESH_INTERVAL_MS);
    const timeoutId = window.setTimeout(() => {
      setTargetState(null);
      setOptimisticState(null);
      refresh();
    }, POWER_REFRESH_TIMEOUT_MS);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(timeoutId);
    };
  }, [currentState, refresh, targetState]);

  return {
    displayState: optimisticState ?? currentState,
    startPowerRefresh,
  };
}
