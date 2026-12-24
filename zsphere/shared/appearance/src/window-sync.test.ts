import { afterEach, describe, expect, it, vi } from "vitest";

const controller = vi.hoisted(() => ({
  setPlatformTheme: vi.fn(),
  setSessionPreferences: vi.fn(),
  getSnapshot: vi.fn(),
  subscribe: vi.fn(() => () => {}),
}));
vi.mock("./runtime", () => ({ appearance: controller }));
import {
  connectAppearanceWindow,
  receiveAppearanceFromOpener,
} from "./window-sync";

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  Object.defineProperty(window, "opener", { value: null, configurable: true });
});

describe("console display synchronization", () => {
  it("sends the effective mode and selected preset to the authenticated child channel", () => {
    const child = { postMessage: vi.fn(), closed: false };
    const effective = {
      mode: "dark",
      brightness: 100,
      contrast: 100,
      grayscale: 0,
      sepia: 0,
    };
    controller.getSnapshot.mockReturnValue({
      preferences: { ...effective, mode: "system", preset: "custom" },
      effective,
      theme: "blue",
    });
    const stop = connectAppearanceWindow(
      child as unknown as Window,
      "https://console.example",
    );
    try {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://console.example",
          source: child as unknown as Window,
          data: { type: "zsv-appearance-ready" },
        }),
      );
      expect(child.postMessage).toHaveBeenCalledExactlyOnceWith(
        {
          type: "zsv-appearance-update",
          sequence: 1,
          theme: "blue",
          preferences: { ...effective, preset: "custom" },
        },
        "https://console.example",
      );
    } finally {
      stop();
    }
  });

  it.each([
    "",
    "invalid-url",
    "javascript:void(0)",
    "data:text/html,untrusted",
    "file:///tmp/console",
  ])(
    "rejects an invalid channel origin without interrupting the console: %s",
    (origin) => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const peer = { postMessage: vi.fn(), closed: false };
      Object.defineProperty(window, "opener", {
        value: peer,
        configurable: true,
      });
      const listen = vi.spyOn(window, "addEventListener");

      expect(receiveAppearanceFromOpener(origin)).toBeTypeOf("function");
      expect(
        connectAppearanceWindow(peer as unknown as Window, origin),
      ).toBeTypeOf("function");
      expect(peer.postMessage).not.toHaveBeenCalled();
      expect(listen).not.toHaveBeenCalled();
      expect(controller.subscribe).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledTimes(2);
      expect(error).toHaveBeenCalledWith(
        "[appearance] Rejected console appearance channel origin",
        {
          peer: "parent",
          reason: expect.stringMatching(/invalid-url|unsupported-protocol/),
        },
      );
    },
  );
  it("accepts only the expected parent and origin, then rejects stale or invalid updates", () => {
    const parent = { postMessage: vi.fn() };
    Object.defineProperty(window, "opener", {
      value: parent,
      configurable: true,
    });
    const stop = receiveAppearanceFromOpener("https://console-parent.example");
    const preferences = {
      mode: "dark",
      preset: "custom",
      brightness: 90,
      contrast: 100,
      grayscale: 20,
      sepia: 0,
    };
    const data = {
      type: "zsv-appearance-update",
      sequence: 2,
      theme: "blue",
      preferences,
    };
    const deliver = (origin: string, source: unknown, payload: unknown) =>
      window.dispatchEvent(
        new MessageEvent("message", {
          origin,
          source: source as Window,
          data: payload,
        }),
      );
    deliver("https://attacker.example", parent, data);
    deliver("https://console-parent.example", {}, data);
    expect(controller.setSessionPreferences).not.toHaveBeenCalled();
    deliver("https://console-parent.example", parent, data);
    expect(controller.setSessionPreferences).toHaveBeenCalledExactlyOnceWith(
      preferences,
    );
    deliver("https://console-parent.example", parent, { ...data, sequence: 1 });
    deliver("https://console-parent.example", parent, {
      ...data,
      sequence: 3,
      preferences: { ...preferences, brightness: 0 },
    });
    expect(controller.setSessionPreferences).toHaveBeenCalledTimes(1);
    stop();
    deliver("https://console-parent.example", parent, { ...data, sequence: 4 });
    expect(controller.setSessionPreferences).toHaveBeenCalledTimes(1);
  });
});
