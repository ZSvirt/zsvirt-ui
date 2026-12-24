import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { useWatch } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useQueryReleatedResource } from "../../../../edit-config/hardware/hooks";
import { CloneTypeEnum } from "../../../utils";
import Hardware from "../index";

const { formatConditionsMock } = vi.hoisted(() => ({
  formatConditionsMock: vi.fn((conditions: unknown) => conditions),
}));

vi.mock("@zstack/design", () => ({
  Button: () => null,
  Checkbox: () => null,
  FormControl: ({ children }: { children?: React.ReactNode }) => children,
  FormField: ({
    render,
  }: {
    render: (props: {
      field: { value: undefined; onChange: ReturnType<typeof vi.fn> };
    }) => React.ReactNode;
  }) => render({ field: { value: undefined, onChange: vi.fn() } }),
  FormItem: ({
    children,
    className,
  }: {
    children?: React.ReactNode;
    className?: string;
  }) => (
    <div className={className} data-testid="form-item">
      {children}
    </div>
  ),
  FormLabel: ({
    children,
    className,
  }: {
    children?: React.ReactNode;
    className?: string;
  }) => <span className={className}>{children}</span>,
  FormMessage: () => null,
  Text: () => null,
  TabsRoot: ({ children }: { children?: React.ReactNode }) => children,
  TabsList: ({ children }: { children?: React.ReactNode }) => children,
  TabsTrigger: ({ label }: { label: React.ReactNode }) => (
    <button role="tab" type="button">
      {label}
    </button>
  ),
}));

vi.mock("@zstack/form", () => ({
  FieldStack: ({ children }: { children?: React.ReactNode }) => children,
  InputField: () => null,
  InputNumberField: () => null,
  InputUnitField: () => null,
  RadioGroupField: () => null,
  SelectField: () => null,
  SwitchField: ({ name, disabled, disabledTooltip }: {
    name: string;
    disabled?: boolean;
    disabledTooltip?: string;
  }) => (
    <input
      type="checkbox"
      disabled={disabled}
      data-testid={`switch-${name}`}
      data-disabled={Boolean(disabled)}
      data-disabled-tooltip={disabledTooltip}
    />
  ),
}));

vi.mock("@zstack/icon", () => ({
  Icon: () => null,
  IconPlus: () => null,
}));

// The resource test config aliases remote list components to one module.
vi.mock("@zstack/virtualization-resource/src/pages/l3-network/list", () => ({
  default: () => null,
}));

vi.mock(
  "@zstack/virtualization-resource/src/pages/primary-storage/list",
  () => ({ default: () => null }),
);

vi.mock(
  "@zstack/virtualization-resource/src/pages/ceph-primary-storage-pool/list",
  () => ({ default: () => null }),
);

vi.mock(
  "@zstack/virtualization-resource/src/pages/security-group/list",
  () => ({ default: () => null }),
);

vi.mock("@zstack/zsphere-components", () => ({
  ModalSelect: ({
    autoDispatch,
    disabledBtn,
    disabledItem,
    modalHeader,
    children,
  }: {
    autoDispatch?: boolean;
    disabledBtn?: boolean;
    disabledItem?: boolean;
    modalHeader?: React.ReactNode;
    children?: React.ReactNode;
  }) => (
    <>
      <button
        type="button"
        disabled={disabledBtn}
        data-disabled-item={String(Boolean(disabledItem))}
      >
        {autoDispatch ? "自动分配" : "选择"}
      </button>
      {modalHeader}
      {children}
    </>
  ),
  SortableList: () => null,
}));

vi.mock("@zstack/zsphere-design-biz", async () => {
  const { createElement } = await import("react");

  return {
    ZSVHardwareTabs: ({
      items,
    }: {
      items: Array<{
        key: string;
        label: string;
        content?: React.ReactNode;
        canDelete?: boolean;
        onDelete?: () => void;
      }>;
    }) =>
      createElement(
        "div",
        null,
        items.map((item) =>
          createElement(
            "div",
            { key: item.key, "data-testid": `hardware-${item.key}` },
            createElement("span", null, item.label),
            item.canDelete
              ? createElement(
                  "button",
                  {
                    "data-testid": `remove-${item.key}`,
                    onClick: item.onDelete,
                    type: "button",
                  },
                  "删除",
                )
              : null,
            item.content,
          ),
        ),
      ),
    ZSVHardwareTabsAddButton: () => null,
  };
});

