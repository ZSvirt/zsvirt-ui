import { describe, expect, it } from "vitest";

import { adjustColorForAppearance } from "./canvas-colors";
import type { EffectiveAppearance } from "./contracts";

const darkDefaults: EffectiveAppearance = {
  mode: "dark",
  brightness: 100,
  contrast: 100,
  grayscale: 0,
  sepia: 0,
};

describe("adjustColorForAppearance", () => {
  it("keeps source colors in light mode and at dark default controls", () => {
    expect(
      adjustColorForAppearance("#1a2b3c", {
        ...darkDefaults,
        mode: "light",
        brightness: 70,
        grayscale: 100,
      }),
    ).toBe("#1a2b3c");
    expect(adjustColorForAppearance("#1a2b3c", darkDefaults)).toBe("#1a2b3c");
  });

  it("applies deterministic grayscale and sepia matrices", () => {
    expect(
      adjustColorForAppearance("#ff0000", {
        ...darkDefaults,
        grayscale: 100,
      }),
    ).toBe("#363636");
    expect(
      adjustColorForAppearance("#ffffff", {
        ...darkDefaults,
        sepia: 100,
      }),
    ).toBe("#ffffef");
  });

  it("rejects colors outside the supported canvas input contract", () => {
    expect(() => adjustColorForAppearance("red", darkDefaults)).toThrow(
      "requires a 6-digit hex color",
    );
  });
});
