import path from "node:path";

import react from "@vitejs/plugin-react";
import graphqlLoader from "vite-plugin-graphql-loader";
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: __dirname,
  plugins: [react(), graphqlLoader()],
  resolve: {
    alias: {
      "@zstack/zsphere-components": path.resolve(
        __dirname,
        "../../shared/components/src/index.ts",
      ),
      "@zstack/zsphere-design-biz": path.resolve(
        __dirname,
        "../../shared/design-biz/src/index.ts",
      ),
      "@zstack/zsphere-utils": path.resolve(
        __dirname,
        "../../shared/utils/src/index.ts",
      ),
      "@zstack/zsphere-types": path.resolve(
        __dirname,
        "../../shared/types/src/index.ts",
      ),
      "@zstack/design": path.resolve(
        __dirname,
        "../../../../design/src/index.ts",
      ),
      "@zstack/icon": path.resolve(__dirname, "../../../../icon/src/index.ts"),
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules", "dist"],
  },
});
