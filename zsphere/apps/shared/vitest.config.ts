import path from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^@zstack\/zsphere-engine\/src\/(.*)$/,
        replacement: path.resolve(__dirname, "../../shared/engine/src/$1"),
      },
      {
        find: /^@zstack\/zsphere-components$/,
        replacement: path.resolve(__dirname, "../../shared/components/src/index.ts"),
      },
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
    exclude: ["node_modules", "dist"],
    globals: true,
    server: {
      deps: {
        inline: [/uuid/],
      },
    },
    alias: {
      crypto: "node:crypto",
    },
  },
});
