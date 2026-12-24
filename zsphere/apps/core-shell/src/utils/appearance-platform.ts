import {
  adjustColorForAppearance,
  appearance,
} from "@zstack/zsphere-appearance";
import { platformStore } from "@zstack/zsphere-platform-store";

import darkBlue from "../../public/color/dark/blue.json";
import darkGreen from "../../public/color/dark/green.json";
import darkPurple from "../../public/color/dark/purple.json";
import darkRed from "../../public/color/dark/red.json";
import darkTeal from "../../public/color/dark/teal.json";
import darkViolet from "../../public/color/dark/violet.json";
import darkYellowGreen from "../../public/color/dark/yellow-green.json";
import darkYellow from "../../public/color/dark/yellow.json";
import blue from "../../public/color/light/blue.json";
import green from "../../public/color/light/green.json";
import neutral from "../../public/color/light/neutral.json";
import purple from "../../public/color/light/purple.json";
import red from "../../public/color/light/red.json";
import semantic from "../../public/color/light/semantic.json";
import teal from "../../public/color/light/teal.json";
import violet from "../../public/color/light/violet.json";
import yellow_green from "../../public/color/light/yellow-green.json";
import yellow from "../../public/color/light/yellow.json";

declare const __ZSV_APPEARANCE_RESOURCE_ORIGINS__: string[];
const brands: Record<string, Record<string, string>> = {
  blue: blue,
  green: green,
  purple: purple,
  red: red,
  teal: teal,
  violet: violet,
  yellow: yellow,
  "yellow-green": yellow_green,
};
const darkBrands: Record<string, Record<string, string>> = {
  blue: darkBlue,
  green: darkGreen,
  purple: darkPurple,
  red: darkRed,
  teal: darkTeal,
  violet: darkViolet,
  yellow: darkYellow,
  "yellow-green": darkYellowGreen,
};

const toRgb = (value: string) =>
  [1, 3, 5]
    .map((offset) => parseInt(value.slice(offset, offset + 2), 16))
    .join(",");

/** The existing public palettes are the source of the platform's brand colors.
 * Import them once so network response timing cannot overwrite current colors.
 */
export function applyPlatformBrand(theme: string, grayscale = 0) {
  const brand = Object.hasOwn(brands, theme) ? brands[theme] : undefined;
  if (!brand) {
    throw new Error(`Unsupported platform appearance theme: ${theme}`);
  }
  const darkBrand = darkBrands[theme];
  if (!darkBrand) {
    throw new Error(`Unsupported dark platform appearance theme: ${theme}`);
  }
  const colors = { ...neutral, ...semantic, ...brand };
  const applyGrayscale = (color: string) =>
    adjustColorForAppearance(color, {
      mode: "dark",
      brightness: 100,
      contrast: 100,
      grayscale,
      sepia: 0,
    });
  const variables: Record<string, string> = {};
  for (const [name, value] of Object.entries(colors)) {
    if (!/^#[0-9a-f]{6}$/i.test(value)) {
      throw new Error(`Invalid palette color: ${name}`);
    }
    const cssName = name.replace("@", "--");
    variables[cssName] = value;
    const tailwindName = cssName.startsWith("--color-ai-")
      ? cssName.replace("--color-ai-", "--color-theme-ai-")
      : cssName.startsWith("--color-")
        ? cssName.replace("--color-", "--color-theme-")
        : cssName.replace("--", "--color-");
    variables[tailwindName] = value;
    variables[name.replace("@", "--rgb-")] = toRgb(value);
  }
  // Only the Dark Reader overrides consume these filtered brand colors.
  // Keep the public light palette untouched to avoid applying grayscale twice.
  for (const [name, value] of Object.entries(brand)) {
    const filtered = applyGrayscale(value);
    variables[name.replace("@", "--zsv-brand-")] = filtered;
    variables[name.replace("@", "--zsv-brand-rgb-")] = toRgb(filtered);
  }
  for (const [name, value] of Object.entries(darkBrand)) {
    if (!/^@color-(?:50|100|200|300|400|500|600|700|800|900)$/.test(name)) {
      throw new Error(`Invalid dark brand variable: ${name}`);
    }
    if (!/^#[0-9a-f]{6}$/i.test(value)) {
      throw new Error(`Invalid dark brand color: ${name}`);
    }
    const shade = name.replace("@color-", "");
    const filtered = applyGrayscale(value);
    variables[`--zsv-brand-dark-color-${shade}`] = filtered;
    variables[`--zsv-brand-dark-rgb-color-${shade}`] = toRgb(filtered);
  }
  // Dark palette has no AI entries. AI background roles deliberately reuse the
  // corresponding dark 100/200 shade instead of falling back at runtime.
  for (const shade of [100, 200]) {
    variables[`--zsv-brand-dark-color-ai-${shade}`] =
      variables[`--zsv-brand-dark-color-${shade}`];
    variables[`--zsv-brand-dark-rgb-color-ai-${shade}`] =
      variables[`--zsv-brand-dark-rgb-color-${shade}`];
  }
  // Keep one light public palette. The private dark brand role variables are
  // consumed only by the centralized Dark Reader fix; writing the dark palette
  // back to --color-* would make Dynamic Theme transform it a second time.
  let style = document.querySelector<HTMLStyleElement>(
    "style[data-zsv-appearance-brand]",
  );
  if (!style) {
    style = document.createElement("style");
    style.dataset.zsvAppearanceBrand = "";
    document.head.appendChild(style);
  }
  for (const name of Object.keys(variables)) {
    document.body.style.removeProperty(name);
    document.documentElement.style.removeProperty(name);
  }
  style.textContent = `html:root { ${Object.entries(variables)
    .map(([name, value]) => `${name}: ${value};`)
    .join("\n")} }`;
  document.documentElement.dataset.zsvAppearanceBrand = theme;
  document.body.classList.remove("dark");
  document.documentElement.classList.remove("dark");
}

