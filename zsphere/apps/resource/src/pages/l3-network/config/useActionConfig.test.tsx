import { render, renderHook, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@zstack/virtualization-resource/src/pages/l2-network/list", () => ({
  default: () => null,
}));
vi.mock("@zstack/zsphere-components", () => ({
  useShare: () => ({ verifyShareResource: () => false }),
  verifyCancelShare: () => true,
}));
vi.mock("@zstack/zsphere-engine/src/flat-network", () => ({
  useActionConfig: (options: Array<Record<string, unknown>>) => ({
    list: options,
    viewMap: {},
  }),
}));
vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));
vi.mock("../../../components/resource-attribute", () => ({
  SetResourceAttribute: () => null,
}));
vi.mock("../../host-kernel-interface/create", () => ({
  default: () => null,
}));
vi.mock("../action/add-dns", () => ({ default: () => null }));
vi.mock("../action/add-ip-range", () => ({ default: () => null }));
vi.mock("../action/delete", () => ({ default: () => null }));
vi.mock("../action/edit-config", () => ({ default: () => null }));
vi.mock("../action/share-resource", () => ({ default: () => null }));
vi.mock("../action/update-modal", () => ({ default: () => null }));
vi.mock("../action/validator", () => ({
  addDNS: () => true,
  deleteL3Network: () => true,
  verifyAddIpRange: () => true,
  verifyCreateHostKernelInterface: () => true,
  verifyEditConfig: () => true,
  verifySetShareType: () => true,
}));
vi.mock("../create", () => ({
  default: () => <div data-testid="normal-port-group-form" />,
}));

import useActionConfig from "./useActionConfig";

describe("L3 network create action", () => {
  it("keeps the normal port-group form for a normal distributed switch", () => {
    const { result } = renderHook(() => useActionConfig());
    const createAction = result.current.list.find(
      (action) => action.key === "virtualization.create",
    );
    const ActionWrapper = createAction?.ActionWrapper as ComponentType<
      Record<string, unknown>
    >;

    render(
      <ActionWrapper
        position="toolbar"
        selectedList={[]}
        setVisible={vi.fn()}
        source={{
          __typename: "L2Network",
          name: "Normal DVS",
          uuid: "normal-dvs",
        }}
        view="sub.virtualization.l2-network"
        visible
      />,
    );

    expect(screen.getByTestId("normal-port-group-form")).toBeTruthy();
  });
});
