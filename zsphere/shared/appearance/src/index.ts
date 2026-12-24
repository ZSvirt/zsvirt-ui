export type {
  AppearanceController,
  AppearancePreferences,
  AppearancePreset,
  AppearancePreferenceMode,
  AppearanceSnapshot,
  AppearanceStatus,
  EffectiveAppearance,
  EffectiveAppearanceMode,
  InitializeAppearanceOptions,
} from "./contracts";
export { adjustColorForAppearance } from "./canvas-colors";
export {
  APPEARANCE_ADJUSTMENT_LIMITS,
  APPEARANCE_PRESETS,
  APPEARANCE_STORAGE_KEY,
  DEFAULT_APPEARANCE_PREFERENCES,
  parseAppearancePreferences,
} from "./preferences";
export { appearance } from "./runtime";
export {
  connectAppearanceWindow,
  receiveAppearanceFromOpener,
} from "./window-sync";
