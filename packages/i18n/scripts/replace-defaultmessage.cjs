#!/usr/bin/env node
/**
 * replace-defaultmessage.cjs
 *
 * 替换 ZSV apps 中的 formatMessage/MessageDescriptor 的 defaultMessage
 * 使用指定 i18n JSON 中的目标语言值。
 *
 * 用法:
 *   node packages/i18n/scripts/replace-defaultmessage.cjs [product] [appsDir] [--locale=en-US] [--dry-run]
 *
 * 参数:
 *   product   - 可选，仅支持 zsv
 *   appsDir   - apps 目录路径 (默认: 从项目根目录推导)
 *   --locale  - 目标语言（默认: en-US）
 *   --dry-run - 仅打印不修改文件
 *   --menu-source-only - ZSV 仅迁移菜单维护源，随后使用已有 derive 更新 list.json
 *
 * 环境变量:
 *   ZSV_APP_DIR     - 覆盖 apps 目录
 *   ZSV_SHARED_DIR  - 覆盖 shared 目录（ZSV 可独立设置）
 *   ZSV_SCAN_DIRS   - 覆盖扫描目录，多个目录用系统 path delimiter 分隔
 *   I18N_PRODUCT    - 覆盖产品名
 *   I18N_TARGET_LOCALE - 覆盖目标语言
 */

const fs = require("fs");
const path = require("path");
const parser = require("@babel/parser");
const traverse = require("@babel/traverse").default;

// ========== 配置解析 ==========

function getConfig() {
  const args = process.argv.slice(2);

  // 从环境变量读取（优先级最高，来自 BFF）
  let product = process.env.I18N_PRODUCT || "zsv";
  let targetLocale = process.env.I18N_TARGET_LOCALE || "en-US";
  let appsDir = process.env.ZSV_APP_DIR || null;
  let dryRun = false;
  let menuSourceOnly = false;
  const positionalArgs = [];

  // 解析命令行参数
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--dry-run") {
      dryRun = true;
    } else if (args[i] === "--menu-source-only") {
      menuSourceOnly = true;
    } else if (args[i].startsWith("--locale=")) {
      targetLocale = args[i].slice("--locale=".length);
    } else if (!args[i].startsWith("--")) {
      positionalArgs.push(args[i]);
    }
  }

  if (positionalArgs[0]) {
    product = positionalArgs[0];
  }

  // 推导项目根目录和 apps 路径
  const projectRoot = findProjectRoot();
  if (product !== "zsv") {
    throw new Error(`Unsupported i18n product: ${product}. Expected zsv.`);
  }
  const productDir = path.join(projectRoot, "zsphere");
  const appsDirOverride = appsDir || positionalArgs[1];
  appsDir = appsDirOverride || path.join(productDir, "apps");
  const sharedDir = process.env.ZSV_SHARED_DIR ||
    (!appsDirOverride && !process.env.ZSV_SCAN_DIRS ? path.join(productDir, "shared") : null);
  const scanDirs = process.env.ZSV_SCAN_DIRS
    ? process.env.ZSV_SCAN_DIRS.split(path.delimiter).filter(Boolean)
    : [appsDir, sharedDir].filter((dir) => dir && fs.existsSync(dir));

  return {
    product,
    targetLocale,
    appsDir,
    scanDirs,
    dryRun,
    sharedDir,
    menuSourceOnly,
    projectRoot,
    i18nPath: path.join(
      projectRoot,
      "packages",
      "i18n",
      "src",
      "zstack",
      product,
      "locale",
    ),
  };
}

