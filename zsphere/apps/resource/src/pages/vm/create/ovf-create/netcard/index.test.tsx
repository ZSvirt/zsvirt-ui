import { MockedProvider } from "@apollo/client/testing";
import { readFileSync } from "node:fs";

import { render, screen } from "@testing-library/react";
import { Form } from "antd";
import { buildSchema, executeSync } from "graphql";
import type { DocumentNode } from "graphql";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import NetCard from ".";

vi.hoisted(() => {
  vi.stubGlobal("g_main", { apolloClient: {} });
});

const { network, selection } = vi.hoisted(() => ({
  network: { uuid: "network-1", enableSRIOV: true },
  selection: { query: undefined as DocumentNode | undefined },
}));

vi.mock("@zstack/virtualization-resource/src/gql/port-group.gql", async () => {
  const { parse, separateOperations } = await import("graphql");
  const document = parse(readFileSync("src/gql/port-group.gql", "utf8"));
  return separateOperations(document);
});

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
    PortGroupModalSelect: ({ autoSelectGql }: { autoSelectGql: DocumentNode }) => {
      selection.query = autoSelectGql;
      return null;
    },
  }),
);

vi.mock("@zstack/design", () => ({
  Checkbox: () => null,
  Text: "span",
}));
vi.mock("@zstack/zsphere-components", async () => {
  const { Form, Input, Select, Switch } = await import("antd");
  return {
    Form,
    Input,
    InputUnit: ({
      id,
      value,
    }: {
      id?: string;
      value?: { number?: number };
    }) => <input id={id} value={value?.number ?? ""} readOnly />,
    Select,
    Switch,
    ModalSelect: () => null,
    SortableList: () => null,
    ZSVForm: { Card: ({ children }: React.PropsWithChildren) => children },
  };
});

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addListener: () => {},
    removeListener: () => {},
  }));
});

afterEach(() => vi.unstubAllGlobals());

const renderNetCard = () => {
  const initialValues = {
    "l3NetworkUuids-0": [network],
    "netCardQosEnabled-0": true,
    "outboundBandwidth-0": { number: 10, unit: "Mbps" },
    "inboundBandwidth-0": { number: 20, unit: "Mbps" },
  };
  const Fixture = () => {
    const [form] = Form.useForm();
    return (
      <IntlProvider locale="en">
        <Form form={form} initialValues={initialValues}>
          <NetCard form={form} index={0} zoneUuid="zone-1" source={undefined} />
        </Form>
      </IntlProvider>
    );
  };
  return render(<Fixture />, { wrapper: MockedProvider });
};

it("requests the SR-IOV capability in the OVF port group selector", () => {
  renderNetCard();
  if (!selection.query) throw new Error("OVF selector did not receive a query");
  const schema = buildSchema(`
    input Condition { key: String }
    enum SortDirectionValidValues { ASC }
    enum L3NetworkQueryType { CREATE_OVF }
    type L3Network { uuid: String, enableSRIOV: Boolean }
    type L3NetworkList { total: Int, list: [L3Network] }
    type Query { l3NetworkList: L3NetworkList }
  `);
  const result = executeSync({
    schema,
    document: selection.query,
    rootValue: { l3NetworkList: { total: 1, list: [network] } },
  });
  expect(result.errors).toBeUndefined();
  expect(result.data?.l3NetworkList.list).toEqual([network]);
});

it("preserves configured NIC bandwidth in the OVF form", () => {
  renderNetCard();
  expect(screen.getByLabelText<HTMLInputElement>("Transmit Bandwidth").value).toBe("10");
  expect(screen.getByLabelText<HTMLInputElement>("Receive Bandwidth").value).toBe("20");
});
