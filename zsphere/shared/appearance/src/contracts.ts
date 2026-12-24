export type AppearancePreferenceMode = "system" | "light" | "dark";

export type AppearancePreset = "soft" | "standard" | "clear" | "custom";

export type EffectiveAppearanceMode = "light" | "dark";

export interface AppearancePreferences {
  mode: AppearancePreferenceMode;
  preset: AppearancePreset;
  brightness: number;
  contrast: number;
  grayscale: number;
  sepia: number;
}

export interface EffectiveAppearance {
  mode: EffectiveAppearanceMode;
  brightness: number;
  contrast: number;
  grayscale: number;
  sepia: number;
}

export type AppearanceStatus =
  | "off"
  | "loading"
  | "active"
  | "blocked"
  | "error";

export interface AppearanceSnapshot {
  preferences: AppearancePreferences;
  effective: EffectiveAppearance;
  status: AppearanceStatus;
  errorCode?: string;
  theme: string;
}

export interface InitializeAppearanceOptions {
  platformTheme?: string;
  preferences?: AppearancePreferences;
  persist?: boolean;
  allowedResourceOrigins?: string[];
}

export interface AppearanceController {
  getSnapshot(): AppearanceSnapshot;
  subscribe(listener: () => void): () => void;
  initialize(options?: InitializeAppearanceOptions): () => void;
  setPlatformTheme(theme: string): void;
  previewPreferences(preferences: AppearancePreferences): void;
  clearPreview(): void;
  savePreferences(preferences: AppearancePreferences): void;
  setSessionPreferences(preferences: AppearancePreferences): void;
}