function findProjectRoot() {
  let current = __dirname;
  while (current !== "/") {
    if (fs.existsSync(path.join(current, "package.json"))) {
      const pkg = JSON.parse(
        fs.readFileSync(path.join(current, "package.json"), "utf-8"),
      );
      if (pkg.name === "@zstack/ui-next" || pkg.name === "@zsphere/ui") return current;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  throw new Error("Cannot find project root");
}

// ========== i18n JSON 解析 ==========

function loadLocaleDict(i18nPath, targetLocale) {
  const localePath = path.join(i18nPath, `${targetLocale}.json`);

  if (!fs.existsSync(localePath)) {
    throw new Error(`Target locale not found: ${localePath}`);
  }

  const content = fs.readFileSync(localePath, "utf-8");
  return JSON.parse(content);
}

// ========== CJK 检测 ==========

function isChineseText(text) {
  // CJK Unified Ideographs + extensions
  const cjkPattern = /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufa2f]/;
  return cjkPattern.test(text);
}

// ========== TypeScript 文件解析和替换 ==========

/**
 * Translate static descriptor literals in either direction without regenerating
 * source. `chineseOnly` preserves the legacy ZLR/ZMigration CLI policy.
 * Consumers must reject `unmapped`; `dynamic` records unresolved runtime forms.
 * Replacement ranges are UTF-16 offsets into the original input for source maps.
 */
function extractAndReplace(content, targetDict, options = {}) {
  const replacements = [];
  const unmapped = [];
  const dynamic = [];
  const ast = parser.parse(content, {
    sourceType: "unambiguous",
    plugins: ["typescript", "jsx", "decorators-legacy", "importAttributes"],
  });

  traverse(ast, {
    ObjectExpression(objectPath) {
      const node = objectPath.node;
      const defaultProperty = getObjectProperty(node, "defaultMessage");
      if (!defaultProperty) return;
      const idProperty = getObjectProperty(node, "id");
      const message = getStaticMessage(defaultProperty.value);
      const id = idProperty && getStaticMessage(idProperty.value);

      // Other products retain their existing Chinese-only migration policy.
      if (
        options.chineseOnly &&
        (!idProperty ||
          idProperty.value.type !== "StringLiteral" ||
          !["StringLiteral", "TemplateLiteral"].includes(
            defaultProperty.value.type,
          ) ||
          !message ||
          !isChineseText(message.value))
      )
        return;

      if (
        !message ||
        (idProperty && !id) ||
        (!options.chineseOnly &&
          node.properties.some((property) => property.type === "SpreadElement"))
      ) {
        dynamic.push({
          id:
            id?.value ??
            (idProperty
              ? content.slice(idProperty.value.start, idProperty.value.end)
              : ""),
          message:
            message?.value ??
            content.slice(
              defaultProperty.value.start,
              defaultProperty.value.end,
            ),
          line: defaultProperty.loc.start.line,
          reason: !message
            ? "dynamic defaultMessage"
            : !id
              ? "dynamic id"
              : "spread descriptor",
        });
        return;
      }

      const msgId = options.chineseOnly ? id.value.trim() : (id?.value ?? "");
      const targetValue = getTargetValue(
        targetDict,
        msgId,
        options.chineseOnly,
      );
      if (!id || !msgId || targetValue === undefined) {
        unmapped.push({ id: msgId, message: message.value });
        return;
      }
      if (message.value === targetValue) return;
      replacements.push({
        id: msgId,
        original: message.value,
        replacement: targetValue,
        start: message.node.start,
        end: message.node.end,
        newText: serializeMessageLiteral(content, message.node, targetValue),
      });
    },
  });

  return { ...applyReplacements(content, replacements, unmapped), dynamic };
}

function applyReplacements(content, replacements, unmapped) {
  let processed = content;
  for (const { start, end, newText } of [...replacements].sort(
    (a, b) => b.start - a.start,
  )) {
    processed = processed.slice(0, start) + newText + processed.slice(end);
  }
  return {
    content: processed,
    modified: replacements.length > 0,
    replacements,
    unmapped,
  };
}

// Validate as JSON first; AST ranges preserve formatting and every unrelated byte.
// Only menu children/tabs are traversed, never arbitrary metadata/name objects.
function transformMenu(content, targetDict) {
  JSON.parse(content);
  const root = parser.parseExpression(content);
  const replacements = [];
  const unmapped = [];

  function visit(node) {
    if (node.type === "ArrayExpression") {
      node.elements.forEach(visit);
      return;
    }
    if (node.type !== "ObjectExpression") return;
    const source = getObjectProperty(node, "source")?.value;
    if (source && source.value !== "system") return;
    const name = getObjectProperty(node, "name")?.value;
    const i18nKey = getObjectProperty(node, "i18nKey")?.value;
    if (i18nKey && i18nKey.type !== "StringLiteral") {
      throw new Error("Invalid menu translation: i18nKey must be a string");
    }
    let id = i18nKey?.type === "StringLiteral" ? i18nKey.value : undefined;
    let messageNode = name;

    if (
      name?.type === "ObjectExpression" &&
      getObjectProperty(node, "key") &&
      getObjectProperty(node, "menuKey")
    ) {
      const nameId = getObjectProperty(name, "id")?.value;
      if (nameId?.type !== "StringLiteral" || !nameId.value) {
        throw new Error(
          "Invalid menu translation: maintenance name.id must be a nonempty string",
        );
      }
      id = nameId.value;
      messageNode = getObjectProperty(name, "name")?.value;
    }
    if (id && messageNode?.type !== "StringLiteral") {
      throw new Error(
        `Invalid menu translation: name for "${id}" must be a string`,
      );
    }
    if (typeof id === "string" && id && messageNode?.type === "StringLiteral") {
      const targetValue = getTargetValue(targetDict, id);
      if (targetValue === undefined) {
        unmapped.push({ id, message: messageNode.value });
      } else if (targetValue !== messageNode.value) {
        replacements.push({
          id,
          original: messageNode.value,
          replacement: targetValue,
          start: messageNode.start,
          end: messageNode.end,
          newText: JSON.stringify(targetValue),
        });
      }
    }
    for (const key of ["children", "tabs"]) {
      const children = getObjectProperty(node, key)?.value;
      if (children?.type === "ArrayExpression") visit(children);
    }
  }
  visit(root);
  return applyReplacements(content, replacements, unmapped);
}

function transformJson(content, targetDict) {
  const data = JSON.parse(content);
  const replacements = [];
  const unmapped = [];

  function visit(value) {
    if (!value || typeof value !== "object") return;
    const id = typeof value.id === "string" ? value.id : value.i18nKey;
    const message = value.defaultMessage;
    if (typeof id === "string" && id && typeof message === "string" && isChineseText(message)) {
      const replacement = getTargetValue(targetDict, id, true);
      if (replacement === undefined) {
        unmapped.push({ id, message });
      } else if (replacement !== message) {
        value.defaultMessage = replacement;
        replacements.push({ id, original: message, replacement });
      }
    }
    Object.values(value).forEach(visit);
  }

  visit(data);
  const modified = replacements.length > 0;
  return { content: modified ? `${JSON.stringify(data, null, 2)}\n` : content, modified, replacements, unmapped };
}

function getObjectProperty(objectExpression, name) {
  return objectExpression.properties.find((property) => {
    if (property.type !== "ObjectProperty") return false;
    if (!property.computed && property.key.type === "Identifier")
      return property.key.name === name;
    return property.key.type === "StringLiteral" && property.key.value === name;
  });
}

function getStaticMessage(valueNode) {
  while (
    [
      "TSAsExpression",
      "TSSatisfiesExpression",
      "TSNonNullExpression",
      "TypeCastExpression",
    ].includes(valueNode.type)
  ) {
    valueNode = valueNode.expression;
  }
  if (valueNode.type === "StringLiteral") {
    return { value: valueNode.value, node: valueNode };
  }

  if (valueNode.type === "BinaryExpression" && valueNode.operator === "+") {
    const left = getStaticMessage(valueNode.left);
    const right = getStaticMessage(valueNode.right);
    if (left && right) {
      return { value: left.value + right.value, node: valueNode };
    }
  }

  if (
    valueNode.type === "TemplateLiteral" &&
    valueNode.expressions.length === 0
  ) {
    return {
      value:
        valueNode.quasis[0]?.value.cooked ?? valueNode.quasis[0]?.value.raw,
      node: valueNode,
    };
  }

  return undefined;
}

function getTargetValue(targetDict, msgId, legacy = false) {
  const ownValue = (key) =>
    Object.prototype.hasOwnProperty.call(targetDict, key)
      ? targetDict[key]
      : undefined;
  let targetValue = ownValue(msgId);
  if (legacy && !targetValue && msgId.includes(".")) {
    const normalized = msgId.replace(/^\.*/, "").replace(/\.$/, "");
    targetValue = ownValue(normalized) || ownValue("." + normalized);
  }
  return typeof targetValue === "string" && (!legacy || targetValue.length > 0)
    ? targetValue
    : undefined;
}

function serializeMessageLiteral(content, valueNode, targetValue) {
  if (valueNode.type === "TemplateLiteral") {
    return `\`${escapeTemplateLiteralValue(targetValue)}\``;
  }

  const originalLiteral = content.slice(valueNode.start, valueNode.end);
  const quote = originalLiteral.startsWith("'") ? "'" : '"';
  return `${quote}${escapeStringLiteralValue(targetValue, quote)}${quote}`;
}

function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function escapeStringLiteralValue(value, quote) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(new RegExp(escapeRegex(quote), "g"), `\\${quote}`)
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n")
    .replace(/\t/g, "\\t")
    .replace(
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u2028\u2029]/g,
      (character) =>
        `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
    );
}

function escapeTemplateLiteralValue(value) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/`/g, "\\`")
    .replace(/\$\{/g, "\\${")
    .replace(/\r/g, "\\r");
}

