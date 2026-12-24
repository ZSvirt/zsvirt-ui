import { afterEach, describe, expect, it, vi } from "vitest";

import { shouldUseChineseChainIllustration } from "./chain-illustration-locale";

describe("backup chain illustration locale", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not use Chinese illustrations in English Only mode", () => {
    vi.stubGlobal("__ZSV_ENGLISH_ONLY__", true);

    expect(shouldUseChineseChainIllustration("zh-CN")).toBe(false);
    expect(shouldUseChineseChainIllustration("zh_CN")).toBe(false);
  });

  it.each(["zh-CN", "zh_CN"])("uses Chinese illustrations for %s", (locale) => {
    vi.stubGlobal("__ZSV_ENGLISH_ONLY__", false);
    expect(shouldUseChineseChainIllustration(locale)).toBe(true);
  });

  it("uses English illustrations for the English locale", () => {
    vi.stubGlobal("__ZSV_ENGLISH_ONLY__", false);
    expect(shouldUseChineseChainIllustration("en-US")).toBe(false);
  });
});
