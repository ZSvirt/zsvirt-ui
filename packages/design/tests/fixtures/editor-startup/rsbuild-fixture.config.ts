import { fileURLToPath } from "node:url";

import { defineConfig } from "@rsbuild/core";
import { pluginLess } from "@rsbuild/plugin-less";
import { pluginReact } from "@rsbuild/plugin-react";
import { pluginSvgr } from "@rsbuild/plugin-svgr";

// Separate entry: never added to the business shell, routes, login or BFF.
export default defineConfig({
  plugins: [pluginReact(), pluginLess(), pluginSvgr()],
  source: {
    entry: {
      index: fileURLToPath(new URL("./browser-fixture.tsx", import.meta.url)),
    },
  },
  html: { title: "Real editor consumer fixture" },
  output: {
    distPath: {
      root: fileURLToPath(
        new URL("../../../../../.observatory/editor-fixture/", import.meta.url),
      ),
    },
  },
  performance: {
    chunkSplit: {
      override: {
        cacheGroups: {
          // Same dependency classifier as core-shell; no rename-based result.
          codemirror: {
            test: /[\\/]node_modules[\\/](@codemirror|@lezer|@uiw[\\/](react-codemirror|codemirror-extensions-langs)|@replit[\\/]codemirror|@nextjournal)/,
            name: "vendors-codemirror",
            chunks: "all",
            priority: 20,
            enforce: true,
          },
        },
      },
    },
  },
});
