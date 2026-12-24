import path from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^@zstack\/zsphere-design-biz$/,
        replacement: path.resolve(__dirname, "../../shared/design-biz/src/index.ts"),
      },
      {
        find: /^@zstack\/zsphere-hooks$/,
        replacement: path.resolve(__dirname, "../../shared/hooks/src/index.ts"),
      },
    ],
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    setupFiles: ["./src/tests/setup.ts"],
    globals: true,
  },
});
