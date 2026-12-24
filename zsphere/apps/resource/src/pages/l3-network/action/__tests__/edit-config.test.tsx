import { act, fireEvent, render, screen } from "@testing-library/react";
import { Form as AntdForm } from "antd";
import type { FormInstance } from "antd";
import { buildSchema, executeSync } from "graphql";
import type { DocumentNode } from "graphql";
import gql from "graphql-tag";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { L3NetworkPlainList } from "zsv_resource_shared/l3-network/mf-index";

import { useIpAllocationItem } from "../../create/ip-range-form";

const state = vi.hoisted(() => ({
  doAction: vi.fn(),
  query: vi.fn(),
  form: undefined as FormInstance | undefined,
  listQuery: undefined as DocumentNode | undefined,
  onOk: undefined as
    | ((values: Record<string, unknown>) => Promise<void>)
    | undefined,
}));

vi.mock("@apollo/client", () => ({
  gql: (parts: TemplateStringsArray) => gql(parts),
  useLazyQuery: () => [state.query, {}],
}));
vi.mock("@zstack/design", () => ({
  Button: "button",
  Tooltip: () => null,
  Input: () => null,
  RadioGroup: () => null,
  Text: () => null,
}));
vi.mock("@zstack/icon", () => ({ Icon: () => null }));
// All virtualization-resource aliases resolve to one module in this test config.
// Keep both consumers in one factory while exercising the real strategy widget.
vi.mock("@zstack/virtualization-resource/src/pages/vm/utils", () => ({
  useIpAllocationItem,
  useValidatorIp: () => vi.fn(),
}));
vi.mock("ahooks", () => ({ usePersistFn: (callback: unknown) => callback }));
vi.mock(
  "../../../../../../resource-shared/src/domain/l3-network/config",
  () => ({
    useActionConfig: () => ({}),
    useColumnConfig: () => [],
    useQueryConfig: () => ({}),
  }),
);
vi.mock(
  "../../../../../../resource-shared/src/components/resource-attribute",
  () => ({
    useDefaultResourceAttributeConfig: () => ({}),
  }),
);
vi.mock("@zstack/zsphere-components", () => {
  const Container = ({ children }: { children?: ReactNode }) => children;
  return {
    TableList: ({ gql: query }: { gql: DocumentNode }) => {
      state.listQuery = query;
      return null;
    },
    Form: Object.assign(
      ({ children }: { children?: ReactNode }) => (
        <AntdForm form={state.form}>{children}</AntdForm>
      ),
      {
        useForm: () => {
          const [form] = AntdForm.useForm();
          state.form = form;
          return [form];
        },
        Item: AntdForm.Item,
        Tooltip: Container,
      },
    ),
    Select: ({
      options,
    }: {
      options: Array<{ label: string; value: string }>;
    }) => (
      <select data-testid="allocation-strategy">
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    ),
    Input: () => null,
    Switch: ({
      checked,
      disabled,
      onChange,
    }: {
      checked?: boolean;
      disabled?: boolean;
      onChange?: (value: boolean) => void;
    }) => (
      <button
        type="button"
        role="switch"
        aria-label="DHCP服务"
        aria-checked={!!checked}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
      />
    ),
    TextArea: () => null,
    Modal: () => null,
  };
});
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: ({
    children,
    onOk,
  }: {
    children?: ReactNode;
    onOk: typeof state.onOk;
  }) => {
    state.onOk = onOk;
    return children;
  },
  DialogWeakP1: () => null,
}));
vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: () => state.doAction,
  useValidator: () => ({
    isRequired: () => ({}),
    numberRange: () => ({}),
    validatorUniqName: () => ({}),
    longDescriptionRules: [],
  }),
}));
vi.mock("@zstack/zsphere-utils", () => ({
  formatResourceName: () => "port group",
}));
vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));

import type { L3Network } from "@zstack/zsphere-types/graphql";
import EditConfig from "../edit-config";

function renderConfig(
  enableIPAM = true,
  strategy = "AscDelayRecycleIpAllocatorStrategy",
  dhcpService = enableIPAM,
  selectedNetwork?: Partial<L3Network>,
) {
  render(
    <EditConfig
      visible
      view="main"
      position="toolbar"
      setVisible={vi.fn()}
      selectedList={[
        {
          uuid: "port-group",
          name: "port group",
          description: "",
          mtu: 1500,
          enableIPAM,
          ipAllocateStrategy: strategy,
          networkServices: dhcpService ? [{ networkServiceType: "DHCP" }] : [],
          ipRanges: [{ ipVersion: 4, ipRangeType: "Normal" }],
          ...selectedNetwork,
        } as unknown as L3Network,
      ]}
    />,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  state.form = undefined;
  state.listQuery = undefined;
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: false,
    media,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
});

afterEach(() => vi.unstubAllGlobals());

