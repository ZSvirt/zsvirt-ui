const fs = require("node:fs");
const MagicString = require("magic-string");
const remapping = require("@ampproject/remapping");
const { extractAndReplace, transformMenu } = require("../scripts/replace-defaultmessage.cjs");

const dictionaries = new Map();

function readDictionary(filename) {
  const stat = fs.statSync(filename);
  const cached = dictionaries.get(filename);
  if (cached && cached.mtime === stat.mtimeMs && cached.size === stat.size) {
    return cached.value;
  }
  const value = JSON.parse(fs.readFileSync(filename, "utf8"));
  dictionaries.set(filename, { mtime: stat.mtimeMs, size: stat.size, value });
  return value;
}

module.exports = function localeDefaultsLoader(content, inputMap) {
  this.cacheable();
  const { locale, dictionaryPath, kind } = this.getOptions();
  try {
    this.addDependency(dictionaryPath);
    const dictionary = readDictionary(dictionaryPath);
    const result = kind === "menu"
      ? transformMenu(content, dictionary)
      : extractAndReplace(content, dictionary);
    if (result.unmapped.length) {
      throw new Error(`Missing translations: ${result.unmapped.map(({ id, message }) => `${id}: ${message}`).join("; ")}`);
    }
    if (!result.modified) {
      this.callback(null, content, inputMap);
      return;
    }
    let map;
    if (this.sourceMap) {
      const source = new MagicString(content);
      for (const { start, end, newText } of result.replacements) {
        source.overwrite(start, end, newText);
      }
      map = JSON.parse(source.generateMap({ source: this.resourcePath, includeContent: true, hires: true }).toString());
      if (inputMap) {
        map = remapping([map, typeof inputMap === "string" ? JSON.parse(inputMap) : inputMap], () => null);
      }
    }
    this.callback(null, result.content, map);
  } catch (cause) {
    this.callback(new Error(`[i18n ${locale}] ${this.resourcePath}: ${cause.message}`, { cause }));
  }
};
