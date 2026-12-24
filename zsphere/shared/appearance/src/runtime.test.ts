import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AppearancePreferences } from "./contracts";
import { DARK_READER_FIX_CSS } from "./darkreader-fixes";
import {
  APPEARANCE_STORAGE_KEY,
  APPEARANCE_PRESETS,
  DEFAULT_APPEARANCE_PREFERENCES,
  parseAppearancePreferences,
} from "./preferences";
import { appearance } from "./runtime";

const darkReaderMock = vi.hoisted(() => ({
  disable: vi.fn(() => {
    document.querySelector('meta[name="darkreader"]')?.remove();
  }),
  enable: vi.fn((_theme?: unknown, _fixes?: unknown) => {
    const marker = document.createElement("meta");
    marker.name = "darkreader";
    marker.content = "appearance-test";
    document.head.appendChild(marker);
    const probe = document.querySelector<HTMLElement>(
      '[id^="zstack-appearance-probe-"]',
    );
    probe?.style.setProperty("color", "rgb(230, 230, 230)", "important");
  }),
  fetchMethod: undefined as ((url: string) => Promise<Response>) | undefined,
  setFetchMethod: vi.fn((fetchMethod: (url: string) => Promise<Response>) => {
    darkReaderMock.fetchMethod = fetchMethod;
  }),
}));

vi.mock("darkreader", () => ({
  disable: darkReaderMock.disable,
  enable: darkReaderMock.enable,
  setFetchMethod: darkReaderMock.setFetchMethod,
}));

const darkPreferences: AppearancePreferences = {
  mode: "dark",
  preset: "custom",
  brightness: 95,
  contrast: 95,
  grayscale: 10,
  sepia: 15,
};

let cleanup: (() => void) | undefined;
let systemDark = false;
let mediaEvents: EventTarget;

