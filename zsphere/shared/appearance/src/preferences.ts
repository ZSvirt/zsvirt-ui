import { z } from "zod";

import type { AppearancePreferences, AppearancePreset } from "./contracts";

export const APPEARANCE_STORAGE_KEY = "zsv:appearance-preferences:v2";

export const APPEARANCE_ADJUSTMENT_LIMITS = {
  brightness: { min: 85, max: 115 },
  contrast: { min: 85, max: 120 },
  grayscale: { min: 0, max: 30 },
} as const;

export const APPEARANCE_PRESETS = {
  soft: { brightness: 95, contrast: 95, grayscale: 5, sepia: 0 },
  standard: { brightness: 100, contrast: 100, grayscale: 0, sepia: 0 },
  clear: { brightness: 102, contrast: 112, grayscale: 0, sepia: 0 },
} as const satisfies Record<
  Exclude<AppearancePreset, "custom">,
  Omit<AppearancePreferences, "mode" | "preset">
>;

export const DEFAULT_APPEARANCE_PREFERENCES: AppearancePreferences =
  Object.freeze({
    mode: "system",
    preset: "standard",
    ...APPEARANCE_PRESETS.standard,
  });

const appearancePreferencesSchema = z
  .object({
    mode: z.enum(["system", "light", "dark"]),
    preset: z.enum(["soft", "standard", "clear", "custom"]),
    brightness: z
      .number()
      .finite()
      .min(APPEARANCE_ADJUSTMENT_LIMITS.brightness.min)
      .max(APPEARANCE_ADJUSTMENT_LIMITS.brightness.max),
    contrast: z
      .number()
      .finite()
      .min(APPEARANCE_ADJUSTMENT_LIMITS.contrast.min)
      .max(APPEARANCE_ADJUSTMENT_LIMITS.contrast.max),
    grayscale: z
      .number()
      .finite()
      .min(APPEARANCE_ADJUSTMENT_LIMITS.grayscale.min)
      .max(APPEARANCE_ADJUSTMENT_LIMITS.grayscale.max),
    sepia: z.number().finite().min(0).max(100),
  })
  .strict()
  .superRefine((preferences, context) => {
    if (preferences.preset === "custom") {
      return;
    }
    const preset = APPEARANCE_PRESETS[preferences.preset];
    for (const key of [
      "brightness",
      "contrast",
      "grayscale",
      "sepia",
    ] as const) {
      if (preferences[key] !== preset[key]) {
        context.addIssue({
          code: "custom",
          path: [key],
          message: `${key} must match the ${preferences.preset} preset`,
        });
      }
    }
  });

export function parseAppearancePreferences(
  value: unknown,
): AppearancePreferences {
  return appearancePreferencesSchema.parse(value);
}
