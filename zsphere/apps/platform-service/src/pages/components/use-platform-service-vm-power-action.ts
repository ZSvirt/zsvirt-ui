import { gql } from "@apollo/client";
import { useAction } from "@zstack/zsphere-hooks";
import { VmInstanceState } from "@zstack/zsphere-types";
import { useCallback } from "react";
import { useIntl } from "react-intl";

import type { PlatformServiceConsoleVm } from "./use-platform-service-vm-console";

const START_PLATFORM_SERVICE_VM = gql`
  mutation startPlatformServiceVm($input: StartVmInstanceInput!) {
    startVmInstance(input: $input) {
      actionId
    }
  }
`;

const STOP_PLATFORM_SERVICE_VM = gql`
  mutation stopPlatformServiceVm($input: StopVmInstanceInput!) {
    stopVmInstance(input: $input) {
      actionId
    }
  }
`;

type PlatformServiceVmPowerAction = "start" | "stop";

const POWER_ACTION_CONFIG = {
  start: {
    mutation: START_PLATFORM_SERVICE_VM,
    message: {
      id: "power.on",
      defaultMessage: "Power On",
    },
    middleState: VmInstanceState.Starting,
    getPayload: (uuid: string) => [{ uuid }],
  },
  stop: {
    mutation: STOP_PLATFORM_SERVICE_VM,
    message: {
      id: "platformService.action.shutdown",
      defaultMessage: "Power Off",
    },
    middleState: VmInstanceState.Stopping,
    getPayload: (uuid: string) => [
      {
        uuid,
        stopHA: true,
      },
    ],
  },
} as const;

interface UsePlatformServiceVmPowerActionOptions {
  action: PlatformServiceVmPowerAction;
  onFinish?: () => void;
}

export function usePlatformServiceVmPowerAction({
  action,
  onFinish,
}: UsePlatformServiceVmPowerActionOptions) {
  const intl = useIntl();
  const doAction = useAction();
  const config = POWER_ACTION_CONFIG[action];

  return useCallback(
    (current?: PlatformServiceConsoleVm | null) => {
      if (!current?.uuid) {
        return;
      }

      doAction({
        mutation: config.mutation,
        payload: config.getPayload(current.uuid),
        name: intl.formatMessage(config.message),
        total: 1,
        type: "VmInstance",
        middleState: {
          type: "VmInstance",
          field: "state",
          data: { state: config.middleState },
          uuids: [current.uuid],
        },
        onFinish,
      });
    },
    [config, doAction, intl, onFinish],
  );
}
