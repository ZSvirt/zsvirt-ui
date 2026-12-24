import { fireEvent, render, screen, within } from "@testing-library/react";
import type { CloneVmInstancePayload } from "@zstack/zsphere-types/graphql";
import React from "react";
import { Controller, useForm, type UseFormReturn } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useQueryReleatedResource } from "../../../../edit-config/hardware/hooks";
import type { CloneVmValues } from "../../../schema";
import {
  buildCloneVmPayload,
  CloneTypeEnum,
  getCloneInitialValues,
} from "../../../utils";
import Hardware from "../index";

// Keep real react-hook-form subscriptions and the hardware/payload implementation.
// Replace visual primitives and remote resource pickers with accessible controls.
vi.mock("@zstack/design", () => {
  const Container = ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  );
  return {
    Button: ({
      children,
      onClick,
      disabled,
    }: React.ComponentProps<"button">) => (
      <button type="button" onClick={onClick} disabled={disabled}>
        {children}
      </button>
    ),
    Checkbox: () => null,
    FormControl: Container,
    FormField: (props: React.ComponentProps<typeof Controller>) => (
      <Controller {...props} />
    ),
    FormItem: Container,
    FormLabel: Container,
    FormMessage: () => null,
    Text: Container,
    TabsRoot: Container,
    TabsList: Container,
    TabsTrigger: ({ label }: { label: React.ReactNode }) => <span>{label}</span>,
  };
});

vi.mock("@zstack/form", () => {
  type FieldProps = {
    form: UseFormReturn<CloneVmValues>;
    name: string;
    label?: React.ReactNode;
    disabled?: boolean;
    options?: Array<{ label: React.ReactNode; value: string }>;
  };
  const Select = ({
    form,
    name,
    label,
    disabled,
    options = [],
  }: FieldProps) => (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <label>
          {label}
          <select
            aria-label={name}
            disabled={disabled}
            value={field.value ?? ""}
            onChange={field.onChange}
          >
            <option value="" />
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      )}
    />
  );
  return {
    FieldStack: ({ children }: { children?: React.ReactNode }) => (
      <div>{children}</div>
    ),
    InputField: ({ form, name, disabled }: FieldProps) => (
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <input
            aria-label={name}
            disabled={disabled}
            value={field.value ?? ""}
            onChange={field.onChange}
          />
        )}
      />
    ),
    InputNumberField: () => null,
    InputUnitField: () => null,
    RadioGroupField: Select,
    SelectField: Select,
    SwitchField: ({ form, name, disabled }: FieldProps) => (
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <input
            type="checkbox"
            aria-label={name}
            disabled={disabled}
            checked={Boolean(field.value)}
            onChange={field.onChange}
          />
        )}
      />
    ),
  };
});

vi.mock("@zstack/icon", () => ({ Icon: () => null, IconPlus: () => null }));
vi.mock("@zstack/zsphere-illustration", () => ({ Illustration: () => null }));
vi.mock(
  "@zstack/virtualization-resource/src/pages/primary-storage/list",
  () => ({ default: () => null }),
);
vi.mock(
  "@zstack/virtualization-resource/src/pages/ceph-primary-storage-pool/list",
  () => ({ default: () => null }),
);
vi.mock("@zstack/virtualization-resource/src/pages/l3-network/list", () => ({
  default: () => null,
}));
vi.mock(
  "@zstack/virtualization-resource/src/pages/security-group/list",
  () => ({ default: () => null }),
);

