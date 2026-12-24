import path from "node:path";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import graphqlLoader from "vite-plugin-graphql-loader";
import svgr from "vite-plugin-svgr";
import { defineConfig } from "vitest/config";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../../../../..");
const packages = path.resolve(root, "../../../packages");

export default defineConfig({
  root,
  envDir: false,
  plugins: [react(), graphqlLoader(), svgr()],
  resolve: {
    alias: [
      { find: "@zstack/virtualization-resource", replacement: root },
      {
        find: /^@zstack\/form$/,
        replacement: path.join(packages, "form/src/index.ts"),
      },
      {
        find: /^@zstack\/design$/,
        replacement: path.join(packages, "design/src/index.ts"),
      },
      {
        find: /^@zstack\/zsphere-design-biz$/,
        replacement: path.resolve(
          root,
          "../../shared/design-biz/src/components/dialog/dialog-form.tsx",
        ),
      },
    ],
  },
  test: {
    environment: "jsdom",
    include: [
      "src/pages/backup-storage/action/modify-config/__tests__/refill.test.tsx",
    ],
    server: { deps: { external: [/uuid/] } },
    maxWorkers: 1,
  },
});
