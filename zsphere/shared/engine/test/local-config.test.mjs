import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import { produce } from "immer";
import { JSDOM } from "jsdom";
import * as lodash from "lodash-es";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import ts from "typescript";

const require = createRequire(import.meta.url);
const engine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Load the real local definitions and merge helpers without importing unrelated
// product bundles. React itself runs in a DOM, including effects and rerenders.
function loadModule(filename, dependencies, context) {
  const exports = {};
  const source = readFileSync(path.join(engine, filename), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
    fileName: filename,
  }).outputText;
  vm.runInNewContext(
    compiled,
    {
      exports,
      require: (name) => {
        if (Object.hasOwn(dependencies, name)) return dependencies[name];
        if (name === "react" || name === "react/jsx-runtime")
          return require(name);
        throw new Error(`Unexpected dependency ${filename}: ${name}`);
      },
      console,
      ...context,
    },
    { filename },
  );
  return exports;
}

function harness(t) {
  const dom = new JSDOM('<div id="root"></div>', { url: "https://zsv.test" });
  const previous = {
    window: globalThis.window,
    document: globalThis.document,
    act: globalThis.IS_REACT_ACT_ENVIRONMENT,
  };
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.localStorage.setItem("debug-branch", '"zsv_5.2.0"');
  const root = createRoot(dom.window.document.getElementById("root"));
  t.after(() => {
    act(() => root.unmount());
    dom.window.close();
    globalThis.window = previous.window;
    globalThis.document = previous.document;
    globalThis.IS_REACT_ACT_ENVIRONMENT = previous.act;
  });
  const context = { localStorage: dom.window.localStorage };
  const ui = {
    Constant: ({ value }) => React.createElement("span", null, value),
    Text: ({ children }) => children,
  };
  const utils = loadModule(
    "utils/index.tsx",
    {
      "@zstack/design": ui,
      immer: { produce },
      "lodash-es": lodash,
      "./link": { Link: ({ children }) => children },
      "./use-tag-config": {},
      "./use-fuzzy-config": {},
      "./use-remote-config": {},
    },
    context,
  );
  let intl = { formatMessage: ({ id }) => `zh:${id}` };
  let remoteRequests = 0;
  const remote = () => {
    remoteRequests++;
    return Promise.resolve({ list: [], viewMap: {} });
  };
  const dependencies = {
    "@zstack/design": ui,
    "@zstack/hooks": { useTime: () => ({ getServerTime: (value) => value }) },
    "react-intl": { useIntl: () => intl },
    "../../utils": utils,
    "../../core/action/render": { genActionFromRemote: remote },
    "../../core/column/render": { genColumnFromRemote: remote },
  };
  return {
    load: (file) => loadModule(file, dependencies, context).default,
    render(hook, options) {
      let result;
      function Probe() {
        result = hook(options);
        return null;
      }
      act(() => root.render(React.createElement(Probe)));
      return result;
    },
    language(language) {
      intl = { formatMessage: ({ id }) => `${language}:${id}` };
    },
    requests: () => remoteRequests,
  };
}

test("VM action overrides retain nested authorization and view placement, without consulting an old debug branch", (t) => {
  const env = harness(t);
  const hook = env.load("src/vm/useActionConfig.tsx");
  const onClick = () => "started";
  const config = env.render(hook, [
    { key: "virtualization.start", onClick, disabled: true },
  ]);
  assert.equal(env.requests(), 0);
  const start = config.list
    .find((item) => item.key === "virtualization.powerSupply.management")
    .children.find((item) => item.key === "virtualization.start");
  assert.equal(start.onClick, onClick);
  assert.equal(start.disabled, true);
  assert.equal(start.auth.authKey, "virtualization.start");
  assert.equal(start.auth.resource, "vm");
  assert(
    config.viewMap["virtualization.main/header"].extraKeys.includes(
      "virtualization.start",
    ),
  );
  env.language("en");
  const updated = env.render(hook, []);
  const nextStart = updated.list
    .find((item) => item.key === "virtualization.powerSupply.management")
    .children.find((item) => item.key === "virtualization.start");
  assert.equal(nextStart.name, "en:power.start");
  assert.equal(nextStart.onClick, undefined);
  assert.equal(env.requests(), 0);
});

test("VM columns retain business formatters, filters and row actions with local definitions", (t) => {
  const env = harness(t);
  const hook = env.load("src/vm/useColumnConfig.tsx");
  const formatter = (row) => `VM ${row.name}`;
  const rowAction = { key: "__action__", title: "Actions" };
  const config = env.render(hook, [
    { key: "name", formatter, width: 333 },
    {
      key: "state",
      filterOptions: { Running: "Running" },
      filterEnumType: "VmState",
    },
    rowAction,
  ]);
  const name = config.list.find((item) => item.key === "name");
  assert.equal(name.width, 333);
  assert.equal(name.formatter({ name: "demo" }), "VM demo");
  assert.equal(typeof name.render, "function");
  assert.equal(
    config.list.find((item) => item.key === "state").filters[0].value,
    "Running",
  );
  assert.equal(config.list.at(-1), rowAction);
  assert(config.viewMap["sub.virtualization.zone"].includes("name"));
  assert.equal(Object.hasOwn(config.viewMap, "main"), false);
  assert.equal(
    config.list.some((item) => item.key === "cdpTaskStatus"),
    false,
  );
  assert.equal(
    config.list.some((item) => item.key === "qemuState"),
    false,
  );
  assert.equal(env.requests(), 0);
});

test("distributed switch cluster tabs resolve their default table columns", (t) => {
  const env = harness(t);
  const config = env.render(env.load("src/cluster/useColumnConfig.tsx"), []);
  for (const [tab, count] of [
    ["normal", "hostNum"],
    ["baremetal", "baremetalChassisNum"],
  ]) {
    const keys = config.viewMap[`sub.virtualization.l2.network.${tab}`] ?? [];
    const columns = Array.from(keys, (key) =>
      config.list.find((column) => column.key === key)?.key,
    );
    assert.deepEqual(columns, ["name", "hypervisorType", count, "createDate"]);
  }
});

test("distributed switch cluster tabs retain their row and toolbar actions", (t) => {
  const env = harness(t);
  const config = env.render(env.load("src/cluster/useActionConfig.tsx"), []);
  const attach = "virtualization.attach.to.l2.network";
  const detach = "virtualization.detach.from.l2.network";

  for (const tab of ["normal", "baremetal"]) {
    const view = `sub.virtualization.l2.network.${tab}`;
    const row = config.viewMap[`${view}/row`];
    const toolbar = config.viewMap[`${view}/toolbar`];
    assert.ok(row, `Missing row action mapping for ${view}`);
    assert.ok(toolbar, `Missing toolbar action mapping for ${view}`);
    assert.deepEqual(Array.from(row.activeKeys), [detach]);
    assert.deepEqual(Array.from(row.extraKeys), []);
    assert.deepEqual(Array.from(toolbar.activeKeys), []);
    assert.deepEqual(Array.from(toolbar.extraKeys), [attach, detach]);
  }
});
