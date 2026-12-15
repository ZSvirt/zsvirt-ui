import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

import useOpenConsoleAction from "./open-console";

const { authMap, postMessage } = vi.hoisted(() => ({
  authMap: new Map([
    ["vm||action||virtualization.console.shortcut.command", "hidden"],
    ["vm||action||virtualization.console.shortcut.settings", "hidden"],
  ]),
  postMessage: vi.fn(),
}));

vi.mock("@zstack/zsphere-platform-store", () => ({
  platformStore: {
    getState: () => ({ currentUser: { sessionId: "active-session" }, authMap }),
  },
}));
vi.mock("@zstack/zsphere-hooks", () => ({
  useAction:
    () =>
    ({ onProgress }: { onProgress: (result: unknown) => void }) =>
      onProgress({
        inventory: { hostname: "localhost", port: 443, token: "console-token" },
      }),
}));
vi.mock("react-intl", () => ({
  useIntl: () => ({
    locale: "en-US",
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("sends the active session's shortcut permissions when noVNC is ready", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const staleStorage = new Map([
    ["sessionId", "stale-session"],
    ["authList", "[]"],
  ]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => staleStorage.get(key) ?? null,
  });
  vi.spyOn(window, "postMessage").mockImplementation(postMessage);
  vi.spyOn(window, "open").mockReturnValue(window);

  const root = createRoot(document.createElement("div"));
  let launchConsole: ReturnType<typeof useOpenConsoleAction>;
  function ConsoleLauncher() {
    launchConsole = useOpenConsoleAction();
    return null;
  }

  await act(async () => {
    root.render(<ConsoleLauncher />);
  });
  await act(async () => {
    launchConsole({ uuid: "vm-uuid" });
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: window.location.origin,
        source: window,
        data: { type: "novnc-action-loaded" },
      }),
    );
  });

  await act(async () => root.unmount());

  expect(postMessage).toHaveBeenCalledExactlyOnceWith(
    {
      type: "novnc-set-session-context",
      sessionId: "active-session",
      authList: [...authMap],
    },
    window.location.origin,
  );
});