// ========== 文件扫描和批量替换 ==========

function scanFiles(scanDirs) {
  const files = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;

    const entries = fs.readdirSync(dir);
    for (const entry of entries) {
      const fullPath = path.join(dir, entry);
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory()) {
        // Skip node_modules and build artifacts
        if (
          entry === "node_modules" ||
          entry === ".next" ||
          entry === "dist" ||
          entry === "__pycache__"
        )
          continue;
        walk(fullPath);
      } else if (/\.(tsx?|json)$/.test(entry)) {
        files.push(fullPath);
      }
    }
  }

  const dirs = Array.isArray(scanDirs) ? scanDirs : [scanDirs];
  dirs.forEach((dir) => walk(path.resolve(dir)));
  return [...new Set(files)].sort();
}

function getRelativePath(filePath, scanDirs) {
  const dirs = Array.isArray(scanDirs) ? scanDirs : [scanDirs];
  const root = dirs.find((dir) => filePath.startsWith(`${dir}${path.sep}`));

  return root ? path.relative(root, filePath) : filePath;
}

// ========== 主逻辑 ==========

function main() {
  const config = getConfig();
  console.log("ZSV/i18n defaultMessage locale replacement");
  console.log(`Product:    ${config.product}`);
  console.log("Scan dirs:");
  config.scanDirs.forEach((dir) => console.log(`  - ${dir}`));
  console.log(`I18N path:  ${config.i18nPath}`);
  console.log(`Locale:     ${config.targetLocale}`);
  if (config.dryRun) console.log("Mode:       DRY RUN (no files modified)");

  const targetDict = loadLocaleDict(config.i18nPath, config.targetLocale);
  const files = scanFiles(config.scanDirs);
  const menuFiles =
    config.sharedDir
      ? (config.menuSourceOnly ? ["menu.json"] : ["menu.json", "list.json"])
          .map((name) =>
            path.resolve(config.sharedDir, "config", "src", "menu", name),
          )
          .filter((file) => fs.existsSync(file))
      : [];
  console.log(`Found ${files.length} source and JSON files to scan`);
  const pending = [];
  let failures = 0;
  let totalReplacements = 0;
  let dynamicCount = 0;

  // Plan every edit before writing, so missing mappings or parse errors cannot
  // leave a partially migrated tree. Dry-run exercises this identical path.
  for (const filePath of new Set([...files, ...menuFiles].map((file) => path.resolve(file)))) {
    try {
      const content = fs.readFileSync(filePath, "utf-8");
      const isMenu = menuFiles.includes(filePath);
      if (!isMenu && !content.includes("defaultMessage")) continue;
      const result = isMenu
        ? transformMenu(content, targetDict)
        : filePath.endsWith(".json")
          ? transformJson(content, targetDict)
          : extractAndReplace(content, targetDict);
      const relative = getRelativePath(filePath, config.scanDirs);
      for (const { id, message } of result.unmapped) {
        failures++;
        console.error(
          `${relative}: id="${id}" has no ${config.targetLocale} mapping; defaultMessage=${JSON.stringify(message)}`,
        );
      }
      for (const { id, message, line, reason } of result.dynamic || []) {
        dynamicCount++;
        console.warn(
          `${relative}:${line}: ${reason}; id=${JSON.stringify(id)}; defaultMessage=${JSON.stringify(message)}`,
        );
      }
      if (!result.modified) continue;
      pending.push({ filePath, content: result.content });
      totalReplacements += result.replacements.length;
      console.log(
        `${relative}: ${result.replacements.length} planned replacements`,
      );
    } catch (error) {
      failures++;
      console.error(`Error processing ${filePath}: ${error.message}`);
    }
  }

  console.log(`Files processed:     ${pending.length}`);
  console.log(`Total replacements:  ${totalReplacements.toLocaleString()}`);
  console.log(`Dynamic descriptors: ${dynamicCount} (reported, unchanged)`);
  if (failures) {
    console.error(`${failures} mapping/parse error(s). No files were written.`);
    process.exitCode = 1;
    return;
  }
  if (config.dryRun) {
    console.log("This was a dry run. Use without --dry-run to apply changes.");
    return;
  }
  for (const { filePath, content } of pending) {
    fs.writeFileSync(filePath, content, "utf-8");
  }
}

module.exports = { extractAndReplace, transformMenu };

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
