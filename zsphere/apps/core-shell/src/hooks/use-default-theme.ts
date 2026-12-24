import { usePlatformStore } from "@zstack/zsphere-platform-store";
import { useEffect } from "react";

import { applyThemeConfig, loadDefaultThemeConfig } from "../utils/default-theme";
import { getZsvCompanionLocale } from "../utils/locale-mode";

export function useApplyDefaultTheme() {
  const locale = usePlatformStore((state) => getZsvCompanionLocale(state.locale));
  const setThemeConfig = usePlatformStore((state) => state.setThemeConfig);

  useEffect(() => {
    let current = true;
    void loadDefaultThemeConfig(locale)
      .then((themeConfig) => {
        if (!current) return;
        applyThemeConfig(themeConfig);
        setThemeConfig(themeConfig);
      })
      .catch((error: unknown) => {
        console.error("Default theme loading failed:", error);
      });
    return () => {
      current = false;
    };
  }, [locale, setThemeConfig]);
}
