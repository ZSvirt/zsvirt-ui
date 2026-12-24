const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");
const {
  extractAndReplace,
  transformMenu,
} = require("./replace-defaultmessage.cjs");

const scriptPath = path.join(__dirname, "replace-defaultmessage.cjs");

for (const [language, value] of [
  ["zh-CN", "任务"],
  ["en-US", "Task"],
  ["ru-RU", "Задача"],
]) {
  test(`converts English source to ${language} and is byte-idempotent`, () => {
    const source =
      'const descriptor = { id: `task`, defaultMessage: "Task" };\n';
    const first = extractAndReplace(source, { task: value });
    assert.equal(
      first.content,
      `const descriptor = { id: \`task\`, defaultMessage: "${value}" };\n`,
    );
    assert.deepEqual(first.unmapped, []);
    const second = extractAndReplace(first.content, { task: value });
    assert.equal(second.content, first.content);
    assert.equal(second.modified, false);
    assert.deepEqual(second.replacements, []);
  });
}

test("preserves quote style, template syntax, ICU and intentional whitespace", () => {
  const source =
    "const a = { 'id': 'task', 'defaultMessage': 'Task' };\n" +
    'const b = { id: "markdown", defaultMessage: `Help` };\n' +
    'const c = { id: "blank", defaultMessage: "Blank" };\n';
  const translated = extractAndReplace(source, {
    task: "Owner's {count, plural, one {task} other {tasks}}\r\n\t",
    markdown: "\n `code` \\ ${literal}\n ",
    blank: " ",
  });
  assert.equal(
    translated.content,
    "const a = { 'id': 'task', 'defaultMessage': 'Owner\\'s {count, plural, one {task} other {tasks}}\\r\\n\\t' };\n" +
      'const b = { id: "markdown", defaultMessage: `\n \\`code\\` \\\\ \\${literal}\n ` };\n' +
      'const c = { id: "blank", defaultMessage: " " };\n',
  );
  for (const edit of translated.replacements) {
    assert.equal(source.slice(edit.start, edit.end).length > 0, true);
    assert.equal(typeof edit.newText, "string");
  }
  assert.equal(
    extractAndReplace(translated.content, {
      task: "Owner's {count, plural, one {task} other {tasks}}\r\n\t",
      markdown: "\n `code` \\ ${literal}\n ",
      blank: " ",
    }).modified,
    false,
  );
});

test("reports missing mappings and absent descriptor ids without trimming ids", () => {
  const result = extractAndReplace(
    "const messages = [\n" +
      '{ id: "missing", defaultMessage: "Task" },\n' +
      '{ defaultMessage: "No id" },\n' +
      '{ id: " task ", defaultMessage: "Task" },\n' +
      '{ id: "blank", defaultMessage: "" }];',
    { task: "任务", blank: " " },
  );
  assert.deepEqual(
    result.unmapped.map(({ id, message }) => ({ id, message })),
    [
      { id: "missing", message: "Task" },
      { id: "", message: "No id" },
      { id: " task ", message: "Task" },
    ],
  );
  assert.match(result.content, /id: "blank", defaultMessage: " "/);
});

test("reports dynamic descriptors rather than guessing runtime ids or values", () => {
  const source =
    'const a = { id: name, defaultMessage: "Task" };\n' +
    'const b = { id: "task", defaultMessage: `Task ${name}` };\n' +
    "const c = { id, defaultMessage };\n";
  const result = extractAndReplace(source, { task: "任务" });
  assert.equal(result.content, source);
  assert.equal(result.dynamic.length, 3);
  assert.deepEqual(
    result.dynamic.map(({ line }) => line),
    [1, 2, 3],
  );
});

test("retains the Chinese-only behavior available to other products", () => {
  const source = 'const a = { id: "task", defaultMessage: "Task" };';
  assert.equal(
    extractAndReplace(source, { task: "任务" }, { chineseOnly: true }).content,
    source,
  );
  assert.equal(
    extractAndReplace(
      'const a = { id: "task", defaultMessage: "任务" };',
      { task: "Task" },
      { chineseOnly: true },
    ).modified,
    true,
  );
});

