import { defineConfig } from "vitest/config";

import existing from "../../advanced-config/__tests__/reactive-settings.vitest.config";

export default defineConfig({
  ...existing,
  test: {
    ...existing.test,
    include: [
      "src/pages/cluster/create/drs-config/__tests__/threshold-lifecycle.test.tsx",
    ],
  },
});
