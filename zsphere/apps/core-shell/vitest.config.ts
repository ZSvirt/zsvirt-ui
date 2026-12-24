import path, { resolve } from "node:path";

import react from "@vitejs/plugin-react";
import graphqlLoader from "vite-plugin-graphql-loader";
import { defineConfig } from "vitest/config";

const remoteLists: Record<string, string> = {
  "zsv_shared/alarm-message/list": "Alarm list",
  "zsv_shared/operation-log/list/wrapper": "Operation list",
};
const detailModal = "zsv_shared/alarm-message/detail-modal";
const remotePrefix = "\0message-tabs-test:";

export default defineConfig({
  plugins: [
    react(),
    graphqlLoader(),
    {
      name: "message-tabs-test-boundaries",
      enforce: "pre",
      resolveId(id) {
        if (Object.hasOwn(remoteLists, id) || id === detailModal) {
          return `${remotePrefix}${id}`;
        }
      },
      load(id) {
        if (!id.startsWith(remotePrefix)) {
          return;
        }
        const remote = id.slice(remotePrefix.length);
        if (remote === detailModal) {
          return 'export default function DetailModal() { throw new Error("Unexpected alarm detail modal in footer tab test"); }';
        }
        const label = remoteLists[remote];
        if (!label) {
          throw new Error(`Unknown footer test remote: ${remote}`);
        }
        return `import React from "react";
          export default function RemoteList() {
            return React.createElement("div", null, ${JSON.stringify(label)});
          }`;
      },
    },
  ],
  resolve: {
    alias: [
      {
        find: /^@zstack\/zsphere-appearance$/,
        replacement: path.resolve(
          __dirname,
          "../../shared/appearance/src/index.ts",
        ),
      },
    ],
  },
  test: {
    environment: "jsdom",
    globals: true,
    css: {
      include: [/antd\/es\/tabs\/style\/index\.css$/],
    },
    alias: {
      "zsv_shared/operation-log/detail": resolve(
        __dirname,
        "../shared/src/pages/operation-log/detail/index.tsx",
      ),
      uuid: resolve(
        __dirname,
        "../../shared/utils/node_modules/uuid/dist/esm-browser/index.js",
      ),
    },
  },
});
