import { renderHook } from "@testing-library/react";
import { useAction } from "@zstack/zsphere-hooks";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { usePlatformServiceVmStop } from "./use-platform-service-vm-stop";

vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: vi.fn(),
}));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <IntlProvider
      locale="zh-CN"
      messages={{
        "platformService.action.shutdown": "关机",
      }}
    >
      {children}
    </IntlProvider>
  );
}

describe("usePlatformServiceVmStop", () => {
  const doAction = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAction).mockReturnValue(doAction as never);
  });

  it("stops the platform service VM instead of undeploying the service", () => {
    const onFinish = vi.fn();
    const { result } = renderHook(
      () =>
        usePlatformServiceVmStop({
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
        payload: [
          {
            uuid: "vm-zcenter",
            stopHA: true,
          },
        ],
        name: "关机",
        total: 1,
        type: "VmInstance",
        onFinish,
      }),
    );
  });
});