beforeEach(() => {
  vi.clearAllMocks();
  darkReaderMock.fetchMethod = undefined;
  systemDark = false;
  mediaEvents = new EventTarget();
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn(() => ({
      matches: systemDark,
      media: "(prefers-color-scheme: dark)",
      onchange: null,
      addEventListener: mediaEvents.addEventListener.bind(mediaEvents),
      removeEventListener: mediaEvents.removeEventListener.bind(mediaEvents),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  localStorage.clear();
  delete document.documentElement.dataset.zsvAppearanceSwitching;
  document
    .querySelectorAll('meta[name="darkreader"], meta[name="darkreader-lock"]')
    .forEach((element) => element.remove());
});

afterEach(() => {
  cleanup?.();
  cleanup = undefined;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("appearance runtime", () => {
  it.each(["soft", "standard", "clear"] as const)(
    "validates saved %s effects against their preset",
    (preset) => {
      const preferences = {
        mode: "dark",
        preset,
        ...APPEARANCE_PRESETS[preset],
      };
      expect(parseAppearancePreferences(preferences)).toEqual(preferences);
      expect(() =>
        parseAppearancePreferences({
          ...preferences,
          brightness: preferences.brightness + 1,
        }),
      ).toThrow(/must match/);
    },
  );

  it("persists a custom selection even when its values equal standard", () => {
    cleanup = appearance.initialize();
    const preferences = {
      ...DEFAULT_APPEARANCE_PREFERENCES,
      preset: "custom" as const,
    };
    appearance.savePreferences(preferences);
    cleanup();
    cleanup = appearance.initialize();
    expect(appearance.getSnapshot().preferences).toEqual(preferences);
  });

  it("uses the current storage format without reading the retired format", () => {
    localStorage.setItem(
      "zsv:appearance-preferences:v1",
      JSON.stringify(darkPreferences),
    );
    cleanup = appearance.initialize();
    expect(appearance.getSnapshot().preferences).toEqual(
      DEFAULT_APPEARANCE_PREFERENCES,
    );
    expect(appearance.getSnapshot().errorCode).toBeUndefined();
  });

  it("previews without saving and restores saved preferences on cancellation", () => {
    const saved = { ...DEFAULT_APPEARANCE_PREFERENCES, mode: "light" as const };
    cleanup = appearance.initialize({ preferences: saved });
    appearance.previewPreferences(darkPreferences);
    expect(appearance.getSnapshot().preferences).toEqual(darkPreferences);
    expect(appearance.getSnapshot().effective.mode).toBe("dark");
    expect(localStorage.getItem(APPEARANCE_STORAGE_KEY)).toBeNull();
    appearance.clearPreview();
    expect(appearance.getSnapshot()).toMatchObject({
      preferences: saved,
      effective: { mode: "light" },
      status: "off",
    });
  });

  it.each(["cancel", "save"])(
    "retains a draft during cross-tab updates and applies the %s choice",
    (action) => {
      cleanup = appearance.initialize();
      appearance.previewPreferences(darkPreferences);
      const latest = {
        ...DEFAULT_APPEARANCE_PREFERENCES,
        mode: "light" as const,
      };
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: APPEARANCE_STORAGE_KEY,
          newValue: JSON.stringify(latest),
        }),
      );
      expect(appearance.getSnapshot()).toMatchObject({
        preferences: darkPreferences,
        errorCode: "storage-conflict",
      });
      expect(appearance.getSnapshot().status).not.toBe("error");
      if (action === "cancel") {
        appearance.clearPreview();
      } else {
        appearance.savePreferences(darkPreferences);
      }
      expect(appearance.getSnapshot().preferences).toEqual(
        action === "cancel" ? latest : darkPreferences,
      );
      expect(appearance.getSnapshot().errorCode).toBeUndefined();
    },
  );

  it("retains a preview after storage failure and saves the same draft on retry", () => {
    cleanup = appearance.initialize();
    appearance.previewPreferences(darkPreferences);
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new Error("storage denied");
    });
    expect(() => appearance.savePreferences(darkPreferences)).toThrow(
      "Failed to save appearance preferences",
    );
    expect(appearance.getSnapshot()).toMatchObject({
      preferences: darkPreferences,
      errorCode: "appearance-storage-write-failed",
    });
    appearance.savePreferences(darkPreferences);
    appearance.clearPreview();
    expect(appearance.getSnapshot().preferences).toEqual(darkPreferences);
    expect(JSON.parse(localStorage.getItem(APPEARANCE_STORAGE_KEY)!)).toEqual(
      darkPreferences,
    );
  });

  it.each([
    ["brightness", 85, 115],
    ["contrast", 85, 120],
    ["grayscale", 0, 30],
  ] as const)(
    "validates the reference adjustment range for %s",
    (key, min, max) => {
      expect(
        parseAppearancePreferences({ ...darkPreferences, [key]: max })[key],
      ).toBe(max);
      expect(() =>
        parseAppearancePreferences({ ...darkPreferences, [key]: max + 1 }),
      ).toThrow();
      expect(() =>
        parseAppearancePreferences({ ...darkPreferences, [key]: min - 1 }),
      ).toThrow();
    },
  );

  it("follows system changes only while the saved mode is system", () => {
    cleanup = appearance.initialize();
    expect(appearance.getSnapshot()).toMatchObject({
      preferences: { mode: "system" },
      effective: { mode: "light" },
    });

    mediaEvents.dispatchEvent(
      Object.assign(new Event("change"), { matches: true }),
    );
    expect(appearance.getSnapshot().effective.mode).toBe("dark");

    appearance.savePreferences({ ...darkPreferences, mode: "light" });
    expect(appearance.getSnapshot().effective.mode).toBe("light");
    mediaEvents.dispatchEvent(
      Object.assign(new Event("change"), { matches: true }),
    );
    expect(appearance.getSnapshot().effective.mode).toBe("light");

    appearance.savePreferences({ ...darkPreferences, mode: "system" });
    expect(appearance.getSnapshot()).toMatchObject({
      preferences: { mode: "system" },
      effective: { mode: "dark" },
    });
    expect(JSON.parse(localStorage.getItem(APPEARANCE_STORAGE_KEY)!)).toEqual({
      ...darkPreferences,
      mode: "system",
    });
    mediaEvents.dispatchEvent(
      Object.assign(new Event("change"), { matches: false }),
    );
    expect(appearance.getSnapshot()).toMatchObject({
      preferences: { mode: "system" },
      effective: { mode: "light" },
    });
  });

  it("keeps transitions disabled until dynamic dark styles are active", async () => {
    cleanup = appearance.initialize({
      preferences: { ...darkPreferences, mode: "light" },
    });
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });
    const activated = new Promise<void>((resolve) => {
      const unsubscribe = appearance.subscribe(() => {
        if (appearance.getSnapshot().status === "active") {
          unsubscribe();
          resolve();
        }
      });
    });

    appearance.savePreferences(darkPreferences);
    expect(
      document.documentElement.hasAttribute("data-zsv-appearance-switching"),
    ).toBe(true);

    await activated;
    expect(
      document.documentElement.hasAttribute("data-zsv-appearance-switching"),
    ).toBe(true);

    expect(frames).toHaveLength(1);
    frames.shift()?.(0);
    expect(frames).toHaveLength(1);
    frames.shift()?.(16);
    expect(
      document.documentElement.hasAttribute("data-zsv-appearance-switching"),
    ).toBe(false);
  });

  it("rejects the removed platform mode and exposes stale saved preferences", () => {
    const removedPreferences = { ...darkPreferences, mode: "platform" };
    expect(() => parseAppearancePreferences(removedPreferences)).toThrow();
    localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify(removedPreferences),
    );
    cleanup = appearance.initialize();
    expect(appearance.getSnapshot()).toMatchObject({
      preferences: { mode: "system" },
      errorCode: "appearance-storage-invalid",
    });
    appearance.savePreferences({ ...darkPreferences, mode: "light" });
    expect(appearance.getSnapshot().errorCode).toBeUndefined();
  });

  it("keeps the saved mode independent of platform theme changes and restores it on initialization", () => {
    cleanup = appearance.initialize({
      platformTheme: "blue",
      preferences: { ...darkPreferences, mode: "system" },
    });

    expect(appearance.getSnapshot().effective.mode).toBe("light");
    const stableSnapshot = appearance.getSnapshot();
    expect(appearance.getSnapshot()).toBe(stableSnapshot);

    appearance.savePreferences(darkPreferences);
    expect(appearance.getSnapshot().effective.mode).toBe("dark");

    appearance.setPlatformTheme("violet");
    expect(appearance.getSnapshot()).toMatchObject({
      preferences: darkPreferences,
      effective: { mode: "dark" },
      theme: "violet",
    });

    cleanup();
    cleanup = appearance.initialize({ platformTheme: "violet" });
    expect(appearance.getSnapshot()).toMatchObject({
      preferences: darkPreferences,
      effective: { mode: "dark" },
      theme: "violet",
    });
  });

  it("applies console session preferences without changing saved host preferences", () => {
    const saved = { ...darkPreferences, mode: "system" as const };
    localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(saved));
    cleanup = appearance.initialize({ persist: false });
    appearance.setSessionPreferences(darkPreferences);
    expect(appearance.getSnapshot()).toMatchObject({
      preferences: darkPreferences,
      effective: { mode: "dark" },
    });
    expect(() =>
      appearance.savePreferences({ ...darkPreferences, mode: "light" }),
    ).toThrow("Appearance persistence is disabled for this runtime");
    expect(appearance.getSnapshot().preferences).toEqual(darkPreferences);
    expect(JSON.parse(localStorage.getItem(APPEARANCE_STORAGE_KEY)!)).toEqual(
      saved,
    );
  });

  it("does not let a pending engine import re-enable a rapid switch to light", async () => {
    cleanup = appearance.initialize({
      preferences: darkPreferences,
      persist: false,
    });
    appearance.setSessionPreferences({ ...darkPreferences, mode: "light" });

    await Promise.resolve();
    await Promise.resolve();

    expect(appearance.getSnapshot().status).toBe("off");
    expect(darkReaderMock.enable).not.toHaveBeenCalled();
  });

  it("coalesces rapid color updates and enables the latest value with typed fixes", async () => {
    cleanup = appearance.initialize({
      preferences: darkPreferences,
      persist: false,
    });
    await vi.waitFor(() => {
      expect(appearance.getSnapshot().status).toBe("active");
    });

    vi.useFakeTimers();
    appearance.setSessionPreferences({
      ...darkPreferences,
      grayscale: 10,
    });
    appearance.setSessionPreferences({
      ...darkPreferences,
      grayscale: 20,
    });
    appearance.setSessionPreferences({
      ...darkPreferences,
      grayscale: 30,
    });
    expect(darkReaderMock.enable).toHaveBeenCalledTimes(1);
    expect(appearance.getSnapshot().status).toBe("loading");

    await vi.advanceTimersByTimeAsync(80);
    expect(darkReaderMock.enable).toHaveBeenCalledTimes(2);
    expect(darkReaderMock.enable.mock.calls[1]?.[0]).toMatchObject({
      grayscale: 30,
    });
    expect(appearance.getSnapshot().status).toBe("active");

    const expectedFixes = {
      invert: [],
      css: DARK_READER_FIX_CSS,
      ignoreInlineStyle: [
        "[data-telemetry-illustration]",
        "[data-telemetry-illustration] *",
      ],
      ignoreImageAnalysis: [],
      disableStyleSheetsProxy: false,
      ignoreCSSUrl: [],
    };
    expect(darkReaderMock.enable.mock.calls[0]?.[1]).toEqual(expectedFixes);
    expect(expectedFixes.css).toContain(
      "html:root[data-zsv-appearance-brand] [data-overlay-mask]",
    );
    expect(expectedFixes.css).toContain(
      "background-color: rgba(0, 0, 0, 0.3) !important;",
    );
    expect(darkReaderMock.enable.mock.calls[1]?.[1]).toBe(
      darkReaderMock.enable.mock.calls[0]?.[1],
    );
    vi.useRealTimers();
  });

  it("keeps the saved mode on a storage write failure and recovers on the next save", () => {
    const saved = { ...darkPreferences, mode: "light" as const };
    localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(saved));
    cleanup = appearance.initialize({
      preferences: saved,
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new DOMException("quota exceeded", "QuotaExceededError");
    });

    expect(() => appearance.savePreferences(darkPreferences)).toThrow(
      "Failed to save appearance preferences",
    );
    expect(appearance.getSnapshot()).toMatchObject({
      preferences: saved,
      effective: { mode: "light" },
      status: "error",
      errorCode: "appearance-storage-write-failed",
    });
    expect(JSON.parse(localStorage.getItem(APPEARANCE_STORAGE_KEY)!)).toEqual(
      saved,
    );
    appearance.savePreferences(darkPreferences);
    expect(appearance.getSnapshot()).toMatchObject({
      preferences: darkPreferences,
      effective: { mode: "dark" },
    });
    expect(appearance.getSnapshot().errorCode).toBeUndefined();
    expect(JSON.parse(localStorage.getItem(APPEARANCE_STORAGE_KEY)!)).toEqual(
      darkPreferences,
    );
  });

  it("immediately applies the latest valid preferences saved in another tab", () => {
    cleanup = appearance.initialize({
      preferences: darkPreferences,
    });
    const latestPreferences: AppearancePreferences = {
      ...darkPreferences,
      mode: "light",
      brightness: 90,
    };

    window.dispatchEvent(
      new StorageEvent("storage", {
        key: APPEARANCE_STORAGE_KEY,
        newValue: JSON.stringify(latestPreferences),
      }),
    );

    expect(appearance.getSnapshot()).toMatchObject({
      preferences: latestPreferences,
      effective: { mode: "light", brightness: 90 },
      status: "off",
    });
    expect(appearance.getSnapshot().errorCode).toBeUndefined();
  });

  it("keeps current preferences on invalid cross-tab data and follows defaults when storage is removed", () => {
    const saved = { ...darkPreferences, mode: "light" as const };
    cleanup = appearance.initialize({ preferences: saved });
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: APPEARANCE_STORAGE_KEY,
        newValue: JSON.stringify({ ...darkPreferences, mode: "invalid" }),
      }),
    );
    expect(appearance.getSnapshot()).toMatchObject({
      preferences: saved,
      effective: { mode: "light" },
      errorCode: "appearance-storage-invalid",
    });

    window.dispatchEvent(
      new StorageEvent("storage", {
        key: APPEARANCE_STORAGE_KEY,
        newValue: null,
      }),
    );
    expect(appearance.getSnapshot()).toMatchObject({
      preferences: DEFAULT_APPEARANCE_PREFERENCES,
      effective: { mode: "light" },
      status: "off",
    });
    expect(appearance.getSnapshot().errorCode).toBeUndefined();
  });

  it("reports a site lock and retries the same preferences after it is removed", async () => {
    const lock = document.createElement("meta");
    lock.name = "darkreader-lock";
    document.head.appendChild(lock);

    cleanup = appearance.initialize({
      preferences: darkPreferences,
      persist: false,
    });

    expect(appearance.getSnapshot()).toMatchObject({
      status: "blocked",
      errorCode: "appearance-darkreader-locked",
    });
    expect(darkReaderMock.enable).not.toHaveBeenCalled();

    lock.remove();
    appearance.setSessionPreferences({ ...darkPreferences });
    await vi.waitFor(() => {
      expect(appearance.getSnapshot().status).toBe("active");
    });
    expect(darkReaderMock.enable).toHaveBeenCalledTimes(1);
  });

  it("rejects unapproved resource origins without adding request headers", async () => {
    cleanup = appearance.initialize({
      preferences: darkPreferences,
      persist: false,
      allowedResourceOrigins: ["https://static.example.com"],
    });
    await vi.waitFor(() => {
      expect(appearance.getSnapshot().status).toBe("active");
    });

    await expect(
      darkReaderMock.fetchMethod?.("https://untrusted.example.com/theme.css"),
    ).rejects.toThrow("Resource origin is not allowed");
    expect(appearance.getSnapshot()).toMatchObject({
      status: "error",
      errorCode: "appearance-resource-fetch-failed",
    });
  });
});
