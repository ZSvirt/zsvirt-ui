const BRAND_SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;
const DARK_BACKGROUND_SHADES = new Set([50, 100, 200, 300]);

const declaration = (derived: string, source: string) =>
  `  ${derived}: var(${source}) !important;`;

const roleDeclarations = (
  variable: string,
  sources: { surface: string; text: string },
) => [
  declaration(`--darkreader-bg${variable}`, sources.surface),
  declaration(`--darkreader-bgimg${variable}`, sources.surface),
  declaration(`--darkreader-border${variable}`, sources.surface),
  declaration(`--darkreader-text${variable}`, sources.text),
];

const colorRoleDeclarations = (variable: string, shade: number) => {
  const darkVariable = `--zsv-brand-dark-color-${shade}`;
  return roleDeclarations(variable, {
    surface: DARK_BACKGROUND_SHADES.has(shade)
      ? darkVariable
      : `--zsv-brand-color-${shade}`,
    text: darkVariable,
  });
};

const aiRoleDeclarations = (variable: string, shade: 100 | 200) => {
  const darkVariable = `--zsv-brand-dark-color-ai-${shade}`;
  return roleDeclarations(variable, {
    surface: darkVariable,
    text: darkVariable,
  });
};

const rgbRoleDeclarations = (variable: string, shade: number) => {
  const darkVariable = `--zsv-brand-dark-rgb-color-${shade}`;
  return roleDeclarations(variable, {
    surface: DARK_BACKGROUND_SHADES.has(shade)
      ? darkVariable
      : `--zsv-brand-rgb-color-${shade}`,
    text: darkVariable,
  });
};

/**
 * Dark Reader 4.9.131 rewrites custom-property consumers to the four
 * `--darkreader-*${originalName}` forms below. The override stylesheet is not
 * analyzed again. Background/border roles use the private dark 50-300 shades
 * for readable dark surfaces, while solid 400-900 colors retain the brand hue.
 * Text and RGB roles use the matching private dark shade for dark-background
 * contrast. The Host applies grayscale once to these private palettes, leaving
 * brightness/contrast/sepia protection intact. References track current colors.
 *
 * This is intentionally a narrow product contract. Neutral and semantic
 * status colors still participate in Dynamic Theme conversion. Only inverse
 * text on solid brand colors keeps the original white token so brightness and
 * filters cannot reduce its readability.
 */
export const DARK_READER_BRAND_FIX_CSS = [
  "html:root[data-zsv-appearance-brand], html:root[data-zsv-appearance-brand] body {",
  ...BRAND_SHADES.flatMap((shade) =>
    [`--color-${shade}`, `--color-theme-${shade}`].flatMap((variable) =>
      colorRoleDeclarations(variable, shade),
    ),
  ),
  ...([100, 200] as const).flatMap((shade) =>
    [`--color-ai-${shade}`, `--color-theme-ai-${shade}`].flatMap((variable) =>
      aiRoleDeclarations(variable, shade),
    ),
  ),
  ...BRAND_SHADES.flatMap((shade) =>
    rgbRoleDeclarations(`--rgb-color-${shade}`, shade),
  ),
  ...([100, 200] as const).flatMap((shade) =>
    roleDeclarations(`--rgb-color-ai-${shade}`, {
      surface: `--zsv-brand-dark-rgb-color-ai-${shade}`,
      text: `--zsv-brand-dark-rgb-color-ai-${shade}`,
    }),
  ),
  "  --darkreader-text--neutral-0: var(--neutral-0) !important;",
  "  --darkreader-text--color-neutral-0: var(--color-neutral-0) !important;",
  "}",
].join("\n");
