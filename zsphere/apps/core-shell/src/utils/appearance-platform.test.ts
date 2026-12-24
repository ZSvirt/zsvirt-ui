import type * as AppearanceModule from "@zstack/zsphere-appearance";
import type { AppearanceSnapshot } from "@zstack/zsphere-appearance";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  applyPlatformBrand,
  startPlatformAppearance,
} from "./appearance-platform";

const mock = vi.hoisted(() => {
  const preferences = {
    mode: "dark" as const,
    preset: "custom" as const,
    brightness: 100,
    contrast: 100,
    grayscale: 0,
    sepia: 0,
  };
  const initial: AppearanceSnapshot = {
    preferences,
    effective: { ...preferences, mode: "dark" },
    status: "active",
    theme: "blue",
  };
  return {
    initial,
    snapshot: initial,
    listeners: new Set<() => void>(),
    stop: vi.fn(),
  };
});

vi.mock("@zstack/zsphere-appearance", async (importOriginal) => ({
  ...(await importOriginal<typeof AppearanceModule>()),
  appearance: {
    initialize: vi.fn(() => mock.stop),
    getSnapshot: () => mock.snapshot,
    subscribe: (listener: () => void) => {
      mock.listeners.add(listener);
      return () => mock.listeners.delete(listener);
    },
  },
}));

vi.mock("@zstack/zsphere-platform-store", () => ({
  platformStore: {
    getState: () => ({ themeConfig: { themeColor: "blue" } }),
    subscribe: () => vi.fn(),
  },
}));

const variable = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();
function publish(snapshot: AppearanceSnapshot) {
  mock.snapshot = snapshot;
  mock.listeners.forEach((listener) => listener());
}

let stop: (() => void) | undefined;
beforeEach(() => {
  mock.snapshot = mock.initial;
  vi.clearAllMocks();
});
afterEach(() => {
  stop?.();
  stop = undefined;
  document
    .querySelectorAll("style[data-zsv-appearance-brand]")
    .forEach((style) => style.remove());
  for (const name of Object.keys(document.documentElement.dataset)) {
    if (name.startsWith("zsvAppearance")) {
      delete document.documentElement.dataset[name];
    }
  }
});

describe("platform brand grayscale", () => {
  it("filters solid, text, surface and RGB roles once, without changing source colors", () => {
    applyPlatformBrand("blue", 30);
    expect(variable("--color-600")).toBe("#005BD4");
    expect(variable("--color-theme-600")).toBe("#005BD4");
    expect(variable("--rgb-color-600")).toBe("0,91,212");
    expect(variable("--zsv-brand-color-600")).toBe("#1858ad");
    expect(variable("--zsv-brand-rgb-color-600")).toBe("24,88,173");
    expect(variable("--zsv-brand-dark-color-600")).toBe("#508ec6");
    expect(variable("--zsv-brand-dark-rgb-color-600")).toBe("80,142,198");
    expect(variable("--zsv-brand-dark-color-100")).toBe("#142537");
    expect(variable("--zsv-brand-dark-color-ai-100")).toBe("#142537");
    expect(variable("--zsv-brand-dark-rgb-color-ai-100")).toBe("20,37,55");
    applyPlatformBrand("blue", 0);
    expect(variable("--zsv-brand-color-600")).toBe("#005bd4");
    expect(variable("--zsv-brand-dark-color-600")).toBe("#3992e2");
  });

  it.each([
    "blue",
    "green",
    "purple",
    "red",
    "teal",
    "violet",
    "yellow",
    "yellow-green",
  ])("publishes grayscale-aware palette roles for %s", (theme) => {
    applyPlatformBrand(theme, 0);
    const original = variable("--zsv-brand-color-600");
    const originalText = variable("--zsv-brand-dark-color-600");
    applyPlatformBrand(theme, 30);
    expect(variable("--zsv-brand-color-600")).not.toBe(original);
    expect(variable("--zsv-brand-dark-color-600")).not.toBe(originalText);
    expect(variable("--color-600").toLowerCase()).toBe(original);
    expect(
      document.querySelectorAll("style[data-zsv-appearance-brand]"),
    ).toHaveLength(1);
  });

  it("updates on saved grayscale and theme changes, but not brightness or contrast", () => {
    stop = startPlatformAppearance();
    const original = variable("--zsv-brand-color-600");
    publish({
      ...mock.initial,
      effective: { ...mock.initial.effective, grayscale: 30 },
    });
    expect(variable("--zsv-brand-color-600")).toBe("#1858ad");
    const cssNode = document.querySelector(
      "style[data-zsv-appearance-brand]",
    )?.firstChild;
    publish({
      ...mock.snapshot,
      effective: {
        ...mock.snapshot.effective,
        brightness: 85,
        contrast: 120,
        sepia: 50,
      },
    });
    expect(
      document.querySelector("style[data-zsv-appearance-brand]")?.firstChild,
    ).toBe(cssNode);
    publish({ ...mock.snapshot, theme: "green" });
    expect(variable("--zsv-brand-color-600")).not.toBe("#1858ad");
    expect(variable("--zsv-brand-color-600")).not.toBe(
      variable("--color-600").toLowerCase(),
    );
    publish(mock.initial);
    expect(variable("--zsv-brand-color-600")).toBe(original);
  });

  it("only applies saved grayscale while the effective mode is dark, including system changes", () => {
    mock.snapshot = {
      ...mock.initial,
      preferences: {
        ...mock.initial.preferences,
        mode: "system",
        grayscale: 30,
      },
      effective: { ...mock.initial.effective, mode: "dark", grayscale: 30 },
    };
    stop = startPlatformAppearance();
    expect(variable("--zsv-brand-color-600")).toBe("#1858ad");
    publish({
      ...mock.snapshot,
      effective: { ...mock.snapshot.effective, mode: "light" },
      status: "off",
    });
    expect(variable("--zsv-brand-color-600")).toBe("#005bd4");
    publish({
      ...mock.snapshot,
      effective: { ...mock.snapshot.effective, mode: "dark" },
      status: "active",
    });
    expect(variable("--zsv-brand-color-600")).toBe("#1858ad");
    expect(mock.snapshot.preferences.mode).toBe("system");
    expect(mock.snapshot.preferences.grayscale).toBe(30);
  });
});
