import { DARK_READER_BRAND_FIX_CSS } from "./darkreader-brand-fixes";

/**
 * Dark Reader 4.9.131 flattens Tailwind's color-mix alpha when it converts the
 * design-system mask color. Restore the intended fixed translucent dark mask
 * without applying opacity to the overlay element or excluding dialog content.
 * Legacy overlays without the neutral design-system marker remain untouched.
 */
export const DARK_READER_OVERLAY_FIX_CSS = `
html:root[data-zsv-appearance-brand] [data-overlay-mask] {
  background-color: rgba(0, 0, 0, 0.3) !important;
}`.trim();

const DARK_READER_NEUTRAL_HOVER_FIX_CSS = [100, 200, 300, 400]
  .map(
    (shade) =>
      `html:root[data-zsv-appearance-brand] .hover\\:bg-neutral-${shade}:hover {\n  background-color: var(--darkreader-bg--color-neutral-${shade}) !important;\n}`,
  )
  .join("\n");

// Keep personal-menu hover consistent; the nested settings item stays transparent.
const DARK_READER_PERSONAL_MENU_FIX_CSS = `
html:root[data-zsv-appearance-brand] [data-personal-menu] > [role="menuitem"][data-highlighted]:not([data-disabled]),
html:root[data-zsv-appearance-brand] [data-personal-menu] [data-appearance-menu]:is(:hover, :focus-within) {
  background-color: oklch(from var(--darkreader-bg--color-neutral-400) l 0 h) !important;
}`.trim();

// The mode thumbnails retain their illustrative palettes during dark previews.
const DARK_READER_MODE_PREVIEW_FIX_CSS = `
html:root[data-zsv-appearance-brand] [data-theme-mode-preview] [data-preview-palette="light"] {
  background-color: var(--color-neutral-0) !important;
  color: var(--color-neutral-200) !important;
}
html:root[data-zsv-appearance-brand] [data-theme-mode-preview] [data-preview-palette="dark"] {
  background-color: var(--color-neutral-800) !important;
  color: var(--color-neutral-700) !important;
}
html:root[data-zsv-appearance-brand] [data-theme-mode-preview] .bg-current { background-color: currentColor !important; }
html:root[data-zsv-appearance-brand] [data-theme-mode-preview] .border-current { border-color: currentColor !important; }
html:root[data-zsv-appearance-brand] [data-preview-palette="light"] [data-preview-part="header"] { background-color: var(--color-theme-600) !important; }
html:root[data-zsv-appearance-brand] [data-preview-palette="dark"] [data-preview-part="header"] { background-color: var(--color-theme-700) !important; }
`.trim();

export const DARK_READER_FIX_CSS = [
  DARK_READER_BRAND_FIX_CSS,
  DARK_READER_NEUTRAL_HOVER_FIX_CSS,
  DARK_READER_PERSONAL_MENU_FIX_CSS,
  DARK_READER_OVERLAY_FIX_CSS,
  DARK_READER_MODE_PREVIEW_FIX_CSS,
].join("\n");