vi.mock("@zstack/zsphere-illustration", () => ({
  Illustration: () => null,
}));

vi.mock("@zstack/zsphere-types", () => ({
  L3NetworkQueryType: { CreateInstance: "CreateInstance" },
  Op: { eq: "eq", ne: "ne" },
  PrimaryStorageType: { Ceph: "Ceph", SharedBlock: "SharedBlock" },
}));

vi.mock("@zstack/zsphere-utils", () => ({
  formatBytesToSize: (value: number) => String(value),
  formatConditions: formatConditionsMock,
  formatStorageToObj: () => ({ number: 1, unit: "Mbps" }),
  ipv6Netmask2prefix: vi.fn(),
  isVhostStorage: (storage?: { defaultProtocol?: string }) =>
    storage?.defaultProtocol === "Vhost",
}));

vi.mock("react-hook-form", async () => {
  const actual = await vi.importActual("react-hook-form");

  return { ...actual, useWatch: vi.fn() };
});

vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ id }: { id: string }) => id,
  }),
}));

vi.mock("react-markdown", () => ({ default: () => null }));

vi.mock("../../../utils", () => ({
  CloneTypeEnum: {
    FastFullClone: "FastFullClone",
    FullClone: "FullClone",
  },
}));

vi.mock("../../../../../create/basic-config/os", () => ({
  getNicTypeByOs: () => "virtio",
}));

vi.mock("../../../../../create/encryption-ui", () => ({
  getDiskEncryptionField: (index: number) => `diskEncryption-${index}`,
  isDiskEncryptedResource: (resource?: { encrypted?: boolean }) =>
    resource?.encrypted === true,
  isShareableDiskResource: (resource?: { isShareable?: boolean }) =>
    resource?.isShareable === true,
  isVmEncryptionEnabled: (resource?: { vmEncryption?: boolean }) =>
    resource?.vmEncryption === true,
  useDefaultKeyProviderAvailable: () => ({ available: true, loading: false }),
  useVmEncryptionUiText: () => ({ forcedInherited: "forced inherited" }),
  VM_ENCRYPTION_FIELD: "vmEncryption",
}));

vi.mock(
  "../../../../../create/hardware-and-config/hardware/netcard/components/ip-input",
  () => ({ default: () => null }),
);

vi.mock("../../../../edit-config/hardware/hooks", () => ({
  useQueryReleatedResource: vi.fn(),
}));

