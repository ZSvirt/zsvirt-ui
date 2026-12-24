import { resolve } from "node:path";

import { defineConfig } from "vitest/config";

const uploadConfirmDialogSource = resolve(
  __dirname,
  "../design-biz/src/components/dialog/upload-confirm-dialog.tsx",
);

export default defineConfig({
  resolve: {
    alias: {
      "@zstack/zsphere-design-biz/upload-confirm-dialog":
        uploadConfirmDialogSource,
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules", "dist"],
    globals: true,
    testTimeout: 10000,
    hookTimeout: 10000,
  },
});
