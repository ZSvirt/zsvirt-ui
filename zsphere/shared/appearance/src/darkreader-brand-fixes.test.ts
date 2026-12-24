import { describe, expect, it } from "vitest";

import { DARK_READER_BRAND_FIX_CSS } from "./darkreader-brand-fixes";
import { DARK_READER_FIX_CSS } from "./darkreader-fixes";

describe("DARK_READER_BRAND_FIX_CSS", () => {
  it("maps all brand roles to grayscale-aware private palettes", () => {
    const shades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
    expect(DARK_READER_BRAND_FIX_CSS).toContain(
      "html:root[data-zsv-appearance-brand], html:root[data-zsv-appearance-brand] body {",
    );
    for (const shade of shades) {
      const backgroundSource =
        shade <= 300
          ? `--zsv-brand-dark-color-${shade}`
          : `--zsv-brand-color-${shade}`;
      expect(DARK_READER_BRAND_FIX_CSS).toContain(
        `--darkreader-bg--color-${shade}: var(${backgroundSource}) !important;`,
      );
      expect(DARK_READER_BRAND_FIX_CSS).toContain(
        `--darkreader-text--color-theme-${shade}: var(--zsv-brand-dark-color-${shade}) !important;`,
      );
      expect(DARK_READER_BRAND_FIX_CSS).toContain(
        `--darkreader-border--color-theme-${shade}: var(${backgroundSource}) !important;`,
      );
      expect(DARK_READER_BRAND_FIX_CSS).toContain(
        `--darkreader-bg--rgb-color-${shade}: var(${shade <= 300 ? `--zsv-brand-dark-rgb-color-${shade}` : `--zsv-brand-rgb-color-${shade}`}) !important;`,
      );
      expect(DARK_READER_BRAND_FIX_CSS).toContain(
        `--darkreader-text--rgb-color-${shade}: var(--zsv-brand-dark-rgb-color-${shade}) !important;`,
      );
    }
    expect(DARK_READER_BRAND_FIX_CSS).toContain(
      "--darkreader-bg--color-ai-100: var(--zsv-brand-dark-color-ai-100) !important;",
    );
    expect(DARK_READER_BRAND_FIX_CSS).toContain(
      "--darkreader-text--color-theme-ai-200: var(--zsv-brand-dark-color-ai-200) !important;",
    );
  });

  it("keeps neutral and status colors convertible except inverse brand text", () => {
    expect(DARK_READER_BRAND_FIX_CSS).not.toContain(
      "--darkreader-bg--neutral-0",
    );
    expect(DARK_READER_BRAND_FIX_CSS).not.toContain(
      "--darkreader-bg--color-neutral-0",
    );
    expect(DARK_READER_BRAND_FIX_CSS).not.toContain("--danger-");
    expect(DARK_READER_BRAND_FIX_CSS).not.toContain("--alert-");
    expect(DARK_READER_BRAND_FIX_CSS).not.toContain("--positive-");
    expect(DARK_READER_BRAND_FIX_CSS).toContain(
      "--darkreader-text--neutral-0: var(--neutral-0) !important;",
    );
    expect(DARK_READER_BRAND_FIX_CSS).toContain(
      "--darkreader-text--color-neutral-0: var(--color-neutral-0) !important;",
    );
  });

  it("maps neutral hover utilities to Dark Reader colors", () => {
    for (const shade of [100, 200, 300, 400]) {
      expect(DARK_READER_FIX_CSS).toContain(
        `html:root[data-zsv-appearance-brand] .hover\\:bg-neutral-${shade}:hover`,
      );
      expect(DARK_READER_FIX_CSS).toContain(
        `background-color: var(--darkreader-bg--color-neutral-${shade}) !important;`,
      );
    }
  });
});