describe("clone VM hardware NIC list", () => {
  const form = {
    control: {},
    getValues: vi.fn(),
    setValue: vi.fn(),
    unregister: vi.fn(),
    watch: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useWatch).mockReturnValue({ count: 1 });
    vi.mocked(useQueryReleatedResource).mockReturnValue({
      nicList: [
        {
          uuid: "nic-1",
          state: "enable",
          l3Network: { uuid: "l3-1", name: "port-group-1" },
          usedIps: [],
          securityGroup: [],
        },
        {
          uuid: "nic-2",
          state: "enable",
          l3Network: { uuid: "l3-2", name: "port-group-2" },
          usedIps: [],
          securityGroup: [],
        },
      ],
      volumeList: [],
    } as never);
  });

  it("allows every source NIC to be removed", async () => {
    render(
      <Hardware
        form={form as never}
        visible
        sourceVm={{ uuid: "source-vm-uuid", cpuNum: 4 } as never}
        currentCloneType={CloneTypeEnum.FullClone}
      />,
    );

    fireEvent.click(await screen.findByTestId("remove-nic-0"));
    expect(screen.queryByTestId("hardware-nic-0")).toBeNull();

    fireEvent.click(screen.getByTestId("remove-nic-1"));
    expect(screen.queryByTestId("hardware-nic-1")).toBeNull();
    expect(form.unregister).toHaveBeenCalledWith("nicUuid-0");
    expect(form.unregister).toHaveBeenCalledWith("nicUuid-1");
  });

  it("shows the matching pool selector after selecting Ceph storage", () => {
    vi.mocked(useWatch).mockReturnValue({
      count: 1,
      "storePath-1": [{ type: "Ceph", uuid: "ceph-primary-storage" }],
    });
    vi.mocked(useQueryReleatedResource).mockReturnValue({
      nicList: [],
      volumeList: [
        {
          uuid: "root-volume",
          size: 1024,
          primaryStorage: { type: "NFS", uuid: "source-primary-storage" },
        },
        {
          uuid: "data-volume",
          size: 1024,
          primaryStorage: { type: "NFS", uuid: "source-primary-storage" },
        },
      ],
    } as never);

    render(
      <Hardware
        form={form as never}
        visible
        sourceVm={{ uuid: "source-vm-uuid", cpuNum: 4 } as never}
        currentCloneType={CloneTypeEnum.FullClone}
      />,
    );

    expect(screen.getByText("virtualization.storage.pool")).toBeTruthy();
    expect(formatConditionsMock).toHaveBeenCalledWith({
      primaryStorageUuid: "ceph-primary-storage",
      type: "Data",
    });
    const storageLabels = [
      ...screen.getAllByText("clone.vm.disk.storage.path"),
      screen.getByText("virtualization.storage.pool"),
    ];
    expect(
      storageLabels.every((label) =>
        label
          .closest('[data-testid="form-item"]')
          ?.className.includes("items-center"),
      ),
    ).toBe(true);
    expect(
      storageLabels.every((label) => !label.className.includes("mt-[5px]")),
    ).toBe(true);
  });

  it("renders disabled auto-dispatch storage for fast full clone", () => {
    vi.mocked(useQueryReleatedResource).mockReturnValue({
      nicList: [],
      volumeList: [
        {
          uuid: "root-volume",
          size: 1024,
          primaryStorage: { type: "NFS", uuid: "source-primary-storage" },
        },
      ],
    } as never);

    render(
      <Hardware
        form={form as never}
        visible
        sourceVm={{ uuid: "source-vm-uuid", cpuNum: 4 } as never}
        currentCloneType={CloneTypeEnum.FastFullClone}
      />,
    );

    const storageSelector = screen.getByRole("button", {
      name: "自动分配",
    });
    expect(storageSelector).toHaveProperty("disabled", true);
    expect(storageSelector.getAttribute("data-disabled-item")).toBe("true");
    expect(form.setValue).toHaveBeenCalledWith("storePath-0", []);
  });

  it("inherits encrypted disk state and omits disk encryption for RDM", () => {
    vi.mocked(useQueryReleatedResource).mockReturnValue({
      nicList: [],
      volumeList: [
        {
          uuid: "root-volume",
          size: 1024,
          encrypted: true,
          primaryStorage: { type: "NFS", uuid: "source-primary-storage" },
          diskType: "volume",
        },
        {
          uuid: "data-volume",
          size: 1024,
          encrypted: false,
          primaryStorage: { type: "NFS", uuid: "source-primary-storage" },
          diskType: "volume",
        },
        {
          uuid: "rdm-lun",
          size: 1024,
          diskType: "rdm",
        },
      ],
    } as never);

    render(
      <Hardware
        form={form as never}
        visible
        sourceVm={{ uuid: "source-vm-uuid", cpuNum: 4 } as never}
        currentCloneType={CloneTypeEnum.FullClone}
      />,
    );

    expect(screen.getAllByTestId(/^switch-diskEncryption-/)).toHaveLength(2);
    expect(screen.getByTestId("switch-diskEncryption-0").dataset).toMatchObject(
      {
        disabled: "true",
        disabledTooltip: "forced inherited",
      },
    );
    expect(screen.getByTestId("switch-diskEncryption-1").dataset.disabled).toBe(
      "false",
    );
    expect(screen.queryByTestId("switch-diskEncryption-2")).toBeNull();
    expect(form.setValue).toHaveBeenCalledWith("diskEncryption-0", true);
    expect(form.setValue).toHaveBeenCalledWith("diskEncryption-1", false);
    expect(form.setValue).not.toHaveBeenCalledWith(
      "diskEncryption-2",
      expect.anything(),
    );
  });

  it("enables eligible disks when VM encryption is turned on", () => {
    vi.mocked(useWatch).mockReturnValue({
      count: 1,
      vmEncryption: true,
    });
    vi.mocked(useQueryReleatedResource).mockReturnValue({
      nicList: [],
      volumeList: [
        {
          uuid: "root-volume",
          size: 1024,
          encrypted: false,
          primaryStorage: { type: "NFS", uuid: "source-primary-storage" },
          diskType: "volume",
        },
      ],
    } as never);

    render(
      <Hardware
        form={form as never}
        visible
        sourceVm={{ uuid: "source-vm-uuid", cpuNum: 4 } as never}
        currentCloneType={CloneTypeEnum.FullClone}
      />,
    );

    expect(form.setValue).toHaveBeenCalledWith("diskEncryption-0", true);
  });
});
