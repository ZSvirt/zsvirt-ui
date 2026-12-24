import { gql } from "@apollo/client";
import { connectAppearanceWindow } from "@zstack/zsphere-appearance";
import type { ITaskResult } from "@zstack/zsphere-hooks";
import { connectNoVncSession, useAction } from "@zstack/zsphere-hooks";
import { useCallback } from "react";
import { useIntl } from "react-intl";

export interface PlatformServiceConsoleVm {
  defaultIp?: string | null;
  hostUuid?: string | null;
  hypervisorType?: string | null;
  name?: string | null;
  platform?: string | null;
  state?: string | null;
  type?: string | null;
  uuid?: string | null;
}

const OPEN_CONSOLE_ACCESS = gql`
  mutation openConsoleAccess($input: OpenConsoleInput!) {
    openConsoleAccess(input: $input) {
      actionId
    }
  }
`;

function encodeBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return window.btoa(binary);
}

export function usePlatformServiceVmConsole() {
  const intl = useIntl();
  const doAction = useAction();

  return useCallback(
    (current?: PlatformServiceConsoleVm | null) => {
      if (!current?.uuid) {
        return;
      }

      doAction({
        mutation: OPEN_CONSOLE_ACCESS,
        payload: {
          getToolsInfo: false,
          hostUuid: current.hostUuid,
          hypervisorType: current.hypervisorType,
          platform: current.platform,
          state: current.state,
          type: current.type,
          vmInstanceUuid: current.uuid,
        },
        name: intl.formatMessage({
          id: "open.console",
          defaultMessage: "打开控制台",
        }),
        total: 1,
        forceRunCallback: true,
        onProgress: (results: ITaskResult) => {
          const result = results?.inventory;
          if (!result) {
            return;
          }

          const { hostname, port, token } = result;
          const consoleQueryParams: Record<string, string> = {
            referer: window.origin,
            host: String(hostname),
            port: String(port),
            token: String(token),
            title: current.name ?? "",
            vmType: current.type ?? "",
            vmCdRoms: "true",
            uuid: current.uuid ?? "",
            language: intl.locale,
            ip: current.defaultIp ?? "",
            platform: current.platform ?? "",
          };

          const q = encodeBase64(JSON.stringify(consoleQueryParams));
          const querys = { q, encryption: "true" };
          const baseUrl =
            window.location.origin?.indexOf("https") === 0
              ? window.location.origin.replace(
                  window.location.hostname,
                  hostname,
                )
              : window.location.origin;

          const searchParam = new URLSearchParams();
          Object.entries(querys).forEach(([key, value]) => {
            searchParam.set(key, String(value));
          });
          const novncWindow = window.open(
            `${baseUrl}/novnc?${searchParam.toString()}`,
          );
          if (!novncWindow) {
            return;
          }

          connectAppearanceWindow(novncWindow, baseUrl);
          connectNoVncSession(novncWindow, baseUrl);
        },
      });
    },
    [doAction, intl],
  );
}
