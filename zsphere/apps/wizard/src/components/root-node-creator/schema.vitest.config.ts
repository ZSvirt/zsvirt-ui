import path from "node:path";

import { defineConfig } from "vitest/config";

export default defineConfig({
  root: path.resolve(__dirname, "../../.."),
  resolve: {
    alias: {
      "@zstack/form": path.resolve(
        __dirname,
        "../../../../../../../form/src/validation/index.ts",
      ),
      "@zstack/zsphere-utils": path.resolve(
        __dirname,
        "../../../../../shared/utils/src/common/validator.ts",
      ),
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/components/root-node-creator/schema.test.ts"],
  },
});
