import type {
  AppearanceController,
  AppearancePreferences,
  AppearanceSnapshot,
  AppearanceStatus,
  EffectiveAppearance,
  EffectiveAppearanceMode,
  InitializeAppearanceOptions,
} from "./contracts";
import { DARK_READER_FIX_CSS } from "./darkreader-fixes";
import {
  APPEARANCE_STORAGE_KEY,
  DEFAULT_APPEARANCE_PREFERENCES,
  parseAppearancePreferences,
} from "./preferences";

const DEFAULT_PLATFORM_THEME = "blue";
const DARK_READER_OWNER = Symbol.for("@zstack/zsphere-appearance/owner");
const ACTIVATION_TIMEOUT_MS = 1500;
const ACTIVATION_POLL_MS = 20;
const DARK_UPDATE_INTERVAL_MS = 80;
const APPLY_MEASURE_NAME = "zsv-appearance-apply";
let nextProbeId = 0;

type DarkReaderModule = typeof import("darkreader");
const DYNAMIC_THEME_FIXES = {
  invert: [],
  css: DARK_READER_FIX_CSS,
  // Preserve the telemetry illustration's original SVG fill/stroke colors.
  ignoreInlineStyle: [
    "[data-telemetry-illustration]",
    "[data-telemetry-illustration] *",
  ],
  ignoreImageAnalysis: [],
  disableStyleSheetsProxy: false,
  ignoreCSSUrl: [],
} satisfies NonNullable<Parameters<DarkReaderModule["enable"]>[1]>;

interface PendingDarkAppearance {
  version: number;
  effective: EffectiveAppearance;
}

class AppearanceRuntime implements AppearanceController {
  private readonly listeners = new Set<() => void>();
  private snapshot: AppearanceSnapshot;
  private preferences: AppearancePreferences = {
    ...DEFAULT_APPEARANCE_PREFERENCES,
  };
  private preferencePreview: AppearancePreferences | null = null;
  private platformTheme = DEFAULT_PLATFORM_THEME;
  private systemMode: EffectiveAppearanceMode = "light";
  private engineStatus: AppearanceStatus = "off";
  private diagnosticCode: string | undefined;
  private persist = true;
  private allowedResourceOrigins = new Set<string>();
  private sessionToken: symbol | null = null;
  private applicationVersion = 0;
  private darkReaderPromise: Promise<DarkReaderModule> | null = null;
  private darkReaderModule: DarkReaderModule | null = null;
  private engineEnabledByUs = false;
  private ownedDarkReaderMarker: Element | null = null;
  private matchMediaQuery: MediaQueryList | null = null;
  private storageListener: ((event: StorageEvent) => void) | null = null;
  private activeProbeCleanup: (() => void) | null = null;
  private pendingDarkAppearance: PendingDarkAppearance | null = null;
  private darkUpdateTimer: number | null = null;
  private appearanceModeTransitionVersion = 0;

  constructor() {
    this.snapshot = this.createSnapshot();
  }

  getSnapshot = (): AppearanceSnapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  initialize = (options: InitializeAppearanceOptions = {}): (() => void) => {
    const platformTheme = parsePlatformTheme(
      options.platformTheme ?? DEFAULT_PLATFORM_THEME,
    );
    const persist = options.persist ?? true;
    const allowedResourceOrigins = parseAllowedOrigins(
      options.allowedResourceOrigins ?? [],
    );
    const providedPreferences = options.preferences
      ? parseAppearancePreferences(options.preferences)
      : null;

    this.endSession();

    const token = Symbol("appearance-session");
    this.sessionToken = token;
    this.platformTheme = platformTheme;
    this.preferencePreview = null;
    this.persist = persist;
    this.allowedResourceOrigins = allowedResourceOrigins;
    this.engineStatus = "off";
    this.diagnosticCode = undefined;

    this.systemMode = getSystemMode();
    this.preferences = providedPreferences
      ? providedPreferences
      : this.persist
        ? this.readStoredPreferences()
        : { ...DEFAULT_APPEARANCE_PREFERENCES };

    if (typeof window !== "undefined") {
      if (typeof window.matchMedia === "function") {
        this.matchMediaQuery = window.matchMedia(
          "(prefers-color-scheme: dark)",
        );
        this.systemMode = this.matchMediaQuery.matches ? "dark" : "light";
        this.matchMediaQuery.addEventListener(
          "change",
          this.handleSystemModeChange,
        );
      }

      if (this.persist) {
        this.storageListener = this.handleStorage;
        window.addEventListener("storage", this.storageListener);
      }
    }

    this.requestApply();

    return () => {
      if (this.sessionToken === token) {
        this.endSession();
      }
    };
  };