test("keeps literal type wrappers and accepts empty translations but not inherited dictionary keys", () => {
  const source =
    'const a = { id: "task" as const, defaultMessage: ("Task" as const) };';
  const result = extractAndReplace(source, { task: "" });
  assert.equal(
    result.content,
    'const a = { id: "task" as const, defaultMessage: ("" as const) };',
  );
  assert.equal(extractAndReplace(result.content, { task: "" }).modified, false);
  assert.deepEqual(
    extractAndReplace(
      'const a = { id: "task", defaultMessage: "Task" };',
      Object.create({ task: "任务" }),
    ).unmapped,
    [{ id: "task", message: "Task" }],
  );
});

test("recursively translates maintenance names, derived names and tabs but not custom data", () => {
  const source =
    '[\n  {"key":"root","menuKey":"root","name":{"id":"root","name":"Root"},' +
    '"children":[{"key":"child","name":"Child","i18nKey":"child","tabs":[' +
    '{"key":"tab","menuKey":"tab","name":{"id":"tab","name":"Tab"}}]}],' +
    '"metadata":{"name":{"id":"unknown","name":"Keep metadata"}}},\n' +
    '  {"key":"custom","source":"custom","name":"Custom", "i18nKey":"unknown"},\n' +
    '  {"key":"third","source":"third-party","name":"Third party", "i18nKey":"unknown"},\n' +
    '  {"key":"raw","name":"User name","i18nKey":""}\n]\n';
  const result = transformMenu(source, {
    root: "根",
    child: "子",
    tab: "页签",
  });
  assert.equal(
    result.content,
    source
      .replace('"name":"Root"', '"name":"根"')
      .replace('"name":"Child"', '"name":"子"')
      .replace('"name":"Tab"', '"name":"页签"'),
  );
  assert.deepEqual(result.unmapped, []);
  assert.equal(result.replacements.length, 3);
  assert.equal(
    transformMenu(result.content, { root: "根", child: "子", tab: "页签" })
      .modified,
    false,
  );
});

test("menu failures are explicit and do not invent translations", () => {
  assert.throws(() => transformMenu('[{"name":]', {}));
  const source = '[{"i18nKey":"missing","name":"Missing"}]';
  const result = transformMenu(source, {});
  assert.equal(result.content, source);
  assert.deepEqual(result.unmapped, [{ id: "missing", message: "Missing" }]);
  assert.throws(() =>
    extractAndReplace("const message = { defaultMessage:", {}),
  );
});

function workspace(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "zsv-transform-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const apps = path.join(root, "apps");
  const shared = path.join(root, "shared");
  fs.mkdirSync(apps);
  fs.mkdirSync(path.join(shared, "config/src/menu"), { recursive: true });
  const env = { ...process.env, ZSV_APP_DIR: apps, ZSV_SHARED_DIR: shared };
  delete env.ZSV_SCAN_DIRS;
  delete env.I18N_PRODUCT;
  delete env.I18N_TARGET_LOCALE;
  return {
    apps,
    shared,
    run: (...args) =>
      spawnSync(
        process.execPath,
        [scriptPath, "zsv", "--locale=en-US", ...args],
        { env, encoding: "utf8" },
      ),
  };
}

for (const [kind, badSource] of [
  [
    "missing mapping",
    'const b = { id: "missing.zsv13579", defaultMessage: "Missing" };',
  ],
  ["missing id", 'const b = { defaultMessage: "Missing" };'],
  ["parse error", "const b = { defaultMessage:"],
]) {
  test(`CLI ${kind} prevents writes to preceding valid files`, (t) => {
    const fixture = workspace(t);
    const first = path.join(fixture.apps, "a.ts");
    const source =
      'const a = { id: "about.introduction.service", defaultMessage: "中文" };';
    fs.writeFileSync(first, source);
    fs.writeFileSync(path.join(fixture.apps, "z.ts"), badSource);
    const result = fixture.run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.equal(fs.readFileSync(first, "utf8"), source);
    assert.match(result.stderr, /No files were written/);
  });
}

