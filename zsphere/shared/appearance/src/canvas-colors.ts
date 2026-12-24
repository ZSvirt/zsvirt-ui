import type { EffectiveAppearance } from "./contracts";

const HEX_COLOR = /^#([0-9a-f]{6})$/i;
const LUMINANCE = [0.2126, 0.7152, 0.0722] as const;
const SEPIA_MATRIX = [
  [0.393, 0.769, 0.189],
  [0.349, 0.686, 0.168],
  [0.272, 0.534, 0.131],
] as const;

/**
 * Applies the appearance controls to a canvas-owned sRGB color.
 * Light mode keeps source colors unchanged because filters are dark-only.
 */
export function adjustColorForAppearance(
  color: string,
  appearance: EffectiveAppearance,
): string {
  const match = HEX_COLOR.exec(color);
  if (!match) {
    throw new Error(`Canvas appearance requires a 6-digit hex color: ${color}`);
  }
  if (appearance.mode === "light") {
    return color;
  }

  let channels = [0, 2, 4].map(
    (offset) => Number.parseInt(match[1].slice(offset, offset + 2), 16) / 255,
  );
  const brightness = appearance.brightness / 100;
  const contrast = appearance.contrast / 100;
  channels = channels.map(
    (channel) => (channel * brightness - 0.5) * contrast + 0.5,
  );

  const grayscaleAmount = appearance.grayscale / 100;
  const gray = channels.reduce(
    (sum, channel, index) => sum + channel * LUMINANCE[index],
    0,
  );
  channels = channels.map(
    (channel) => channel * (1 - grayscaleAmount) + gray * grayscaleAmount,
  );

  const sepiaAmount = appearance.sepia / 100;
  const sepiaChannels = SEPIA_MATRIX.map((row) =>
    row.reduce(
      (sum, coefficient, index) => sum + coefficient * channels[index],
      0,
    ),
  );
  channels = channels.map(
    (channel, index) =>
      channel * (1 - sepiaAmount) + sepiaChannels[index] * sepiaAmount,
  );

  return `#${channels
    .map((channel) =>
      Math.round(Math.min(1, Math.max(0, channel)) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}