  setPlatformTheme = (theme: string): void => {
    this.platformTheme = parsePlatformTheme(theme);
    this.publish();
  };

  previewPreferences = (preferences: AppearancePreferences): void => {
    const previousEffective = this.resolveEffectiveAppearance();
    this.preferencePreview = parseAppearancePreferences(preferences);
    this.finishAppearanceUpdate(previousEffective);
  };

  clearPreview = (): void => {
    const previousEffective = this.resolveEffectiveAppearance();
    this.preferencePreview = null;
    if (this.diagnosticCode === "storage-conflict") {
      this.diagnosticCode = undefined;
    }
    this.finishAppearanceUpdate(previousEffective);
  };

  savePreferences = (preferences: AppearancePreferences): void => {
    const parsed = parseAppearancePreferences(preferences);
    if (!this.persist) {
      this.setDiagnostic("appearance-persistence-disabled");
      throw new Error("Appearance persistence is disabled for this runtime");
    }

    try {
      localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(parsed));
    } catch (error) {
      this.setDiagnostic("appearance-storage-write-failed");
      throw new Error("Failed to save appearance preferences", {
        cause: error,
      });
    }

    const previousEffective = this.resolveEffectiveAppearance();
    this.preferences = parsed;
    this.preferencePreview = null;
    this.diagnosticCode = undefined;
    this.finishAppearanceUpdate(previousEffective);
  };

  setSessionPreferences = (preferences: AppearancePreferences): void => {
    const previousEffective = this.resolveEffectiveAppearance();
    this.preferences = parseAppearancePreferences(preferences);
    this.preferencePreview = null;
    if (
      this.diagnosticCode === "storage-conflict" ||
      this.diagnosticCode === "appearance-storage-invalid"
    ) {
      this.diagnosticCode = undefined;
    }
    this.finishAppearanceUpdate(previousEffective);
  };

  private readonly handleSystemModeChange = (
    event: MediaQueryListEvent,
  ): void => {
    const previousEffective = this.resolveEffectiveAppearance();
    this.systemMode = event.matches ? "dark" : "light";
    this.finishAppearanceUpdate(previousEffective);
  };

  private readonly handleStorage = (event: StorageEvent): void => {
    if (event.key !== APPEARANCE_STORAGE_KEY) {
      return;
    }

    let nextPreferences: AppearancePreferences;
    try {
      nextPreferences = event.newValue
        ? parseAppearancePreferences(JSON.parse(event.newValue))
        : { ...DEFAULT_APPEARANCE_PREFERENCES };
    } catch {
      this.setDiagnostic("appearance-storage-invalid");
      return;
    }

    const previousEffective = this.resolveEffectiveAppearance();
    this.preferences = nextPreferences;
    this.diagnosticCode = this.preferencePreview
      ? "storage-conflict"
      : undefined;
    this.finishAppearanceUpdate(previousEffective);
  };

  private readStoredPreferences(): AppearancePreferences {
    let stored: string | null;
    try {
      stored = localStorage.getItem(APPEARANCE_STORAGE_KEY);
    } catch {
      this.diagnosticCode = "appearance-storage-read-failed";
      return { ...DEFAULT_APPEARANCE_PREFERENCES };
    }

    if (stored === null) {
      return { ...DEFAULT_APPEARANCE_PREFERENCES };
    }

    try {
      return parseAppearancePreferences(JSON.parse(stored));
    } catch {
      this.diagnosticCode = "appearance-storage-invalid";
      return { ...DEFAULT_APPEARANCE_PREFERENCES };
    }
  }

  private requestApply(): void {
    const version = ++this.applicationVersion;
    const effective = this.resolveEffectiveAppearance();
    this.clearRuntimeDiagnostic();

    if (effective.mode === "light") {
      this.cancelPendingDarkAppearance();
      this.activeProbeCleanup?.();
      this.activeProbeCleanup = null;
      this.disableOwnedEngine();
      this.engineStatus = "off";
      this.publish();
      this.finishAppearanceModeTransition();
      return;
    }

    if (this.engineEnabledByUs) {
      this.scheduleDarkAppearance({ version, effective });
      return;
    }

    void this.applyDarkAppearance(version, effective);
  }

  private scheduleDarkAppearance(pending: PendingDarkAppearance): void {
    this.pendingDarkAppearance = pending;
    this.engineStatus = "loading";
    this.publish();
    if (this.darkUpdateTimer !== null) {
      return;
    }
    this.darkUpdateTimer = window.setTimeout(() => {
      this.darkUpdateTimer = null;
      const latest = this.pendingDarkAppearance;
      this.pendingDarkAppearance = null;
      if (latest) {
        void this.applyDarkAppearance(latest.version, latest.effective);
      }
    }, DARK_UPDATE_INTERVAL_MS);
  }

  private cancelPendingDarkAppearance(): void {
    if (this.darkUpdateTimer !== null) {
      window.clearTimeout(this.darkUpdateTimer);
      this.darkUpdateTimer = null;
    }
    this.pendingDarkAppearance = null;
  }

  private async applyDarkAppearance(
    version: number,
    effective: EffectiveAppearance,
  ): Promise<void> {
    const startedAt = getPerformanceTimestamp();
    if (!hasBrowserDocument()) {
      this.setBlocked(version, "appearance-browser-unavailable");
      return;
    }

    if (!this.claimDocumentOwnership()) {
      this.setBlocked(version, "appearance-owner-conflict");
      return;
    }

    const conflictCode = this.getDarkReaderConflictCode();
    if (conflictCode) {
      this.setBlocked(version, conflictCode);
      return;
    }

    this.engineStatus = "loading";
    if (this.isCurrentApplication(version)) {
      this.publish();
    }

    let darkReader: DarkReaderModule;
    try {
      darkReader = await this.loadDarkReader();
    } catch (error) {
      console.error("[appearance] Failed to load Dark Reader", error);
      this.setEngineError(version, "appearance-engine-load-failed");
      return;
    }

    if (!this.isCurrentApplication(version)) {
      return;
    }

    const postLoadConflict = this.getDarkReaderConflictCode();
    if (postLoadConflict) {
      this.setBlocked(version, postLoadConflict);
      return;
    }

    const sessionToken = this.sessionToken;
    darkReader.setFetchMethod((url: string) =>
      this.fetchUiResource(url, sessionToken),
    );

    const probe = createActivationProbe();
    this.activeProbeCleanup?.();
    this.activeProbeCleanup = probe.cleanup;

    try {
      this.engineEnabledByUs = true;
      darkReader.enable(
        {
          mode: 1,
          brightness: effective.brightness,
          contrast: effective.contrast,
          grayscale: effective.grayscale,
          sepia: effective.sepia,
          styleSystemControls: true,
        },
        DYNAMIC_THEME_FIXES,
      );
      this.ownedDarkReaderMarker = document.querySelector(
        'meta[name="darkreader"]',
      );
    } catch (error) {
      this.disableOwnedEngine();
      probe.cleanup();
      if (this.activeProbeCleanup === probe.cleanup) {
        this.activeProbeCleanup = null;
      }
      console.error("[appearance] Failed to enable Dark Reader", error);
      this.setEngineError(version, "appearance-engine-enable-failed");
      return;
    }

    const activation = await waitForActivation(probe, () =>
      this.isCurrentApplication(version),
    );
    probe.cleanup();
    if (this.activeProbeCleanup === probe.cleanup) {
      this.activeProbeCleanup = null;
    }

    if (!this.isCurrentApplication(version)) {
      return;
    }

    if (activation === "blocked") {
      this.disableOwnedEngine();
      this.setBlocked(version, "appearance-darkreader-locked");
      return;
    }
    if (activation !== "active") {
      this.disableOwnedEngine();
      this.setEngineError(version, "appearance-activation-timeout");
      return;
    }

    this.engineStatus = "active";
    recordAppearanceApply(startedAt);
    this.publish();
    this.finishAppearanceModeTransition();
  }

  private loadDarkReader(): Promise<DarkReaderModule> {
    if (!this.darkReaderPromise) {
      this.darkReaderPromise = import("darkreader")
        .then((module) => {
          this.darkReaderModule = module;
          return module;
        })
        .catch((error: unknown) => {
          this.darkReaderPromise = null;
          throw error;
        });
    }
    return this.darkReaderPromise;
  }

  private async fetchUiResource(
    rawUrl: string,
    sessionToken: symbol | null,
  ): Promise<Response> {
    try {
      const url = new URL(rawUrl, document.baseURI);
      if (!this.allowedResourceOrigins.has(url.origin)) {
        throw new Error(`Resource origin is not allowed: ${url.origin}`);
      }
      const response = await window.fetch(url.href, {
        credentials:
          url.origin === window.location.origin ? "same-origin" : "omit",
        redirect: "error",
      });
      if (!response.ok) {
        throw new Error(
          `Resource request failed with status ${response.status}`,
        );
      }
      return response;
    } catch (error) {
      if (
        this.sessionToken === sessionToken &&
        this.resolveEffectiveAppearance().mode === "dark"
      ) {
        this.setDiagnostic("appearance-resource-fetch-failed");
      }
      throw error;
    }
  }

  private claimDocumentOwnership(): boolean {
    const ownerHost = document as unknown as Record<symbol, unknown>;
    const currentOwner = ownerHost[DARK_READER_OWNER];
    if (currentOwner && currentOwner !== this) {
      return false;
    }
    ownerHost[DARK_READER_OWNER] = this;
    return true;
  }

  private releaseDocumentOwnership(): void {
    if (typeof document === "undefined") {
      return;
    }
    const ownerHost = document as unknown as Record<symbol, unknown>;
    if (ownerHost[DARK_READER_OWNER] === this) {
      delete ownerHost[DARK_READER_OWNER];
    }
  }

  private getDarkReaderConflictCode(): string | undefined {
    if (document.querySelector('meta[name="darkreader-lock"]')) {
      return "appearance-darkreader-locked";
    }
    const marker = document.querySelector('meta[name="darkreader"]');
    if (
      marker &&
      marker !== this.ownedDarkReaderMarker &&
      !this.engineEnabledByUs
    ) {
      return "appearance-darkreader-instance-conflict";
    }
    return undefined;
  }

  private disableOwnedEngine(): void {
    if (this.engineEnabledByUs && this.darkReaderModule) {
      this.darkReaderModule.disable();
    }
    this.engineEnabledByUs = false;
    this.ownedDarkReaderMarker = null;
  }

  private setBlocked(version: number, errorCode: string): void {
    if (!this.isCurrentApplication(version)) {
      return;
    }
    this.engineStatus = "blocked";
    this.diagnosticCode = errorCode;
    this.publish();
    this.finishAppearanceModeTransition();
  }

  private setEngineError(version: number, errorCode: string): void {
    if (!this.isCurrentApplication(version)) {
      return;
    }
    this.engineStatus = "error";
    this.diagnosticCode = errorCode;
    this.publish();
    this.finishAppearanceModeTransition();
  }

  private markAppearanceModeTransition(): void {
    if (typeof document === "undefined") {
      return;
    }
    this.appearanceModeTransitionVersion += 1;
    document.documentElement.dataset.zsvAppearanceSwitching = "";
  }

  private finishAppearanceModeTransition(): void {
    if (
      typeof document === "undefined" ||
      !document.documentElement.hasAttribute("data-zsv-appearance-switching")
    ) {
      return;
    }

    const version = this.appearanceModeTransitionVersion;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (version === this.appearanceModeTransitionVersion) {
          delete document.documentElement.dataset.zsvAppearanceSwitching;
        }
      });
    });
  }

  private setDiagnostic(errorCode: string): void {
    this.diagnosticCode = errorCode;
    this.publish();
  }

  private finishAppearanceUpdate(previousEffective: EffectiveAppearance): void {
    if (previousEffective.mode !== this.resolveEffectiveAppearance().mode) {
      this.markAppearanceModeTransition();
    }

    if (
      effectiveAppearancesEqual(
        previousEffective,
        this.resolveEffectiveAppearance(),
      ) &&
      (this.engineStatus === "active" ||
        this.engineStatus === "off" ||
        this.engineStatus === "loading")
    ) {
      this.publish();
      return;
    }
    this.requestApply();
  }

  private clearRuntimeDiagnostic(): void {
    if (
      this.diagnosticCode === "appearance-browser-unavailable" ||
      this.diagnosticCode === "appearance-owner-conflict" ||
      this.diagnosticCode === "appearance-darkreader-locked" ||
      this.diagnosticCode === "appearance-darkreader-instance-conflict" ||
      this.diagnosticCode === "appearance-engine-load-failed" ||
      this.diagnosticCode === "appearance-engine-enable-failed" ||
      this.diagnosticCode === "appearance-resource-fetch-failed" ||
      this.diagnosticCode === "appearance-activation-timeout"
    ) {
      this.diagnosticCode = undefined;
    }
  }

  private isCurrentApplication(version: number): boolean {
    return this.sessionToken !== null && version === this.applicationVersion;
  }

  private endSession(): void {
    this.applicationVersion += 1;
    this.sessionToken = null;
    this.cancelPendingDarkAppearance();
    this.matchMediaQuery?.removeEventListener(
      "change",
      this.handleSystemModeChange,
    );
    this.matchMediaQuery = null;
    if (this.storageListener && typeof window !== "undefined") {
      window.removeEventListener("storage", this.storageListener);
    }
    this.storageListener = null;
    this.activeProbeCleanup?.();
    this.activeProbeCleanup = null;
    this.disableOwnedEngine();
    this.releaseDocumentOwnership();
    this.preferencePreview = null;
    this.engineStatus = "off";
    this.diagnosticCode = undefined;
    this.publish();
  }

  private resolveEffectiveAppearance(): EffectiveAppearance {
    const preferences = this.preferencePreview ?? this.preferences;
    const mode =
      preferences.mode === "system" ? this.systemMode : preferences.mode;
    return {
      mode,
      brightness: preferences.brightness,
      contrast: preferences.contrast,
      grayscale: preferences.grayscale,
      sepia: preferences.sepia,
    };
  }

  private createSnapshot(): AppearanceSnapshot {
    const status =
      this.engineStatus === "blocked"
        ? "blocked"
        : this.diagnosticCode && this.diagnosticCode !== "storage-conflict"
          ? "error"
          : this.engineStatus;
    return {
      preferences: this.preferencePreview ?? this.preferences,
      effective: this.resolveEffectiveAppearance(),
      status,
      ...(this.diagnosticCode ? { errorCode: this.diagnosticCode } : {}),
      theme: this.platformTheme,
    };
  }

  private publish(): void {
    const next = this.createSnapshot();
    if (snapshotsEqual(this.snapshot, next)) {
      return;
    }
    this.snapshot = next;
    this.listeners.forEach((listener) => listener());
  }
}

