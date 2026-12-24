import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createContext, runInContext } from "node:vm";

import ts from "typescript";
import { describe, expect, it } from "vitest";

interface HashMessage {
  progress: number;
  hash?: string;
}

interface HashWorkerScope {
  FileReader: typeof FileReader;
  ArrayBuffer: typeof ArrayBuffer;
  Uint8Array: typeof Uint8Array;
  self?: HashWorkerScope;
  onmessage?: (event: { data: { chunks: Blob[] | { file: Blob }[] } }) => void;
  importScripts(path: string): void;
  postMessage(message: HashMessage): void;
  close(): void;
}

const workerDirectory = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../src/components/biz/file-upload/worker",
);

describe("文件分片摘要 worker", () => {
  it.each([
    { entry: "hash.worker.ts", wrapped: true },
    { entry: "simple-hash.work.ts", wrapped: false },
  ])(
    "$entry 对 ArrayBuffer 分片计算完整文件 MD5",
    async ({ entry, wrapped }) => {
      const source = readFileSync(resolve(workerDirectory, entry), "utf8");
      const javascript = ts.transpileModule(source, {
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.None,
        },
      }).outputText;
      const digest = await new Promise<HashMessage>((resolveDigest) => {
        const scope: HashWorkerScope = {
          FileReader,
          ArrayBuffer,
          Uint8Array,
          importScripts(path) {
            const dependency = readFileSync(
              resolve(workerDirectory, path),
              "utf8",
            );
            runInContext(dependency, context);
          },
          postMessage(message) {
            if (message.hash !== undefined) resolveDigest(message);
          },
          close() {
            scope.onmessage = undefined;
          },
        };
        scope.self = scope;
        const context = createContext(scope);
        runInContext(javascript, context);
        if (!scope.onmessage) throw new Error("worker 未注册消息处理器");
        const chunks = [new Blob(["a"]), new Blob(["bc"])];
        scope.onmessage({
          data: { chunks: wrapped ? chunks.map((file) => ({ file })) : chunks },
        });
      });

      expect(digest.hash).toBe(createHash("md5").update("abc").digest("hex"));
      expect(digest.progress).toBe(100);
    },
  );
});
