import type * as Apollo from "@apollo/client";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { Form } from "@zstack/design";
import React, { useMemo } from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { IntlProvider } from "react-intl";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  createClusterConfigDefaultValues,
  type ClusterConfigFormValues,
} from "../../../action/schema";
import HostSetting from "../host-setting";
import VmSetting from "../vm-setting";

const services = vi.hoisted(() => ({
  queryGlobalConfig: vi.fn(),
  globalConfigDataMap: {
    "kvm-ignoreMsrs": { value: "true" },
    "kvm-reservedMemory": { value: "8G" },
    "vm-emulateHyperV": { value: "true" },
  },
  cpuData: {
    getCustomCpuMode: {
      list: [null, "none", "host-model", "host-passthrough", "Skylake-Client"],
    },
  },
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  useLazyGlobalConfigQuery: () => services,
}));
vi.mock("@apollo/client", async (importOriginal) => ({
  ...(await importOriginal<typeof Apollo>()),
  useQuery: () => ({ data: services.cpuData }),
}));
vi.mock("@zstack/virtualization-resource/src/gql/vm.gql", () => ({
  getCustomCpuMode: {},
}));

const scrollDescriptor = Object.getOwnPropertyDescriptor(
  Element.prototype,
  "scrollIntoView",
);
beforeAll(() => {
  Object.defineProperty(Element.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
});
afterAll(() => {
  if (scrollDescriptor) {
    Object.defineProperty(
      Element.prototype,
      "scrollIntoView",
      scrollDescriptor,
    );
  } else {
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  }
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

interface MountOptions {
  section: "host" | "vm";
  isCreate?: boolean;
  values?: Partial<ClusterConfigFormValues>;
}

function mount({ section, isCreate = false, values }: MountOptions) {
  let currentForm!: UseFormReturn<ClusterConfigFormValues>;
  const createElement = vi.fn();

  function Harness() {
    const form = useForm<ClusterConfigFormValues>({
      mode: "onChange",
      defaultValues: { ...createClusterConfigDefaultValues(), ...values },
    });
    currentForm = form;
    // Match AdvancedConfig: a root watch update must not recreate the child.
    const content = useMemo(() => {
      createElement();
      return section === "host" ? (
        <HostSetting form={form} isCreate={isCreate} />
      ) : (
        <VmSetting form={form} isCreate={isCreate} />
      );
    }, [form]);
    return <Form {...form}>{content}</Form>;
  }

  render(
    <IntlProvider
      locale="zh-CN"
      defaultLocale="zh-CN"
      messages={{
        none: "无",
        "vm.cpuMode.hostModel": "兼容",
        "vm.cpuMode.hostPassthrough": "直通",
        "cluster.field.cpuModel.select.option.slot.custom.mode": "自定义模式",
      }}
    >
      <Harness />
    </IntlProvider>,
  );
  return { form: currentForm, createElement };
}

async function openOptions(trigger: HTMLElement) {
  fireEvent.keyDown(trigger, { key: "Enter" });
  return screen.findAllByRole("option");
}

function closeOptions() {
  fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
}

describe("memoized advanced settings with real RHF subscriptions", () => {
  it.each([false, true])(
    "updates KB/MB disabled both ways from initial Huge Pages=%s without changing memory",
    async (enabled) => {
      const { form, createElement } = mount({
        section: "host",
        values: {
          premiumClusterHugepageEnable: enabled,
          kvmReservedMemory: { number: 512, unit: "M" },
        },
      });
      const toggle = screen.getByTestId(
        "field-switch-premiumClusterHugepageEnable",
      );

      for (const expected of [enabled, !enabled, enabled]) {
        if (form.getValues("premiumClusterHugepageEnable") !== expected) {
          fireEvent.click(toggle);
        }
        expect(toggle.getAttribute("aria-checked")).toBe(String(expected));
        expect(form.getValues("premiumClusterHugepageEnable")).toBe(expected);
        const options = await openOptions(screen.getByRole("combobox"));
        expect(options.map((option) => option.textContent)).toEqual([
          "KB",
          "MB",
          "GB",
        ]);
        for (const name of ["KB", "MB"]) {
          const option = screen.getByRole("option", { name });
          expect(option.getAttribute("aria-disabled") === "true").toBe(
            expected,
          );
          if (expected) {
            fireEvent.click(option);
          }
          expect(form.getValues("kvmReservedMemory")).toEqual({
            number: 512,
            unit: "M",
          });
        }
        expect(
          screen
            .getByRole("option", { name: "GB" })
            .getAttribute("aria-disabled"),
        ).not.toBe("true");
        closeOptions();
        expect(form.getValues("kvmReservedMemory")).toEqual({
          number: 512,
          unit: "M",
        });
      }
      expect(createElement).toHaveBeenCalledTimes(1);
    },
  );

  it("preserves host create initialization without dirtying initialized fields", () => {
    const { form } = mount({ section: "host", isCreate: true });
    expect(services.queryGlobalConfig).toHaveBeenCalledTimes(1);
    expect(form.getValues("kvmIgnoreMsrs")).toBe(true);
    expect(form.getValues("kvmReservedMemory")).toEqual({
      number: 8,
      unit: "G",
    });
    expect(form.getFieldState("kvmReservedMemory")).toMatchObject({
      isDirty: false,
      isTouched: false,
    });
  });

  it("updates VM CPU choices immediately in both architecture directions", async () => {
    const { form, createElement } = mount({ section: "vm" });
    for (const architecture of ["x86_64", "aarch64", "x86_64"]) {
      act(() => form.setValue("architecture", architecture));
      expect(form.getValues("architecture")).toBe(architecture);
      const options = await openOptions(screen.getAllByRole("combobox")[0]);
      expect(options.map((option) => option.textContent)).toEqual(
        architecture === "aarch64"
          ? [
              "兼容",
              "直通",
              "自定义模式",
              "Kunpeng-920",
              "FT-2000+",
              "Tengyun-S2500",
            ]
          : ["无", "兼容", "直通", "自定义模式", "Skylake-Client"],
      );
      expect(
        screen
          .getByRole("option", { name: "自定义模式" })
          .getAttribute("aria-disabled"),
      ).toBe("true");
      closeOptions();
    }
    expect(createElement).toHaveBeenCalledTimes(1);
  });

  it.each(["x86_64", "aarch64"])(
    "updates create defaults from %s on architecture changes without marking them dirty",
    (initialArchitecture) => {
      const { form, createElement } = mount({
        section: "vm",
        isCreate: true,
        values: { architecture: initialArchitecture },
      });
      for (const architecture of [
        initialArchitecture,
        initialArchitecture === "x86_64" ? "aarch64" : "x86_64",
        initialArchitecture,
      ]) {
        act(() => form.setValue("architecture", architecture));
        const arm = architecture === "aarch64";
        expect(form.getValues("cpuMode")).toBe(
          arm ? "host-passthrough" : "none",
        );
        expect(form.getValues("vmVideoType")).toBe(arm ? "virtio" : "vga");
        expect(
          screen.getAllByRole("combobox").map((element) => element.textContent),
        ).toEqual([arm ? "直通" : "无", arm ? "virtio" : "vga"]);
        for (const name of [
          "cpuMode",
          "vmVideoType",
          "vmEmulateHyperV",
        ] as const) {
          expect(form.getFieldState(name)).toMatchObject({
            isDirty: false,
            isTouched: false,
          });
        }
      }
      expect(form.getValues("vmEmulateHyperV")).toBe(true);
      expect(services.queryGlobalConfig).toHaveBeenCalledTimes(1);
      expect(createElement).toHaveBeenCalledTimes(1);
    },
  );

  it("does not apply create defaults or query global configuration in edit mode", () => {
    const { form } = mount({
      section: "vm",
      values: {
        cpuMode: "host-model",
        vmVideoType: "qxl",
        vmEmulateHyperV: false,
      },
    });
    act(() => form.setValue("architecture", "aarch64"));
    expect(form.getValues()).toMatchObject({
      cpuMode: "host-model",
      vmVideoType: "qxl",
      vmEmulateHyperV: false,
    });
    expect(services.queryGlobalConfig).not.toHaveBeenCalled();
  });
});
