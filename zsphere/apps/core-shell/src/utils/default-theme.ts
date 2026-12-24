import alova from "@zstack/alova-instance";
import type { ThemeConfig } from "@zstack/zsphere-platform-store";

import {
  getZsvCompanionLocale,
  ZSV_DEFAULT_LOCALE,
  ZSV_ENGLISH_LOCALE,
} from "./locale-mode";
import {
  applyZSvirtDefaultBranding,
  getFaviconLinkAttributes,
} from "./zsvirt-brand";

const getFallbackThemeConfig = (locale: string): ThemeConfig => {
  const effectiveLocale =
    locale === ZSV_ENGLISH_LOCALE ? ZSV_ENGLISH_LOCALE : ZSV_DEFAULT_LOCALE;

  return {
    themeMode: "light",
    themeColor: "blue",
    browserTitle: "ZStack",
    favicon: `/public/theme/default/${effectiveLocale}/favicon.ico`,
    loginTitle:
      effectiveLocale === ZSV_ENGLISH_LOCALE
        ? "Welcome to ZStack Cloud"
        : "欢迎使用 ZStack 云平台",
    loginLogo: `/public/theme/default/${effectiveLocale}/logo.svg`,
    bannerLogo: `/public/theme/default/${effectiveLocale}/logo-bar.svg`,
    bannerTitle:
      effectiveLocale === ZSV_ENGLISH_LOCALE ? "ZStack Cloud" : "ZStack 云平台",
    bannerFontSize: "14px",
    overviewTitle:
      effectiveLocale === ZSV_ENGLISH_LOCALE
        ? "Real-Time Monitor"
        : "ZStack实时监控",
    overviewMode: "classicalBlue",
    overviewMonitorType: "externalMonitor",
  };
};

export const normalizeDefaultThemeLocale = (locale?: string) => {
  return getZsvCompanionLocale(locale || ZSV_DEFAULT_LOCALE);
};

export const loadDefaultThemeConfig = async (locale?: string) => {
  const effectiveLocale = normalizeDefaultThemeLocale(locale);
  const fallbackConfig = getFallbackThemeConfig(effectiveLocale);
  const dataUrls = [
    `/public/theme/default/${effectiveLocale}/data.json`,
    `/theme/default/${effectiveLocale}/data.json`,
  ];

  for (const dataUrl of dataUrls) {
    try {
      const config = await alova.Get<ThemeConfig>(dataUrl).send();
      return applyZSvirtDefaultBranding({
        ...fallbackConfig,
        ...config,
        themeMode: config.themeMode || fallbackConfig.themeMode,
        themeColor: config.themeColor || fallbackConfig.themeColor,
      });
    } catch {
      // Try the next static asset location.
    }
  }

  return applyZSvirtDefaultBranding(fallbackConfig);
};

export const applyThemeConfig = (themeConfig: ThemeConfig) => {
  document.title = themeConfig.browserTitle || "";

  if (themeConfig.favicon) {
    const faviconAttributes = getFaviconLinkAttributes(themeConfig.favicon);
    const link = document.createElement("link");
    link.rel = "shortcut icon";
    link.type = faviconAttributes.type;
    link.href = faviconAttributes.href;
    document.head.appendChild(link);
  }

  localStorage.setItem("themeConfig", JSON.stringify(themeConfig));
};
