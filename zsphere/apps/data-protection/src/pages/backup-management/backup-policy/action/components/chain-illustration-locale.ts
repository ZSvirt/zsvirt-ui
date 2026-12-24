declare const __ZSV_ENGLISH_ONLY__: boolean | undefined;

export const shouldUseChineseChainIllustration = (locale: string) => {
  const englishOnly =
    typeof __ZSV_ENGLISH_ONLY__ === "boolean" && __ZSV_ENGLISH_ONLY__;
  return !englishOnly && (locale === "zh-CN" || locale === "zh_CN");
};