vi.mock("@zstack/zsphere-components", () => ({
  ModalSelect: ({
    title,
    value = [],
    onChange,
    transformKey,
    disabledBtn,
    children,
  }: {
    title: string;
    value?: Array<{ uuid?: string; poolName?: string }>;
    onChange: (
      value: Array<{
        uuid?: string;
        poolName?: string;
        type?: string;
        defaultProtocol?: string;
        name?: string;
      }>,
    ) => void;
    transformKey?: string;
    disabledBtn?: boolean;
    children?: React.ReactElement<{
      filterItem?: (storage: unknown) => boolean;
    }>;
  }) => (
    <select
      aria-label={title}
      disabled={disabledBtn}
      value={value[0]?.poolName ?? value[0]?.uuid ?? ""}
      onChange={(event) => {
        const selected = event.target.value;
        onChange(
          !selected
            ? []
            : transformKey === "poolName"
              ? [{ poolName: selected }]
              : [
                  {
                    uuid: selected,
                    name: selected,
                    type: selected.startsWith("ceph")
                      ? "Ceph"
                      : selected === "vhost-data"
                        ? "Addon"
                        : "SharedBlock",
                    defaultProtocol:
                      selected === "vhost-data" ? "Vhost" : undefined,
                  },
                ],
        );
      }}
    >
      <option value="">Auto</option>
      {(transformKey === "poolName"
        ? ["root-pool", "data-pool", "replacement-pool"]
        : [
            "ceph-root",
            "ceph-data",
            "ceph-third",
            "ceph-other",
            "shared-data",
            "vhost-data",
            "l3-1",
            "l3-2",
            "l3-new",
          ]
      ).map((value) => (
        <option
          key={value}
          value={value}
          disabled={children?.props.filterItem?.({
            uuid: value,
            type: value === "vhost-data" ? "Addon" : "SharedBlock",
            defaultProtocol: value === "vhost-data" ? "Vhost" : undefined,
          })}
        >
          {value}
        </option>
      ))}
    </select>
  ),
  SortableList: () => null,
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  ZSVHardwareTabs: ({
    items,
    addAction,
  }: {
    items: Array<{
      key: string;
      label: string;
      content?: React.ReactNode;
      canDelete?: boolean;
      onDelete?: () => void;
    }>;
    addAction: React.ReactNode;
  }) => (
    <div>
      {items.map((item) => (
        <section key={item.key} aria-label={item.label}>
          {item.canDelete ? (
            <button type="button" onClick={item.onDelete}>
              Delete {item.label}
            </button>
          ) : null}
          {item.content}
        </section>
      ))}
      {addAction}
    </div>
  ),
  ZSVHardwareTabsAddButton: ({
    children,
    onClick,
  }: React.ComponentProps<"button">) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
}));

vi.mock("@zstack/zsphere-types", () => ({
  L3NetworkQueryType: { CreateInstance: "CreateInstance" },
  Op: { eq: "eq", ne: "ne" },
  PrimaryStorageType: {
    Ceph: "Ceph",
    SharedBlock: "SharedBlock",
    Addon: "Addon",
  },
}));
vi.mock("@zstack/zsphere-utils", async (importOriginal) => {
  const { isVhostStorage } =
    await importOriginal<typeof import("@zstack/zsphere-utils")>();
  return {
    formatBytesToSize: (value: number) => String(value),
    formatConditions: (conditions: unknown) => conditions,
    formatStorageToObj: () => ({ number: undefined, unit: "Mbps" }),
    ipv6Netmask2prefix: vi.fn(),
    isVhostStorage,
  };
});
vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: (
      { defaultMessage, id }: { defaultMessage?: string; id: string },
      values?: Record<string, string | number>,
    ) =>
      Object.entries(values ?? {}).reduce(
        (text, [key, value]) => text.replace(`{${key}}`, String(value)),
        defaultMessage ?? id,
      ),
  }),
}));
vi.mock("react-markdown", () => ({ default: () => null }));
vi.mock("../../../../../create/basic-config/os", () => ({
  getNicTypeByOs: () => "virtio",
}));
vi.mock("../../../../../create/encryption-ui", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("../../../../../create/encryption-ui")
  >();
  return {
    ...actual,
    useDefaultKeyProviderAvailable: () => ({ available: true, loading: false }),
    useVmEncryptionUiText: () => ({}),
  };
});
vi.mock(
  "../../../../../create/hardware-and-config/hardware/netcard/components/ip-input",
  () => ({ default: () => null }),
);
vi.mock("../../../../edit-config/hardware/hooks", () => ({
  useQueryReleatedResource: vi.fn(),
}));
vi.mock(
  "../../../../../create-vm-by-resource/vm-template/advance-card/hardware/tpm",
  () => ({
    TpmConfigMethodEnum: { Reset: "Reset", Retain: "Retain" },
  }),
);

