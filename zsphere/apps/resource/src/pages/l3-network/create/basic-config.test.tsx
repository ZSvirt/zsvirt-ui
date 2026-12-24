import { fireEvent, render, screen } from "@testing-library/react";
import { Op } from "@zstack/zsphere-types";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { expect, it, vi } from "vitest";

import CreatePortGroupModal from "../config/create-port-group-modal";
import BasicConfig from "./basic-config";

const { useQuery, renderSwitchList } = vi.hoisted(() => ({
  useQuery: vi.fn(() => ({ refetch: vi.fn() })),
  renderSwitchList: vi.fn(),
}));

vi.mock("@apollo/client", () => ({ useQuery }));
vi.mock("@zstack/design", () => ({
  Button: "button",
  RadioGroup: ({ onValueChange, options }: {
    onValueChange: (value: string) => void;
    options: { value: string }[];
  }) => options?.some(({ value }) => value === "all") ? (
    <button type="button" onClick={() => onValueChange("all")}>
      All switches
    </button>
  ) : null,
}));
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogBase: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@zstack/zsphere-components", () => ({
  Form: {
    Item: ({ children }: { children: ReactNode }) => children,
    useFormInstance: () => ({}),
  },
  InputDebounce: () => null,
  TextArea: () => null,
  ModalSelect: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@zstack/zsphere-hooks", () => ({
  IIsRequiredType: { select: "select" },
  useValidator: () => ({
    commonNameRules: [],
    isRequired: () => undefined,
    validatorUniqName: () => undefined,
  }),
}));
vi.mock("./index", () => ({ default: () => null }));

vi.mock("@zstack/virtualization-resource/src/pages/l2-network/list", () => ({
  default: ({ defaultQuery }: { defaultQuery?: unknown }) => {
    if (defaultQuery) renderSwitchList(defaultQuery);
    return null;
  },
}));

const switchTypes = {
  key: "type",
  op: Op.notIn,
  values: ["VxlanNetworkPool", "HardwareVxlanNetworkPool", "portGroup"],
};
const cluster = { key: "cluster.uuid", op: "in", values: ["cluster-1"] };
const recommended = "CreateL3DefaultCandidate";
const all = "CreateL3AllCandidate";

it("uses cluster scope for recommended and all switch rows and counts", () => {
  render(
    <IntlProvider locale="en">
      <BasicConfig source={{ __typename: "Cluster", uuid: "cluster-1" }} />
    </IntlProvider>,
  );

  const conditions = expect.arrayContaining([cluster, switchTypes]);
  expect(renderSwitchList).toHaveBeenLastCalledWith({
    type: recommended,
    conditions,
  });
  for (const type of [recommended, all]) {
    expect(useQuery).toHaveBeenCalledWith(expect.anything(), {
      variables: { type, conditions },
      fetchPolicy: "no-cache",
    });
  }

  fireEvent.click(screen.getByRole("button", { name: "All switches" }));
  expect(renderSwitchList).toHaveBeenLastCalledWith({ type: all, conditions });
});

it("shows recommended and all switches in the port-group action picker", () => {
  render(
    <IntlProvider locale="en">
      <CreatePortGroupModal
        visible
        view="main"
        position="toolbar"
        setVisible={vi.fn()}
      />
    </IntlProvider>,
  );

  const conditions = [switchTypes];
  expect(renderSwitchList).toHaveBeenLastCalledWith({
    type: recommended,
    conditions,
  });
  fireEvent.click(screen.getByRole("button", { name: "All switches" }));
  expect(renderSwitchList).toHaveBeenLastCalledWith({ type: all, conditions });
});
