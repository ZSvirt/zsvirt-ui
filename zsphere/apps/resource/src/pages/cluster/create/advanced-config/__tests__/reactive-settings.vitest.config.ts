import path from "node:path";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import { defineConfig } from "vitest/config";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../../../../..");
const packages = path.resolve(root, "../../../..");

export default defineConfig({
  root,
  envDir: false,
  plugins: [react(), svgr({ include: ["**/*.svg", "**/*.svg?react"] })],
  resolve: {
    alias: [
      {
        find: /^@zstack\/form$/,
        replacement: path.join(packages, "form/src/index.ts"),
      },
      {
        find: /^@zstack\/design$/,
        replacement: path.join(packages, "design/src/index.ts"),
      },
      {
        find: /^@zstack\/zsphere-types$/,
        replacement: path.resolve(root, "../../shared/types/src/enum.ts"),
      },
      {
        find: /^@zstack\/virtualization-resource\/.*/,
        replacement: path.join(root, "__mocks__/empty-module.ts"),
      },
    ],
  },
  test: {
    environment: "jsdom",
    include: [
      "src/pages/cluster/create/advanced-config/__tests__/reactive-settings.test.tsx",
    ],
    server: { deps: { external: [/uuid/] } },
    maxWorkers: 1,
  },
});
