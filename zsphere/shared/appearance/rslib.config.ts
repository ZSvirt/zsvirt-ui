import { defineConfig } from "@rslib/core";

export default defineConfig({
  source: {
    entry: {
      index: ["./src/index.ts"],
    },
  },
  lib: [
    {
      bundle: true,
      dts: true,
      format: "esm",
      output: {
        filename: {
          js: "[name].js",
        },
      },
    },
  ],
  output: {
    target: "web",
    externals: ["darkreader", "zod"],
  },
});
