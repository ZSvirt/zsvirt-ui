import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getZsvEffectiveLocale,
  getZsvLocaleFromSearch,
  shouldRenderLanguageSwitcher,
} from "./locale-mode";

describe("ZSV locale mode", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the requested locale outside English Only mode", () => {
    vi.stubGlobal("__ZSV_ENGLISH_ONLY__", false);

    expect(getZsvEffectiveLocale("zh-CN")).toBe("zh-CN");
    expect(shouldRenderLanguageSwitcher()).toBe(true);
  });

  it("forces en-US and hides language switching in English Only mode", () => {
    vi.stubGlobal("__ZSV_ENGLISH_ONLY__", true);

    expect(getZsvEffectiveLocale("zh-CN")).toBe("en-US");
    expect(getZsvEffectiveLocale()).toBe("en-US");
    expect(shouldRenderLanguageSwitcher()).toBe(false);
  });
});

describe("bootstrap locale query", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("accepts built-in locales and safe catalog candidates", () => {
    vi.stubGlobal("__ZSV_ENGLISH_ONLY__", false);
    expect(getZsvLocaleFromSearch("?lang=en-US")).toBe("en-US");
    expect(getZsvLocaleFromSearch("?lang=zh-CN")).toBe("zh-CN");
    expect(getZsvLocaleFromSearch("?lang=fr-FR")).toBe("fr-FR");
    expect(getZsvLocaleFromSearch("?lang=team_ja")).toBe("team_ja");
    expect(getZsvLocaleFromSearch("?lang=..%2Fprivate")).toBe("");
  });
  it("honors the English-only build", () => {
    vi.stubGlobal("__ZSV_ENGLISH_ONLY__", true);
    expect(getZsvLocaleFromSearch("?lang=zh-CN")).toBe("en-US");
  });
});