const sourceVm = { uuid: "source-vm", cpuNum: 4, platform: "Linux" };
const sourceVolumes = [
  {
    uuid: "root-volume",
    size: 1024,
    primaryStorage: { uuid: "ceph-root", type: "Ceph" },
    systemTag: { VolumeProvisioningStrategy: "ThickProvisioning" },
  },
  {
    uuid: "data-volume-1",
    size: 2048,
    primaryStorage: { uuid: "ceph-data", type: "Ceph" },
    systemTag: { VolumeProvisioningStrategy: "ThinProvisioning" },
  },
  {
    uuid: "data-volume-2",
    size: 4096,
    primaryStorage: { uuid: "ceph-third", type: "Ceph" },
    systemTag: { VolumeProvisioningStrategy: "ThickProvisioning" },
  },
];
const sourceNics = [1, 2].map((index) => ({
  uuid: `nic-${index}`,
  state: "enable",
  l3Network: {
    uuid: `l3-${index}`,
    name: `network-${index}`,
    enableIPAM: false,
    ipRanges: [],
  },
  usedIps: [],
  securityGroup: [],
}));

type Payload = CloneVmInstancePayload & { vmNicParams?: string };
const Harness = ({
  onSubmit,
  cloneType = CloneTypeEnum.FullClone,
}: {
  onSubmit: (payload: Payload) => void;
  cloneType?: CloneTypeEnum;
}) => {
  const form = useForm<CloneVmValues>({
    defaultValues: getCloneInitialValues(sourceVm, { locale: "en-US" }),
  });
  return (
    <>
      <Hardware
        form={form}
        visible
        sourceVm={sourceVm}
        currentCloneType={cloneType}
      />
      <button
        type="button"
        onClick={() =>
          onSubmit(
            buildCloneVmPayload({
              values: form.getValues(),
              sourceVm,
              cloneType,
            }),
          )
        }
      >
        Submit
      </button>
    </>
  );
};

const disk = (index: number) =>
  within(screen.getByRole("region", { name: `Disk ${index}` }));
const storage = (index: number) =>
  disk(index).getByRole("combobox", { name: "Select Data Storage" });
const pool = (index: number) =>
  disk(index).getByRole("combobox", { name: "Select a storage pool." });

