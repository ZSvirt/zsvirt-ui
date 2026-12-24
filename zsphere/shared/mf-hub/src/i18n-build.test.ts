import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";

import { createRsbuild } from "@rsbuild/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getI18nBuildPlugin } from "./i18n-build";

const localeKeys = [
  "ENGLISH_ONLY",
  "I18N_ENGLISH",
  "ZSV_ENGLISH_ONLY",
  "RUSSIAN_ONLY",
  "I18N_RUSSIAN",
  "ZSV_RUSSIAN_ONLY",
];

afterEach(() => vi.unstubAllEnvs());

describe("ZSV locale defaults through the real build helper", () => {
  it.each([
    [undefined, "任务"],
    ["ENGLISH_ONLY", "Task"],
    ["ZSV_RUSSIAN_ONLY", "Задача"],
  ] as const)(
    "compiles static defaults for %s without modifying input",
    async (flag, expected) => {
      for (const key of localeKeys) vi.stubEnv(key, "false");
      if (flag) vi.stubEnv(flag, "true");
      // Keep the fixture inside the actual product boundary used by the helper.
      const root = await mkdtemp(
        path.join(
          path.dirname(fileURLToPath(import.meta.url)),
          ".locale-build-",
        ),
      );
      const entry = path.join(root, "input.ts");
      const source =
        "globalThis.message = { id: 'task', defaultMessage: 'Task' };";
      try {
        await writeFile(entry, source);
        const rsbuild = await createRsbuild({
          cwd: root,
          rsbuildConfig: {
            plugins: [getI18nBuildPlugin()],
            source: { entry: { index: entry } },
            output: {
              target: "node",
              minify: false,
              distPath: { js: "." },
              filename: { js: "[name].js" },
            },
            performance: { printFileSize: false },
          },
        });
        await rsbuild.build();
        const context: { message?: { defaultMessage: string } } = {};
        runInNewContext(
          await readFile(path.join(root, "dist/index.js"), "utf8"),
          context,
        );
        expect(context.message?.defaultMessage).toBe(expected);
        expect(await readFile(entry, "utf8")).toBe(source);
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
    30_000,
  );
});