test("CLI discovers both configured menu files, previews and applies idempotently", (t) => {
  const fixture = workspace(t);
  const menu = path.join(fixture.shared, "config/src/menu/menu.json");
  const list = path.join(fixture.shared, "config/src/menu/list.json");
  const source =
    '[{"key":"vm","menuKey":"vm","name":{"id":"virtualization.vm","name":"虚拟机"}}]\n';
  const derived =
    '[{"key":"vm","i18nKey":"virtualization.vm","name":"虚拟机"}]\n';
  fs.writeFileSync(menu, source);
  fs.writeFileSync(list, derived);
  const preview = fixture.run("--dry-run");
  assert.equal(preview.status, 0, preview.stderr);
  assert.match(preview.stdout, /menu\.json/);
  assert.match(preview.stdout, /list\.json/);
  assert.equal(fs.readFileSync(menu, "utf8"), source);
  assert.equal(fs.readFileSync(list, "utf8"), derived);
  const sourceOnly = fixture.run("--menu-source-only");
  assert.equal(sourceOnly.status, 0, sourceOnly.stderr);
  assert.notEqual(fs.readFileSync(menu, "utf8"), source);
  assert.equal(fs.readFileSync(list, "utf8"), derived);
  const apply = fixture.run();
  assert.equal(apply.status, 0, apply.stderr);
  assert.notEqual(fs.readFileSync(list, "utf8"), derived);
  const again = fixture.run("--dry-run");
  assert.equal(again.status, 0, again.stderr);
  assert.match(again.stdout, /Total replacements:\s+0\b/);
});

test("invalid menu JSON prevents otherwise valid source writes", (t) => {
  const fixture = workspace(t);
  const file = path.join(fixture.apps, "a.ts");
  const source =
    'const a = { id: "about.introduction.service", defaultMessage: "中文" };';
  fs.writeFileSync(file, source);
  fs.writeFileSync(
    path.join(fixture.shared, "config/src/menu/menu.json"),
    '[{"name":]',
  );
  const result = fixture.run();
  assert.equal(result.status, 1, result.stderr);
  assert.equal(fs.readFileSync(file, "utf8"), source);
});

test("translates capacity tooltip literal concatenation using the entire expression range", () => {
  const expression =
    '"# 容量信息\\n" +\n' +
    '  "展示该数据中心下物理 CPU 、物理内存和物理存储资源总量以及使用情况。"';
  const source = `const descriptor = { id: "zone.storage.info.tooltip", defaultMessage: ${expression} };`;
  const result = extractAndReplace(source, {
    "zone.storage.info.tooltip": "# Capacity\nTotal {count}",
  });
  assert.equal(
    result.content,
    'const descriptor = { id: "zone.storage.info.tooltip", defaultMessage: "# Capacity\\nTotal {count}" };',
  );
  assert.equal(
    source.slice(result.replacements[0].start, result.replacements[0].end),
    expression,
  );
  assert.deepEqual(result.dynamic, []);
  assert.equal(
    extractAndReplace(result.content, {
      "zone.storage.info.tooltip": "# Capacity\nTotal {count}",
    }).modified,
    false,
  );
});

test("only folds string concatenations and leaves runtime or numeric expressions unresolved", () => {
  const result = extractAndReplace(
    'const messages = [{ id: "a" + `b`, defaultMessage: "A" + (`B` + "C") },' +
      '{ id: "runtime", defaultMessage: "A" + value },' +
      '{ id: "numeric", defaultMessage: "A" + 1 }];',
    { ab: "Translated", runtime: "Runtime", numeric: "Number" },
  );
  assert.equal(result.replacements.length, 1);
  assert.equal(result.replacements[0].original, "ABC");
  assert.equal(result.dynamic.length, 2);
});

test("rejects malformed system translation nodes without touching custom metadata", () => {
  for (const node of [
    { source: "system", i18nKey: "task", name: 42 },
    { source: "system", i18nKey: "task" },
    { key: "task", menuKey: "task", name: { name: "Task" } },
    { key: "task", menuKey: "task", name: { id: "task", name: null } },
    { source: "system", i18nKey: 42, name: "Task" },
  ]) {
    assert.throws(
      () => transformMenu(JSON.stringify([node]), { task: "任务" }),
      /Invalid menu translation/,
    );
  }
  const custom =
    '[{"source":"custom","i18nKey":"task","name":42},{"name":{"name":"Custom"}}]';
  assert.equal(transformMenu(custom, {}).content, custom);
});