describe("edit port group IP allocation", () => {
  it("keeps recycling configuration unchanged", async () => {
    renderConfig();
    expect(
      screen
        .getAllByRole("option")
        .map((option) => option.getAttribute("value")),
    ).toContain("AscDelayRecycleIpAllocator");
    expect(state.form?.getFieldValue("ipAllocateStrategy")).toBe(
      "AscDelayRecycleIpAllocator",
    );
    await act(async () => state.onOk?.(state.form?.getFieldsValue(true)));
    expect(state.doAction).not.toHaveBeenCalled();
  });

  it("hides and does not submit allocation strategy when IPAM and DHCP are disabled", async () => {
    renderConfig(false);
    expect(screen.queryByTestId("allocation-strategy")).toBeNull();
    await act(async () => state.onOk?.(state.form?.getFieldsValue(true)));
    expect(state.doAction).not.toHaveBeenCalled();
  });

  it("allows enabling DHCP and submits its state", async () => {
    renderConfig(true, "RandomIpAllocatorStrategy", false);
    const toggle = screen.getByRole("switch", { name: "DHCP服务" });
    expect(toggle.hasAttribute("disabled")).toBe(false);
    fireEvent.click(toggle);
    expect(state.form?.getFieldValue("dhcpService")).toBe(true);
    await act(async () => state.onOk?.(state.form?.getFieldsValue(true)));
    expect(state.doAction).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: {
          l3NetworkUuid: "port-group",
          dhcpService: true,
          dhcpIpv4: "",
          dhcpIpv6: "",
        },
      }),
    );
  });

  it("keeps allocation available without DHCP", () => {
    renderConfig(true, "AscDelayRecycleIpAllocatorStrategy", false);
    expect(
      screen
        .getAllByRole("option")
        .map((option) => option.getAttribute("value")),
    ).toContain("AscDelayRecycleIpAllocator");
  });

  it("edits the ordinary network returned by the switch tab", () => {
    const list = render(
      <L3NetworkPlainList view="sub.virtualization.l2-network" />,
    );
    if (!state.listQuery) {
      throw new Error("The port-group list did not provide its query");
    }
    // Execute the real list selection against a minimal edit-field schema:
    // passing the richer server fixture straight to the editor masks missing fields.
    const result = executeSync({
      schema: buildSchema(`
      input Condition { key: String, op: String, value: String }
      enum L3NetworkQueryType { All }
      enum SortDirectionValidValues { asc desc }
      type Query { l3NetworkList: NetworkPage }
      type NetworkPage { list: [L3Network], total: Int }
      type L3Network {
        uuid: String, name: String, description: String, mtu: Int,
        enableIPAM: Boolean, ipAllocateStrategy: String,
        l2Network: L2NetworkRef, vSwitch: L2NetworkRef,
        portGroup: PortGroup
        networkServices: [NetworkService], ipRanges: [IpRange]
      }
      type L2NetworkRef {
        uuid: String
      }
      type PortGroup { uuid: String, vlanId: String }
      type NetworkService { networkServiceType: String }
      type IpRange { ipVersion: Int, ipRangeType: String }
    `),
      document: state.listQuery,
      rootValue: {
        l3NetworkList: {
          list: [
            {
              uuid: "port-group",
              name: "port group",
              description: "",
              mtu: 1500,
              enableIPAM: true,
              ipAllocateStrategy: "AscDelayRecycleIpAllocatorStrategy",
              l2Network: {
                uuid: "l2",
              },
              vSwitch: {
                uuid: "switch",
              },
              portGroup: {
                uuid: "port-group",
                vlanId: "120",
              },
              networkServices: [{ networkServiceType: "DHCP" }],
              ipRanges: [{ ipVersion: 4, ipRangeType: "Normal" }],
            },
          ],
          total: 1,
        },
      },
    });
    expect(result.errors).toBeUndefined();
    const page = result.data?.l3NetworkList as { list: L3Network[] };
    list.unmount();
    renderConfig(
      true,
      "AscDelayRecycleIpAllocatorStrategy",
      true,
      page.list[0],
    );
    expect(
      Array.from(
        screen.getByTestId("allocation-strategy").querySelectorAll("option"),
      ).map((option) => option.getAttribute("value")),
    ).toEqual([
      "RandomIpAllocator",
      "FirstAvailableIpAllocator",
      "AscDelayRecycleIpAllocator",
    ]);
    expect(state.form?.getFieldValue("ipAllocateStrategy")).toBe(
      "AscDelayRecycleIpAllocator",
    );
  });
});

describe("edit port group VLAN ID", () => {
  it("allows clearing an existing VLAN ID", async () => {
    vi.stubGlobal("g_main", {
      apolloClient: {
        query: vi.fn().mockResolvedValue({
          data: { validateVlanIdUsed: { result: true } },
        }),
      },
    });
    renderConfig(false, "RandomIpAllocatorStrategy", false, {
      portGroup: { uuid: "port-group", vlanId: "100" },
    });

    await act(async () => {
      state.form!.setFieldsValue({ vlanId: "" });
      await expect(state.form!.validateFields(["vlanId"])).resolves.toEqual({
        vlanId: "",
      });
    });
  });

  it.each([
    { vlanId: "4094", valid: true },
    { vlanId: "4095", valid: false },
  ])("validates VLAN ID $vlanId", async ({ vlanId, valid }) => {
    renderConfig(false, "RandomIpAllocatorStrategy", false, {
      portGroup: { uuid: "port-group", vlanId },
    });
    const validation = state.form!.validateFields(["vlanId"]);
    if (valid) {
      await expect(validation).resolves.toEqual({ vlanId });
    } else {
      await expect(validation).rejects.toMatchObject({
        errorFields: [{ name: ["vlanId"] }],
      });
    }
  });
});
