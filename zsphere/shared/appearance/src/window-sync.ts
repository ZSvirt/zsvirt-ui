import { z } from "zod";

import { parseAppearancePreferences } from "./preferences";
import { appearance } from "./runtime";

const READY = "zsv-appearance-ready";
const UPDATE = "zsv-appearance-update";

function getChannelOrigin(
  value: string,
  peer: "parent" | "child",
): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    // The referer can contain credentials or tokens; never log its raw value.
    console.error("[appearance] Rejected console appearance channel origin", {
      peer,
      reason: "invalid-url",
    });
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    console.error("[appearance] Rejected console appearance channel origin", {
      peer,
      reason: "unsupported-protocol",
    });
    return null;
  }
  return url.origin;
}
const messageSchema = z
  .object({
    type: z.literal(UPDATE),
    sequence: z.number().int().nonnegative(),
    theme: z.enum([
      "blue",
      "green",
      "purple",
      "red",
      "teal",
      "violet",
      "yellow",
      "yellow-green",
    ]),
    preferences: z.unknown(),
  })
  .strict();

/** Host owns persistence. Only display values cross this channel. */
export function connectAppearanceWindow(
  child: Window,
  childOrigin: string,
): () => void {
  const origin = getChannelOrigin(childOrigin, "child");
  if (!origin) {
    return () => {};
  }
  let ready = false;
  let sequence = 0;
  let previous = "";
  const send = () => {
    if (!ready || child.closed) {
      return;
    }
    const { effective, preferences, theme } = appearance.getSnapshot();
    const data = {
      preferences: { ...effective, preset: preferences.preset },
      theme,
    };
    const serialized = JSON.stringify(data);
    if (serialized === previous) {
      return;
    }
    previous = serialized;
    child.postMessage({ type: UPDATE, sequence: ++sequence, ...data }, origin);
  };
  const onMessage = (event: MessageEvent<unknown>) => {
    if (
      event.origin !== origin ||
      event.source !== child ||
      !event.data ||
      typeof event.data !== "object" ||
      !("type" in event.data) ||
      event.data.type !== READY
    ) {
      return;
    }
    ready = true;
    previous = "";
    send();
  };
  const unsubscribe = appearance.subscribe(send);
  const dispose = () => {
    unsubscribe();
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
  return dispose;
}

/** Used by both same-origin and HTTPS console windows. Never reads opener storage. */
export function receiveAppearanceFromOpener(parentOrigin: string): () => void {
  const parent = window.opener as Window | null;
  if (!parent) {
    return () => {};
  }
  const origin = getChannelOrigin(parentOrigin, "parent");
  if (!origin) {
    return () => {};
  }
  let lastSequence = -1;
  const onMessage = (event: MessageEvent<unknown>) => {
    if (event.source !== parent || event.origin !== origin) {
      return;
    }
    const parsed = messageSchema.safeParse(event.data);
    if (!parsed.success || parsed.data.sequence <= lastSequence) {
      return;
    }
    try {
      const preferences = parseAppearancePreferences(parsed.data.preferences);
      if (preferences.mode !== "light" && preferences.mode !== "dark") {
        throw new Error("Console appearance must use a resolved mode");
      }
      appearance.setPlatformTheme(parsed.data.theme);
      appearance.setSessionPreferences(preferences);
      lastSequence = parsed.data.sequence;
    } catch (error) {
      console.error(
        "[appearance] Invalid console display configuration",
        error,
      );
    }
  };
  window.addEventListener("message", onMessage);
  parent.postMessage({ type: READY }, origin);
  return () => window.removeEventListener("message", onMessage);
}
