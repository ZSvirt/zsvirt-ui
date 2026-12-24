import path from "node:path";

import { defineConfig, mergeConfig } from "vitest/config";

import config from "./vitest.config";

export default defineConfig({
  ...mergeConfig(config, {
    resolve: {
      alias: [
        {
          find: /^@zstack\/design$/,
          replacement: path.resolve(
            __dirname,
            "../../../packages/design/src/index.ts",
          ),
        },
      ],
    },
  }),
  test: {
    ...config.test,
    include: ["src/pages/access-control-rule/action/__tests__/*.test.{ts,tsx}"],
  },
});
