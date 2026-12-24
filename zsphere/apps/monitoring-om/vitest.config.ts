import react from "@vitejs/plugin-react";
import graphqlLoader from "vite-plugin-graphql-loader";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), graphqlLoader()],
  test: {
    environment: "jsdom",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    setupFiles: ["./src/tests/setup.ts"],
    globals: true,
  },
});
