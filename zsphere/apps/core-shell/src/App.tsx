import { ApolloProvider } from "@apollo/client";
import { OverlayProvider, Toaster } from "@zstack/design";
import { AppearanceSettingsProvider } from "@zstack/zsphere-design-biz";
import {
  platformStore,
  usePlatformStore,
} from "@zstack/zsphere-platform-store";
import type { ActionTaskResult } from "@zstack/zsphere-types/graphql";
import { getLocalePreferenceFromStorage } from "@zstack/zsphere-utils";
import React, { useEffect, useState } from "react";
import { scan } from "react-scan";
import { Subject } from "rxjs";

import { LocaleProvider } from "./components/locale-provider";
import { useApplyDefaultTheme } from "./hooks/use-default-theme.ts";

/* CSS Cascade Layers 声明 - 必须最先加载 */
import "./layers.css";
/* Tailwind CSS - 核心样式系统（包含 @zstack/design token） */
import "./tailwind.css";
/* Less 全局样式 - antd 和旧组件库（已包裹在 @layer 中） */
import "./global.less";
import { Router } from "./routes/router.tsx";
import client from "./utils/apollo.ts";
import { getZsvLocaleFromSearch } from "./utils/locale-mode.ts";
import "./common.ts";

if (process.env.NODE_ENV === "development") {
  // 默认关闭 react-scan 扫描，只保留工具栏，避免帧率/渲染扫描开关启动即开启
  localStorage.setItem(
    "react-scan-options",
    JSON.stringify({ enabled: false, showToolbar: true }),
  );
  scan({ enabled: false, showToolbar: true });
}

const actionRespSubject = new Subject<{
  data: ActionTaskResult;
  type: "progress" | "finish";
}>();

window.g_action_subscribe = actionRespSubject;

const UnifieWrapper = ({ children }: { children: React.ReactNode }) => {
  useApplyDefaultTheme();

  return children;
};

const App = () => {
  const [candidates] = useState(
    () =>
      [
        getZsvLocaleFromSearch(),
        getLocalePreferenceFromStorage(""),
        platformStore.getState().locale,
      ] as const,
  );
  const setApolloClient = usePlatformStore((state) => state.setApolloClient);

  useEffect(() => {
    setApolloClient(client);
  }, [setApolloClient]);

  return (
    <ApolloProvider client={client}>
      <LocaleProvider candidates={candidates}>
        <OverlayProvider>
          <AppearanceSettingsProvider>
            <Toaster />
            <UnifieWrapper>
              <Router />
            </UnifieWrapper>
          </AppearanceSettingsProvider>
        </OverlayProvider>
      </LocaleProvider>
    </ApolloProvider>
  );
};

export default App;
