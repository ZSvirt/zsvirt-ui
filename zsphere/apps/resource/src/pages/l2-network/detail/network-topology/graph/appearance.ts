import {
  adjustColorForAppearance,
  appearance,
  type AppearanceSnapshot,
} from "@zstack/zsphere-appearance";
import {
  type Color,
  getNeutralColor,
  getThemeColor,
} from "@zstack/zsphere-utils";

import type { IModelConfig } from "./type";

const PLATFORM_THEMES: readonly Color.ITheme[] = [
  "blue",
  "violet",
  "purple",
  "red",
  "yellow",
  "yellow-green",
  "green",
  "teal",
];

export interface NetworkTopologyPalette {
  background: string;
  primary600: string;
  error500: string;
  neutral700: string;
  neutral500: string;
  neutral400: string;
  neutral300: string;
  lineDefault: string;
  lineHighlight: string;
  lineHighlightShadow: string;
  lineError: string;
  lineErrorShadow: string;
}

interface CanvasElement {
  cfg?: { name?: string };
  attr?: (attrs: Record<string, string>) => void;
  getChildren?: () => CanvasElement[];
}

interface TopologyItem {
  getContainer(): CanvasElement;
  getModel(): IModelConfig;
  getStates(): string[];
  getSource?(): TopologyItem;
}

export interface TopologyGraph {
  getNodes(): TopologyItem[];
  getEdges(): TopologyItem[];
  setAutoPaint(autoPaint: boolean): void;
  paint(): void;
}

export function getNetworkTopologyPalette(
  snapshot: AppearanceSnapshot = appearance.getSnapshot(),
): NetworkTopologyPalette {
  const { effective } = snapshot;
  const mode = effective.mode;
  const theme = parsePlatformTheme(snapshot.theme);
  const adjust = (color: string) => adjustColorForAppearance(color, effective);

  return {
    background: adjust(getNeutralColor(mode, 0)),
    primary600: adjust(getThemeColor(theme, mode, 600)),
    error500: adjust(getThemeColor("red", mode, 500)),
    neutral700: adjust(getNeutralColor(mode, 700)),
    neutral500: adjust(getNeutralColor(mode, 500)),
    neutral400: adjust(getNeutralColor(mode, 400)),
    neutral300: adjust(getNeutralColor(mode, 300)),
    lineDefault: adjust(getNeutralColor(mode, 300)),
    lineHighlight: adjust(getThemeColor(theme, mode, 400)),
    lineHighlightShadow: adjust(getThemeColor(theme, mode, 200)),
    lineError: adjust(getThemeColor("red", mode, 300)),
    lineErrorShadow: adjust(getThemeColor("red", mode, 200)),
  };
}

export function applyNetworkTopologyAppearance(
  graph: TopologyGraph,
  snapshot: AppearanceSnapshot = appearance.getSnapshot(),
): void {
  const palette = getNetworkTopologyPalette(snapshot);
  graph.setAutoPaint(false);
  try {
    graph.getNodes().forEach((node) => {
      const model = node.getModel();
      const disconnected =
        model.resourceType === "host" &&
        model.detail?.status === "Disconnected";
      const active = node.getStates().includes("active");
      updateElements(node.getContainer(), (name) => {
        switch (name) {
          case "title":
            return {
              fill: disconnected
                ? palette.error500
                : active
                  ? palette.primary600
                  : palette.neutral700,
            };
          case "portGroupId":
            return { fill: palette.neutral500 };
          case "countRect":
            return { fill: palette.neutral300 };
          case "countText":
          case "collapseText":
            return { fill: palette.neutral700 };
          case "collapseCircle":
            return {
              fill: palette.background,
              stroke: palette.neutral400,
            };
          default:
            return;
        }
      });
    });

    graph.getEdges().forEach((edge) => {
      const source = edge.getSource?.();
      const sourceModel = source?.getModel();
      const error =
        sourceModel?.resourceType === "host" &&
        sourceModel.detail?.status === "Disconnected";
      updateElements(edge.getContainer(), (name) => {
        switch (name) {
          case "path-shape":
            return { stroke: error ? palette.lineError : palette.lineDefault };
          case "path-highlight-shape":
            return {
              stroke: error ? palette.lineError : palette.lineHighlight,
            };
          case "path-shadow-shape":
            return {
              stroke: error
                ? palette.lineErrorShadow
                : palette.lineHighlightShadow,
            };
          default:
            return;
        }
      });
    });
    graph.paint();
  } finally {
    graph.setAutoPaint(true);
  }
}

function updateElements(
  element: CanvasElement,
  getAttrs: (name: string | undefined) => Record<string, string> | undefined,
): void {
  const attrs = getAttrs(element.cfg?.name);
  if (attrs) {
    element.attr?.(attrs);
  }
  element.getChildren?.().forEach((child) => updateElements(child, getAttrs));
}

function parsePlatformTheme(theme: string): Color.ITheme {
  if (!PLATFORM_THEMES.includes(theme as Color.ITheme)) {
    throw new Error(`Unsupported network topology theme: ${theme}`);
  }
  return theme as Color.ITheme;
}
