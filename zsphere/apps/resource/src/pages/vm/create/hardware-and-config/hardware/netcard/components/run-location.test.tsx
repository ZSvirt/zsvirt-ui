import { MockedProvider } from "@apollo/client/testing";
import { cleanup, render } from "@testing-library/react";
import type { IQuery } from "@zstack/zsphere-types";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import TemplateNetCard from "../../../../../create-vm-by-resource/vm-template/advance-card/hardware/netcard";
import OvfNetCard from "../../../../ovf-create/netcard";

vi.hoisted(() => {
  vi.stubGlobal("g_main", { apolloClient: {} });
});

const state = vi.hoisted(() => ({
  values: {} as Record<string, unknown>,
  query: undefined as IQuery | undefined,
  autoSelect: undefined as boolean | undefined,
}));

vi.mock("@zstack/virtualization-resource/src/pages/l3-network/list", async () => {
  const ReactModule = await import("react");
  return {
    ConfigContext: ReactModule.createContext({}),
    default: () => null,
    VmNicDefaultNetflowStrategy: () => null,
  };
});
vi.mock(
  "@zstack/virtualization-resource/src/pages/vm/create/hardware-and-config/hardware/netcard/components/port-group",
  () => ({
    PortGroupModalSelect: ({
      children,
      autoSelect,
    }: {
      children: React.ReactElement<{ defaultQuery?: IQuery }>;
      autoSelect?: boolean;
    }) => {
      state.query = children.props.defaultQuery;
      state.autoSelect = autoSelect;
      return null;
    },
  }),
);

vi.mock("@zstack/zsphere-components", () => {
  const Empty = () => null;
  const form = {
    getFieldValue: (name: string) => state.values[name],
    getFieldsValue: () => state.values,
    isFieldTouched: () => false,
    setFields: vi.fn(),
    setFieldsValue: vi.fn(),
  };
  return {
    Form: {
      Item: ({
        children,
      }: {
        children?: React.ReactNode | ((value: typeof form) => React.ReactNode);
      }) => (typeof children === "function" ? children(form) : children),
      useWatch: form.getFieldValue,
    },
    Input: Empty,
    InputUnit: Empty,
    ModalSelect: Empty,
    Select: Object.assign(Empty, { Option: Empty }),
    SortableList: Empty,
    Switch: Empty,
    ZSVForm: { Card: Empty },
    useAuth: () => ({ hasAuth: () => true }),
  };
});
vi.mock("@zstack/design", () => ({
  Checkbox: () => null,
  Text: () => null,
  Tooltip: () => null,
}));
vi.mock("@zstack/zsphere-types", () => ({
  L3NetworkQueryType: {
    CreateInstance: "CreateInstance",
    CREATE_OVF: "CREATE_OVF",
  },
  Op: { eq: "eq", in: "in", notIn: "notIn" },
  PhysicalNicQueryType: {},
  SecurityGroupState: { Disabled: "Disabled" },
}));
vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));
vi.mock("react-markdown", () => ({ default: () => null }));

afterEach(cleanup);

const form = {
  getFieldValue: (name: string) => state.values[name],
  getFieldsValue: () => state.values,
  isFieldTouched: () => false,
  setFields: vi.fn(),
  setFieldsValue: vi.fn(),
};

it("lets a template NIC with an unavailable port group choose a replacement", () => {
  state.values = { "l3NetworkUuids-0": [] };
  state.query = undefined;
  state.autoSelect = undefined;
  render(
    <TemplateNetCard
      form={form}
      index={0}
      zoneUuid="zone-1"
      source={{ __typename: "Zone", uuid: "zone-1" }}
      origin={{
        uuid: "template-nic",
        l3NetworkUuid: "hidden-network",
        physicalNic: { availableVlanIds: false },
      }}
    />,
    { wrapper: MockedProvider },
  );

  expect(state.query).toMatchObject({ type: "CreateInstance" });
  expect(state.autoSelect).toBe(false);
});

describe("OVF backup storage scope", () => {
  it.each([
    { __typename: "Cluster", uuid: "cluster-1" },
    { __typename: "HostVO", uuid: "host-1", cluster: { uuid: "cluster-1" } },
  ])(
    "preserves storage constraints and the source $__typename scope",
    (source) => {
      state.values = { backupStorage: [{ uuid: "storage-1" }] };
      render(
        <OvfNetCard form={form} index={0} zoneUuid="zone-1" source={source} />,
        { wrapper: MockedProvider },
      );
      expect(state.query?.type).toBe("CREATE_OVF");
      expect(state.query?.extraConditions).toContainEqual({
        key: "backupStorageUuid",
        op: "eq",
        value: "storage-1",
      });
      expect(state.query?.extraConditions).toContainEqual({
        key: "zoneUuid",
        op: "eq",
        value: "zone-1",
      });
      expect(
        state.query?.conditions?.filter(({ key }) =>
          ["clusterUuid", "hostUuid"].includes(key),
        ),
      ).toEqual([
        { key: "clusterUuid", op: "eq", value: "cluster-1" },
        ...(source.__typename === "HostVO"
          ? [{ key: "hostUuid", op: "eq", value: "host-1" }]
          : []),
      ]);
    },
  );
});
