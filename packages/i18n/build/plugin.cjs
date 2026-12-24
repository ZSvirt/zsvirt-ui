const fs = require("node:fs");
const path = require("node:path");

function pluginLocaleDefaults({ locale, dictionaryPath, sourceRoots, menuFiles, sourceCondition }) {
  // Rspack resolves symlinks before matching resources (including /var on macOS).
  // Keep both forms so resolve.symlinks=false remains supported.
  const roots = sourceRoots.flatMap((root) =>
    [path.resolve(root), fs.realpathSync(root)].map((directory) => `${directory}${path.sep}`),
  );
  const menus = new Set(menuFiles.flatMap((file) => [path.resolve(file), fs.realpathSync(file)]));
  const loader = require.resolve("./loader.cjs");
  const options = { locale, dictionaryPath };
  return {
    name: "zstack:locale-defaults",
    setup(api) {
      api.modifyRspackConfig((config) => {
        if (sourceCondition) {
          config.resolve ??= {};
          config.resolve.conditionNames = [sourceCondition, ...(config.resolve.conditionNames ?? ["..."])];
        }
        config.module ??= {};
        config.module.rules ??= [];
        config.module.rules.push({
          test: /\.[cm]?[jt]sx?$/,
          include: (file) => roots.some((root) => file.startsWith(root)),
          exclude: /(?:^|[/\\])node_modules(?:[/\\]|$)|\.d\.[cm]?ts$/,
          enforce: "pre",
          use: [{ loader, options: { ...options, kind: "source" } }],
        }, {
          test: /\.json$/,
          include: (file) => menus.has(file),
          enforce: "pre",
          use: [{ loader, options: { ...options, kind: "menu" } }],
        });
      });
    },
  };
}

module.exports = { pluginLocaleDefaults };
