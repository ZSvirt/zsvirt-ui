import path, { resolve } from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^zsv_administration_shared\/role\/utils$/,
        replacement: path.resolve(
          __dirname,
          "../administration-shared/src/domain/role/utils.ts",
        ),
      },
      {
        find: /^@zstack\/zsphere-appearance$/,
        replacement: path.resolve(
          __dirname,
          "../../shared/appearance/src/index.ts",
        ),
      },
      {
        find: /^@zstack\/zsphere-design-biz$/,
        replacement: path.resolve(
          __dirname,
          "../../shared/design-biz/src/index.ts",
        ),
      },
    ],
  },
  root: __dirname,
  test: {
    environment: "jsdom",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules", "dist"],
    globals: true,
    alias: {
      crypto: "node:crypto",
      uuid: resolve(
        __dirname,
        "../../shared/utils/node_modules/uuid/dist/esm-browser/index.js",
      ),
    },
  },
});
