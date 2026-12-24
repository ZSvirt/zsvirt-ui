import path from "node:path";

import react from "@vitejs/plugin-react";
import graphqlLoader from "vite-plugin-graphql-loader";
import { defineConfig } from "vitest/config";

const emptyModule = path.resolve(__dirname, "__mocks__/empty-module.ts");
const defaultNullComponent = path.resolve(
  __dirname,
  "__mocks__/default-null-component.tsx",
);

export default defineConfig({
  plugins: [react(), graphqlLoader()],
  resolve: {
    alias: [
      {
        find: /^@zstack\/zsphere-design-biz$/,
        replacement: path.resolve(__dirname, "../../shared/design-biz/src/index.ts"),
      },
      {
        find: /^@zstack\/zsphere-hooks$/,
        replacement: path.resolve(__dirname, "../../shared/hooks/src/index.ts"),
      },
      {
        find: /^@zstack\/hooks$/,
        replacement: path.resolve(__dirname, "../../../packages/hooks/src/index.ts"),
      },
      {
        find: /^@zstack\/zsphere-utils$/,
        replacement: path.resolve(__dirname, "../../shared/utils/src/index.ts"),
      },
      {
        find: /^@zstack\/zsphere-illustration$/,
        replacement: path.resolve(__dirname, "../../shared/illustration/src/index.ts"),
      },
      {
        find: /^@zstack\/zsphere-components$/,
        replacement: path.resolve(
          __dirname,
          "../../shared/components/src/index.ts",
        ),
      },
      {
        find: /^@zstack\/zsphere-components\/modal-select$/,
        replacement: path.resolve(
          __dirname,
          "../../shared/components/src/modal-select/index.tsx",
        ),
      },
      {
        find: /^zsv_resource_shared\/l2-network\/mf-index$/,
        replacement: path.resolve(__dirname, "../resource-shared/src/domain/l2-network/mf-index.ts"),
      },
      {
        find: /^zsv_resource_shared\/l3-network\/mf-index$/,
        replacement: path.resolve(
          __dirname,
          "../resource-shared/src/domain/l3-network/mf-index.ts",
        ),
      },
      {
        find: /^@zstack\/zsphere-engine\/src\/trash$/,
        replacement: path.resolve(
          __dirname,
          "../../shared/engine/src/trash/index.ts",
        ),
      },
      {
        find: "zsv_administration_shared/account-information/mf-index",
        replacement: `${emptyModule}?sharing-permissions`,
      },
      {
        find: "zsv_auditing/auditing-sub-list",
        replacement: `${emptyModule}?audit-list`,
      },
      {
        find: "zsv_shared/auditing/list",
        replacement: defaultNullComponent,
      },
      {
        find: "zsv_resource_shared/security-group/mf-index",
        replacement: `${emptyModule}?security-group`,
      },
      {
        find: "zsv_shared/zwatch-alarm/alarm-tab",
        replacement: `${emptyModule}?alarm-tab`,
      },
      {
        find: /^zsv_administration_shared\/account-information\/action\/(cancel-share|set-share-type)$/,
        replacement: defaultNullComponent,
      },
      {
        find: /^@zstack\/zsphere-types\/graphql$/,
        replacement: emptyModule,
      },
      {
        find: /^(?:\.\.\/)+gql\/tree\.gql$/,
        replacement: `${emptyModule}?tree`,
      },
      {
        find: /^@zstack\/virtualization-resource\/src\/gql\/port-group\.gql$/,
        replacement: `${emptyModule}?port-group`,
      },
      {
        find: /^@zstack\/virtualization-resource\/src/,
        replacement: path.resolve(__dirname, "src"),
      },
    ],
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules", "dist"],
    globals: true,
    alias: {
      crypto: "node:crypto",
    },
  },
});
