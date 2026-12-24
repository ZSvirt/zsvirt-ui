import path from "node:path";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import { defineConfig } from "vitest/config";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../../../..");
const packages = path.resolve(root, "../../../..");

export default defineConfig({
  root,
  envDir: false,
  plugins: [react(), svgr({ include: ["**/*.svg", "**/*.svg?react"] })],
  resolve: {
    alias: [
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
      "src/pages/physical-nic/action/__tests__/sriov-generate-modal.test.tsx",
      "src/pages/physical-nic/action/__tests__/schema.test.ts",
    ],
    server: { deps: { external: [/uuid/] } },
    maxWorkers: 1,
  },
});
