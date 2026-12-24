import { getTabSessionId, platformStore } from "@zstack/zsphere-platform-store";

export function connectNoVncSession(child: Window, origin: string): void {
  const sessionId = getTabSessionId();
  if (!sessionId) {
    return;
  }

  const onMessage = (event: MessageEvent) => {
    if (
      event.origin !== origin ||
      event.source !== child ||
      event.data?.type !== "novnc-action-loaded"
    ) {
      return;
    }
    if (getTabSessionId() !== sessionId) {
      dispose();
      return;
    }

    child.postMessage(
      {
        type: "novnc-set-session-context",
        sessionId,
        authList: Array.from(platformStore.getState().authMap ?? []),
      },
      origin,
    );
  };

  const dispose = () => {
    clearInterval(closedTimer);
    window.removeEventListener("message", onMessage);
    window.removeEventListener("pagehide", dispose);
  };
  const closedTimer = setInterval(() => {
    if (child.closed) {
      dispose();
    }
  }, 1000);
  window.addEventListener("message", onMessage);
  window.addEventListener("pagehide", dispose, { once: true });
}
