import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { RsbuildPlugin } from "@rsbuild/core";

import { isZsvEnglishOnlyBuild } from "./config-generator";

const require = createRequire(import.meta.url);
const { pluginLocaleDefaults } = require("@zstack/i18n/build/plugin") as {
  pluginLocaleDefaults: (options: {
    locale: string;
    dictionaryPath: string;
    sourceRoots: string[];
    menuFiles: string[];
    sourceCondition: string;
  }) => RsbuildPlugin;
};

export const getI18nBuildPlugin = (): RsbuildPlugin => {
  const locale = isZsvEnglishOnlyBuild() ? "en-US" : "zh-CN";
  // src/ and dist/ occupy the same depth in this workspace package.
  const productRoot = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../..",
  );
  const menuRoot = path.join(productRoot, "shared/config/src/menu");
  return pluginLocaleDefaults({
    locale,
    sourceCondition: "zsv-source",
    dictionaryPath: require.resolve(
      `@zstack/i18n/zstack/zsv/locale/${locale}.json`,
    ),
    sourceRoots: [
      path.join(productRoot, "apps"),
      path.join(productRoot, "shared"),
    ],
    menuFiles: [
      path.join(menuRoot, "menu.json"),
      path.join(menuRoot, "list.json"),
    ],
  });
};
