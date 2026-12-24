import { defineConfig, mergeConfig } from "vitest/config";

import appConfig from "../../../../../vitest.config";

export default mergeConfig(
  appConfig,
  defineConfig({
    plugins: [
      {
        name: "submission-test-mutations",
        enforce: "pre",
        load(id) {
          if (id.split("?")[0].endsWith("/gql/zwatch-sns-text-template.gql")) {
            return [
              "createAliyunSmsSNSTextTemplate",
              "createSNSTextTemplate",
              "updateAliyunSmsSNSTextTemplate",
              "updateSNSTextTemplate",
            ]
              .map((name) => `export const ${name} = ${JSON.stringify(name)};`)
              .join("\n");
          }
        },
      },
    ],
  }),
);