export function startPlatformAppearance() {
  const initial = platformStore.getState().themeConfig;
  if (initial?.themeColor && !Object.hasOwn(brands, initial.themeColor)) {
    // Reject corrupt cached identifiers visibly instead of throwing before React
    // can render an error page on every subsequent reload.
    console.error("[appearance] Invalid cached platform theme; cache cleared");
    platformStore.setState({ themeConfig: {} });
    localStorage.removeItem("themeConfig");
    window.location.replace("/exception/500");
    return () => {};
  }
  let appliedTheme = initial?.themeColor || "blue";
  let appliedGrayscale = 0;
  applyPlatformBrand(appliedTheme);
  const isChildConsole =
    Boolean(window.opener) && location.pathname.startsWith("/novnc");
  const stopRuntime = appearance.initialize({
    persist: !isChildConsole,
    platformTheme: appliedTheme,
    allowedResourceOrigins:
      typeof __ZSV_APPEARANCE_RESOURCE_ORIGINS__ === "undefined"
        ? []
        : __ZSV_APPEARANCE_RESOURCE_ORIGINS__,
  });
  const observeAppearance = () => {
    const { theme, status, effective, errorCode } = appearance.getSnapshot();
    document.documentElement.dataset.zsvAppearanceStatus = status;
    document.documentElement.dataset.zsvAppearance = JSON.stringify(effective);
    if (errorCode) {
      document.documentElement.dataset.zsvAppearanceError = errorCode;
    } else {
      delete document.documentElement.dataset.zsvAppearanceError;
    }
    if (status === "active") {
      const measures = performance.getEntriesByName("zsv-appearance-apply");
      const latest = measures[measures.length - 1];
      if (latest) {
        document.documentElement.dataset.zsvAppearanceApplyMs =
          latest.duration.toFixed(1);
      }
    }
    const grayscale = effective.mode === "dark" ? effective.grayscale : 0;
    if (theme !== appliedTheme || grayscale !== appliedGrayscale) {
      applyPlatformBrand(theme, grayscale);
      appliedTheme = theme;
      appliedGrayscale = grayscale;
    }
  };
  const stopAppearance = appearance.subscribe(observeAppearance);
  observeAppearance();
  const stopPlatform = platformStore.subscribe((state, previous) => {
    if (
      !isChildConsole &&
      state.themeConfig !== previous.themeConfig &&
      state.themeConfig
    ) {
      appearance.setPlatformTheme(state.themeConfig.themeColor || "blue");
    }
  });
  return () => {
    stopPlatform();
    stopAppearance();
    stopRuntime();
  };
}
