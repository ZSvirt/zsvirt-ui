import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

import ts from "typescript";
import { describe, expect, it } from "vitest";

// Execute the query builder without mounting the application's remote modules.
function loadFunction(file: string, name: string, context: object) {
  const text = fs.readFileSync(file, "utf8");
  const source = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let expression: string | undefined;
  function visit(node: ts.Node) {
    if (
      ts.isVariableDeclaration(node) &&
      node.name.getText(source) === name &&
      node.initializer
    ) {
      expression = node.initializer.getText(source);
    }
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) {
      expression = node.getText(source);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  if (!expression) throw new Error(`Missing ${name} in ${file}`);
  const compiled = ts.transpileModule(`(${expression})`, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  });
  return vm.runInNewContext(compiled.outputText, context);
}

const productRoot = path.resolve(__dirname, "../../../../../../../../../..");
const formatConditions = loadFunction(
  path.join(productRoot, "shared/utils/src/common/format.ts"),
  "formatConditions",
  { Op: { eq: "eq", in: "in" } },
);
const entries = [
  path.resolve(__dirname, "../index.tsx"),
  path.join(
    productRoot,
    "apps/resource/src/pages/vm/create-vm-by-resource/vm-template/advance-card/hardware/gpu/index.tsx",
  ),
];

describe.each(entries)("GPU candidate query: %s", (file) => {
  const query = loadFunction(file, "getDefaultQuery", {
    isEdit: false,
    index: 0,
    source: undefined,
    _keys: Object.keys,
    keys: Object.keys,
    formatConditions,
    Op: { eq: "eq", in: "in", ne: "ne", notIn: "notIn" },
  });

  it.each([
    ["image", [{ uuid: "disk-image" }], [{ uuid: "iso-image" }], "disk-image"],
    [
      "new",
      [{ uuid: "stale-disk-image" }],
      [{ uuid: "iso-image" }],
      "iso-image",
    ],
    [
      "created",
      [{ uuid: "stale-disk-image" }],
      [{ uuid: "iso-image" }],
      "iso-image",
    ],
    ["image", [], [{ uuid: "iso-image" }], "iso-image"],
    ["new", [], [], undefined],
  ])(
    "selects the boot image for %s disks",
    (mode, diskImages, cdImages, expected) => {
      const result = query({
        "diskCreateType-0": mode,
        "diskImage-0": diskImages,
        "cdRomList-0": cdImages,
        "l3NetworkUuids-0": [{ uuid: "network-uuid" }],
      });
      for (const candidate of [
        result.gpudefaultQuery,
        result.vgpuDeviceDefaultQuery,
      ]) {
        const conditions = candidate.extraConditions as Array<{
          key: string;
          value?: string;
          values?: string[];
        }>;
        expect(
          conditions.find((condition) => condition.key === "imageUuid")?.value,
        ).toBe(expected);
        expect(
          conditions.find((condition) => condition.key === "l3NetworkUuids")
            ?.values,
        ).toEqual(["network-uuid"]);
      }
    },
  );
});
