import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "zsv_resource/backup-storage/list": fileURLToPath(
        new URL("./src/tests/resource-list-stub.tsx", import.meta.url),
      ),
      "zsv_resource/cluster/list": fileURLToPath(
        new URL("./src/tests/resource-list-stub.tsx", import.meta.url),
      ),
      "zsv_resource/host/list": fileURLToPath(
        new URL("./src/tests/resource-list-stub.tsx", import.meta.url),
      ),
      "zsv_resource/l3-network/list": fileURLToPath(
        new URL("./src/tests/resource-list-stub.tsx", import.meta.url),
      ),
      "zsv_resource/primary-storage/list": fileURLToPath(
        new URL("./src/tests/resource-list-stub.tsx", import.meta.url),
      ),
      "zsv_resource_shared/vm/mf-index": fileURLToPath(
        new URL("./src/tests/vm-remote-stub.tsx", import.meta.url),
      ),
      "zsv_resource_shared/l3-network/mf-index": fileURLToPath(
        new URL("./src/tests/l3-network-remote-stub.tsx", import.meta.url),
      ),
      "@zstack/zsphere-design-biz": fileURLToPath(
        new URL("../../shared/design-biz/src/index.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    setupFiles: ["./src/tests/setup.ts"],
    globals: true,
  },
});
