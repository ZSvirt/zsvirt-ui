import { renderHook } from "@testing-library/react";
import { useAction } from "@zstack/zsphere-hooks";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { usePlatformServiceVmStart } from "./use-platform-service-vm-start";

vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: vi.fn(),
}));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <IntlProvider
      locale="zh-CN"
      messages={{
        "power.on": "开机",
      }}
    >
      {children}
    </IntlProvider>
  );
}

describe("usePlatformServiceVmStart", () => {
  const doAction = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAction).mockReturnValue(doAction as never);
  });

  it("starts the platform service VM", () => {
    const onFinish = vi.fn();
    const { result } = renderHook(
      () =>
        usePlatformServiceVmStart({
          onFinish,
        }),
      { wrapper },
    );

    result.current({
      name: "ZCenter Service",
      uuid: "vm-zcenter",
    });

    expect(doAction).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: [{ uuid: "vm-zcenter" }],
        name: "开机",
        total: 1,
        type: "VmInstance",
        onFinish,
      }),
    );
  });
});