function parsePlatformTheme(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error("Platform theme must be a non-empty string");
  }
  return value;
}

function parseAllowedOrigins(origins: string[]): Set<string> {
  const allowed = new Set<string>();
  if (typeof window !== "undefined") {
    allowed.add(window.location.origin);
  }
  origins.forEach((origin) => {
    const parsed = new URL(origin);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      parsed.pathname !== "/" ||
      parsed.search !== "" ||
      parsed.hash !== ""
    ) {
      throw new Error(`Invalid UI resource origin: ${origin}`);
    }
    allowed.add(parsed.origin);
  });
  return allowed;
}

function getSystemMode(): EffectiveAppearanceMode {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function hasBrowserDocument(): boolean {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

function getPerformanceTimestamp(): number | undefined {
  return typeof performance === "undefined" ? undefined : performance.now();
}

function recordAppearanceApply(startedAt: number | undefined): void {
  if (
    startedAt === undefined ||
    typeof performance === "undefined" ||
    typeof performance.measure !== "function"
  ) {
    return;
  }
  performance.clearMeasures(APPLY_MEASURE_NAME);
  performance.measure(APPLY_MEASURE_NAME, {
    start: startedAt,
    end: performance.now(),
  });
}

interface ActivationProbe {
  initialColor: string;
  element: HTMLElement;
  cleanup: () => void;
}

function createActivationProbe(): ActivationProbe {
  const probeId = `zstack-appearance-probe-${++nextProbeId}`;
  const style = document.createElement("style");
  style.dataset.zstackAppearanceProbe = probeId;
  style.textContent = `#${probeId} { color: rgb(17, 34, 51); background-color: rgb(250, 251, 252); }`;
  const element = document.createElement("span");
  element.id = probeId;
  element.setAttribute("aria-hidden", "true");
  element.style.cssText =
    "position:fixed;left:-10000px;top:-10000px;visibility:hidden;pointer-events:none";
  document.head.appendChild(style);
  (document.body ?? document.documentElement).appendChild(element);
  const initialColor = getComputedStyle(element).color;
  return {
    initialColor,
    element,
    cleanup: () => {
      style.remove();
      element.remove();
    },
  };
}

async function waitForActivation(
  probe: ActivationProbe,
  isCurrent: () => boolean,
): Promise<"active" | "blocked" | "stale" | "timeout"> {
  const deadline = Date.now() + ACTIVATION_TIMEOUT_MS;
  while (Date.now() <= deadline) {
    if (!isCurrent()) {
      return "stale";
    }
    if (document.querySelector('meta[name="darkreader-lock"]')) {
      return "blocked";
    }
    const markerPresent =
      document.querySelector('meta[name="darkreader"]') !== null;
    const transformed =
      getComputedStyle(probe.element).color !== probe.initialColor;
    if (markerPresent && transformed) {
      return "active";
    }
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, ACTIVATION_POLL_MS);
    });
  }
  return "timeout";
}

function snapshotsEqual(
  previous: AppearanceSnapshot,
  next: AppearanceSnapshot,
): boolean {
  return (
    previous.preferences === next.preferences &&
    previous.effective.mode === next.effective.mode &&
    previous.effective.brightness === next.effective.brightness &&
    previous.effective.contrast === next.effective.contrast &&
    previous.effective.grayscale === next.effective.grayscale &&
    previous.effective.sepia === next.effective.sepia &&
    previous.status === next.status &&
    previous.errorCode === next.errorCode &&
    previous.theme === next.theme
  );
}

function effectiveAppearancesEqual(
  previous: EffectiveAppearance,
  next: EffectiveAppearance,
): boolean {
  return (
    previous.mode === next.mode &&
    previous.brightness === next.brightness &&
    previous.contrast === next.contrast &&
    previous.grayscale === next.grayscale &&
    previous.sepia === next.sepia
  );
}

export const appearance: AppearanceController = new AppearanceRuntime();
