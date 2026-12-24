import path from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^@zstack\/hooks$/,
        replacement: path.resolve(__dirname, "../../../packages/hooks/src/index.ts"),
      },
      {
        find: /^@zstack\/zsphere-utils$/,
        replacement: path.resolve(__dirname, "../../shared/utils/src/index.ts"),
      },
      {
        find: /^@zstack\/zsphere-components$/,
        replacement: path.resolve(
          __dirname,
          "../../shared/components/src/index.ts",
        ),
      },
    ],
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules", "dist"],
    globals: true,
    alias: {
      crypto: "node:crypto",
    },
  },
});