describe("clone hardware form consumers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useQueryReleatedResource).mockReturnValue({
      volumeList: sourceVolumes,
      nicList: sourceNics,
      vmDnsList: [],
      gpuList: [],
      pcieList: [],
      usbList: [],
      cdromList: [],
      tpmList: [],
    });
  });

  it("shares all data-disk choices, initializes from the first data disk, and clears pools when storage changes", () => {
    const onSubmit = vi.fn<(payload: Payload) => void>();
    render(<Harness onSubmit={onSubmit} />);

    expect(storage(1)).toHaveProperty("value", "ceph-root");
    expect(storage(2)).toHaveProperty("value", "ceph-data");
    expect(storage(3)).toHaveProperty("value", "ceph-data");
    for (const index of [2, 3]) {
      expect(
        disk(index).getByText(
          "Storage location, storage pool, and provision method apply to all data disks.",
        ),
      ).toBeTruthy();
    }
    fireEvent.change(pool(1), { target: { value: "root-pool" } });
    fireEvent.change(pool(3), { target: { value: "data-pool" } });
    expect(pool(2)).toHaveProperty("value", "data-pool");
    expect(pool(3)).toHaveProperty("value", "data-pool");
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(onSubmit.mock.calls.at(-1)![0].diskAOs).toEqual([
      {
        sourceUuid: "root-volume",
        primaryStorageUuid: "ceph-root",
        encrypted: false,
        systemTags: [
          "volumeProvisioningStrategy::ThickProvisioning",
          "ceph::rootPoolName::root-pool",
        ],
      },
      ...["data-volume-1", "data-volume-2"].map((sourceUuid) => ({
        sourceUuid,
        primaryStorageUuid: "ceph-data",
        encrypted: false,
        systemTags: [
          "volumeProvisioningStrategy::ThinProvisioning",
          "ceph::pool::data-pool",
        ],
      })),
    ]);

    fireEvent.change(storage(3), { target: { value: "ceph-other" } });
    expect(storage(2)).toHaveProperty("value", "ceph-other");
    expect(pool(2)).toHaveProperty("value", "");
    expect(pool(3)).toHaveProperty("value", "");
    expect(pool(1)).toHaveProperty("value", "root-pool");
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(onSubmit.mock.calls.at(-1)![0].diskAOs?.slice(1)).toEqual(
      ["data-volume-1", "data-volume-2"].map((sourceUuid) => ({
        sourceUuid,
        primaryStorageUuid: "ceph-other",
        encrypted: false,
        systemTags: ["volumeProvisioningStrategy::ThinProvisioning"],
      })),
    );
    fireEvent.change(pool(2), { target: { value: "replacement-pool" } });
    expect(pool(3)).toHaveProperty("value", "replacement-pool");

    fireEvent.change(storage(2), { target: { value: "shared-data" } });
    expect(
      disk(3).queryByRole("combobox", { name: "Select a storage pool." }),
    ).toBeNull();
    const provision = disk(3).getByRole("combobox", {
      name: "allocationType-1",
    });
    expect(provision).toHaveProperty("value", "ThinProvisioning");
    fireEvent.change(provision, { target: { value: "ThickProvisioning" } });
    expect(
      disk(2).getByRole("combobox", { name: "allocationType-1" }),
    ).toHaveProperty("value", "ThickProvisioning");
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(onSubmit.mock.calls.at(-1)![0].diskAOs?.slice(1)).toEqual(
      ["data-volume-1", "data-volume-2"].map((sourceUuid) => ({
        sourceUuid,
        primaryStorageUuid: "shared-data",
        encrypted: false,
        systemTags: ["volumeProvisioningStrategy::ThickProvisioning"],
      })),
    );
  });

  it("keeps fast-clone storage disabled for every disk and omits disk overrides", () => {
    const onSubmit = vi.fn<(payload: Payload) => void>();
    render(
      <Harness onSubmit={onSubmit} cloneType={CloneTypeEnum.FastFullClone} />,
    );
    for (const index of [1, 2, 3]) {
      expect(storage(index)).toHaveProperty("disabled", true);
      expect(storage(index)).toHaveProperty("value", "");
      expect(
        disk(index).queryByRole("combobox", { name: "Select a storage pool." }),
      ).toBeNull();
    }
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    const payload = onSubmit.mock.calls[0][0];
    expect(payload).not.toHaveProperty("primaryStorageUuidForRootVolume");
    expect(payload).not.toHaveProperty("primaryStorageUuidForDataVolume");
    expect(payload.diskAOs).toEqual([
      { sourceUuid: "root-volume", encrypted: false },
      { sourceUuid: "data-volume-1", encrypted: false },
      { sourceUuid: "data-volume-2", encrypted: false },
    ]);
  });

  it("keeps encryption per disk while sharing storage constraints and serialized targets", () => {
    const onSubmit = vi.fn<(payload: Payload) => void>();
    render(<Harness onSubmit={onSubmit} />);
    const encryption = (index: number) =>
      disk(index).getByRole("checkbox", { name: `diskEncryption-${index - 1}` });

    fireEvent.click(encryption(3));
    expect(encryption(2)).toHaveProperty("checked", false);
    for (const index of [2, 3]) {
      expect(disk(index).getByRole("option", { name: "vhost-data" })).toHaveProperty(
        "disabled",
        true,
      );
    }
    fireEvent.click(encryption(3));
    fireEvent.change(storage(2), { target: { value: "vhost-data" } });
    for (const index of [2, 3]) {
      expect(storage(index)).toHaveProperty("value", "vhost-data");
      expect(encryption(index)).toHaveProperty("disabled", true);
      expect(encryption(index)).toHaveProperty("checked", false);
    }

    fireEvent.change(storage(3), { target: { value: "ceph-other" } });
    fireEvent.click(encryption(3));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(onSubmit.mock.calls.at(-1)![0].diskAOs?.slice(1)).toEqual([
      {
        sourceUuid: "data-volume-1",
        primaryStorageUuid: "ceph-other",
        encrypted: false,
        systemTags: ["volumeProvisioningStrategy::ThinProvisioning"],
      },
      {
        sourceUuid: "data-volume-2",
        primaryStorageUuid: "ceph-other",
        encrypted: true,
        systemTags: ["volumeProvisioningStrategy::ThinProvisioning"],
      },
    ]);
  });

  it.each([false, true])(
    "moves Linux DNS to the remaining first NIC with IPAM=%s and supports removing all NICs then adding one",
    (enableIPAM) => {
      vi.mocked(useQueryReleatedResource).mockReturnValue({
        volumeList: sourceVolumes,
        nicList: sourceNics.map((nic) => ({
          ...nic,
          l3Network: { ...nic.l3Network, enableIPAM },
        })),
        vmDnsList: [],
        gpuList: [],
        pcieList: [],
        usbList: [],
        cdromList: [],
        tpmList: [],
      });
      const onSubmit = vi.fn<(payload: Payload) => void>();
      render(<Harness onSubmit={onSubmit} />);
      fireEvent.change(
        screen.getByRole("combobox", { name: "dnsAllocationType" }),
        { target: { value: "manual" } },
      );
      fireEvent.change(screen.getByRole("textbox", { name: "dnsList.0" }), {
        target: { value: "1.1.1.1" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Delete NIC 1" }));

      const remainingNic = within(
        screen.getByRole("region", { name: "NIC 2" }),
      );
      expect(
        remainingNic.getByRole("combobox", { name: "dnsAllocationType" }),
      ).toHaveProperty("value", "manual");
      const dns = remainingNic.getByRole("textbox", { name: "dnsList.0" });
      expect(dns).toHaveProperty("value", "1.1.1.1");
      fireEvent.change(dns, { target: { value: "9.9.9.9" } });
      fireEvent.click(screen.getByRole("button", { name: "Submit" }));
      const payload = onSubmit.mock.calls.at(-1)![0];
      expect(payload.l3NetworkUuids).toEqual(["l3-2"]);
      expect(JSON.parse(payload.vmNicParams!)).toEqual([
        expect.objectContaining({
          l3NetworkUuid: "l3-2",
          dnsList: ["9.9.9.9"],
        }),
      ]);

      fireEvent.click(screen.getByRole("button", { name: "Delete NIC 2" }));
      expect(
        screen.queryByRole("combobox", { name: "dnsAllocationType" }),
      ).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Submit" }));
      expect(onSubmit.mock.calls.at(-1)![0].l3NetworkUuids).toEqual([]);
      fireEvent.click(screen.getByRole("button", { name: "Add NIC" }));
      const newNic = within(screen.getByRole("region", { name: "NIC 1" }));
      fireEvent.change(
        newNic.getByRole("combobox", { name: "Select Distributed Port Group" }),
        { target: { value: "l3-new" } },
      );
      fireEvent.change(newNic.getByRole("textbox", { name: "dnsList.0" }), {
        target: { value: "8.8.8.8" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Submit" }));
      expect(JSON.parse(onSubmit.mock.calls.at(-1)![0].vmNicParams!)).toEqual([
        expect.objectContaining({
          l3NetworkUuid: "l3-new",
          dnsList: ["8.8.8.8"],
        }),
      ]);
    },
  );
});
