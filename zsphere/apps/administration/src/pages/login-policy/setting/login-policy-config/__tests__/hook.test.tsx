import { renderHook } from "@testing-library/react";
import React from "react";
import { IntlProvider } from "react-intl";
import { describe, expect, it, vi } from "vitest";

import { useGlobalConfigList } from "../hook";

const ignoreIntlError = vi.fn();
const lockLoginAttemptsKey =
  "virtualization.passwordStrategy.lock.login.attempts.maximum";

const messages = {
  "globalConfig.passwordStrategy.lock.login.attempts.maximum":
    "连续登录失败次数上限",
  "virtualization.cloud.platform.login.policy": "云平台登录策略",
  "virtualization.globalConfig.passwordStrategy.lock.login.period.alert":
    "来自 i18n 的连续登录失败锁定提示",
  "virtualization.minute": "分钟",
  "virtualization.platform.strategy": "平台策略",
};

vi.mock(
  "../../../../system-parameter/hooks/useVirtualizationGlobalConfig",
  () => ({
    useVirtualizationGlobalConfig: (globalConfigs: unknown[]) => ({
      allGlobalConfig: globalConfigs,
      globalConfigValueMap: {},
    }),
  }),
);

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <IntlProvider locale="zh-CN" messages={messages} onError={ignoreIntlError}>
    {children}
  </IntlProvider>
);

const wrapperWithoutAlertMessage = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const {
    "virtualization.globalConfig.passwordStrategy.lock.login.period.alert":
      _alertMessage,
    ...messagesWithoutAlert
  } = messages;

  return (
    <IntlProvider
      locale="zh-CN"
      messages={messagesWithoutAlert}
      onError={ignoreIntlError}
    >
      {children}
    </IntlProvider>
  );
};

describe("useGlobalConfigList", () => {
  it("uses i18n message for lock login attempts alert", () => {
    const { result } = renderHook(() => useGlobalConfigList(), { wrapper });
    const lockLoginAttempts = result.current.allGlobalConfig.find(
      (item) => item.key === lockLoginAttemptsKey,
    );

    expect(lockLoginAttempts?.alertMessage).toBe(
      "来自 i18n 的连续登录失败锁定提示",
    );
  });

  it("falls back to defaultMessage for lock login attempts alert", () => {
    const { result } = renderHook(() => useGlobalConfigList(), {
      wrapper: wrapperWithoutAlertMessage,
    });
    const lockLoginAttempts = result.current.allGlobalConfig.find(
      (item) => item.key === lockLoginAttemptsKey,
    );

    expect(lockLoginAttempts?.alertMessage).toBe(
      "After enabled, the maximum number of consecutive failed login attempts must be an integer in the range [1, 10]. The lockout duration for consecutive failed logins must be an integer in the range (0, 1440].",
    );
  });
});
