import { zodResolver } from "@hookform/resolvers/zod";
import { act, cleanup, render, renderHook } from "@testing-library/react";
import {
  setApolloClientResolver,
  useDialogHookFormAdapter,
} from "@zstack/form";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { Cluster } from "@zstack/zsphere-types/graphql";
import { createElement, type ComponentType } from "react";
import { useForm } from "react-hook-form";
import { IntlProvider } from "react-intl";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";
import type { z } from "zod";

vi.mock("@zstack/zsphere-utils", async () => {
  const { isIP, isUint, isOfferingSize, parseNumber } = await vi.importActual<
    typeof import("@zstack/zsphere-utils")
  >("@zstack/zsphere-utils");
  return {
    isIP,
    isUint,
    isOfferingSize,
    parseNumber,
    formatResourceName: () => "Cluster",
  };
});

interface DialogProps {
  form: {
    getFieldsValue: () => ClusterConfigFormValues;
    validateFields: () => Promise<ClusterConfigFormValues>;
  };
  onOk: (values: ClusterConfigFormValues) => Promise<void>;
}

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  doAction: vi.fn(),
  dialog: undefined as DialogProps | undefined,
}));

vi.mock("@zstack/zsphere-hooks", () => ({ useAction: () => mocks.doAction }));
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: (props: DialogProps) => {
    mocks.dialog = props;
    return null;
  },
}));
vi.mock("@zstack/zsphere-components", () => ({
  ResourceCapacity: { Rule: () => null },
}));
vi.mock("../modify-config/basic-config", () => ({ default: () => null }));
vi.mock("../../create/advanced-config", () => ({ default: () => null }));
vi.mock("../../create/advanced-config/host-setting", () => ({
  default: () => null,
}));
vi.mock("../../create/advanced-config/network-setting", () => ({
  default: () => null,
}));
vi.mock("../../create/advanced-config/resource-config", () => ({
  default: () => null,
}));
vi.mock("../../create/advanced-config/vm-setting", () => ({
  default: () => null,
}));

import { createMockIntl } from "@zstack/form/testing";

import {
  buildClusterResourceConfigList,
  buildClusterDrsDialogResourceConfigList,
  buildClusterDrsDialogThresholds,
  createClusterConfigDefaultValues,
  createClusterConfigSchema,
  createClusterConfigValuesFromResource,
  createClusterDrsDialogDefaultValues,
  createClusterDrsDialogSchema,
  createClusterUpdateSchema,
  cpuAndMemoryUsedPercentStr,
  cpuUsedPercentStr,
  memoryUsedPercentStr,
  type ClusterConfigFormValues,
  type ClusterConfigSchemaOptions,
} from "../schema";

const intl = createMockIntl();

beforeEach(() => {
  mocks.query.mockResolvedValue({ data: { resourceList: { list: [] } } });
  mocks.dialog = undefined;
  setApolloClientResolver(() => ({ query: mocks.query }));
});

afterEach(() => {
  cleanup();
  setApolloClientResolver(undefined);
  vi.clearAllMocks();
});

describe("cluster action schemas", () => {
  it("keeps legacy create-cluster default resource configs in the payload", () => {
    expect(
      buildClusterResourceConfigList(createClusterConfigDefaultValues()),
    ).toEqual(
      expect.arrayContaining([
        {
          category: "kvm",
          name: "vm.cpu.hypervisor.feature",
          value: "true",
        },
      ]),
    );
  });

  it("validates update name and description", () => {
    const schema = createClusterUpdateSchema(intl);

    expect(() => schema.parse({ name: "", description: "" })).toThrow(
      "输入内容不能为空",
    );
    expect(() =>
      schema.parse({ name: "cluster-01", description: "x".repeat(2001) }),
    ).toThrow("输入内容需在1~2000字符范围内");
    expect(schema.parse({ name: "cluster-01", description: "" })).toEqual({
      name: "cluster-01",
      description: "",
    });
  });

  describe("complete cluster config values", () => {
    const createValues = (): ClusterConfigFormValues => ({
      ...createClusterConfigDefaultValues(),
      name: "cluster-01",
      zoneUuid: "zone-1",
    });

    it("keeps all 28 UI values and identical input/output types", async () => {
      const schema = createClusterConfigSchema(intl, { requireZone: true });
      const values = createValues();
      expectTypeOf<z.input<typeof schema>>().toEqualTypeOf<
        z.output<typeof schema>
      >();
      expect(Object.keys(values)).toHaveLength(28);
      expect(Object.keys(values).sort()).toEqual(
        Object.keys(schema.shape).sort(),
      );
      expect(await schema.parseAsync(values)).toEqual(values);
      expect(mocks.query).toHaveBeenCalledOnce();
    });

    it("preserves an untouched optional description instead of adding an empty string", async () => {
      const schema = createClusterConfigSchema(intl);
      const values = { ...createValues(), description: undefined };
      expect((await schema.parseAsync(values)).description).toBeUndefined();
      expect(
        (await schema.parseAsync({ ...values, description: "" })).description,
      ).toBe("");
    });

    it("requires non-optional fields instead of supplying schema defaults", async () => {
      const schema = createClusterConfigSchema(intl);
      const values = createValues();
      for (const field of Object.keys(schema.shape)) {
        if (
          [
            "description",
            "cpuUsedPercentThreshold",
            "memoryUsedPercentThreshold",
          ].includes(field)
        )
          continue;
        const incomplete = Object.fromEntries(
          Object.entries(values).filter(([key]) => key !== field),
        );
        const result = await schema.safeParseAsync(incomplete);
        expect({ field, success: result.success }).toEqual({
          field,
          success: false,
        });
        expect(result.error?.issues.map((issue) => issue.path[0])).toContain(
          field,
        );
      }
    });

    it("allows never-mounted thresholds but requires the active one when DRS is enabled", async () => {
      const schema = createClusterConfigSchema(intl);
      const values = {
        ...createValues(),
        cpuUsedPercentThreshold: undefined,
        memoryUsedPercentThreshold: undefined,
      };
      expect((await schema.safeParseAsync(values)).success).toBe(true);
      const active = { ...values, enabledStatus: true };
      expect((await schema.safeParseAsync(active)).success).toBe(false);
      expect(
        (
          await schema.safeParseAsync({
            ...active,
            cpuUsedPercentThreshold: 60,
          })
        ).success,
      ).toBe(true);
      expect(
        (
          await schema.safeParseAsync({
            ...active,
            monitorItem: memoryUsedPercentStr,
            memoryUsedPercentThreshold: 70,
          })
        ).success,
      ).toBe(true);
    });

    it.each([
      "zoneUuid",
      "displayNetworkCidr",
      "migrateNetworkCidr",
      "hostCpuOverProvisioningRatio",
      "memoryOverProvisioning",
      "cpuMode",
      "vmVideoType",
    ])(
      "requires native string input for %s without coercion",
      async (field) => {
        const schema = createClusterConfigSchema(intl);
        const result = await schema.safeParseAsync({
          ...createValues(),
          [field]: 1,
        });
        expect(result.success).toBe(false);
        expect(result.error?.issues.map((issue) => issue.path[0])).toContain(
          field,
        );
      },
    );

    it("allows empty DRS values and optional unit members when DRS is disabled", async () => {
      const values = {
        ...createValues(),
        cpuUsedPercentThreshold: "",
        memoryUsedPercentThreshold: "",
        drsMigrateVmConcurrent: "",
        thresholdDuration: {},
        drsSchedulingInterval: {},
        kvmReservedMemory: {},
      };
      expect(await createClusterConfigSchema(intl).parseAsync(values)).toEqual(
        values,
      );
    });

    it.each([
      {
        monitor: cpuUsedPercentStr,
        active: "cpuUsedPercentThreshold",
        hidden: "memoryUsedPercentThreshold",
      },
      {
        monitor: memoryUsedPercentStr,
        active: "memoryUsedPercentThreshold",
        hidden: "cpuUsedPercentThreshold",
      },
    ])(
      "only validates the active threshold for $monitor",
      async ({ monitor, active, hidden }) => {
        const schema = createClusterConfigSchema(intl);
        const values = {
          ...createValues(),
          enabledStatus: true,
          automationLevel: "Manual",
          monitorItem: monitor,
          [hidden]: "",
        };
        expect((await schema.safeParseAsync(values)).success).toBe(true);
        for (const invalid of ["", 0, 101]) {
          const result = await schema.safeParseAsync({
            ...values,
            [active]: invalid,
          });
          expect(result.success).toBe(false);
          expect(result.error?.issues.map((issue) => issue.path[0])).toEqual([
            active,
          ]);
        }
      },
    );

    it("validates both thresholds when CPU and memory are monitored", async () => {
      const result = await createClusterConfigSchema(intl).safeParseAsync({
        ...createValues(),
        enabledStatus: true,
        monitorItem: cpuAndMemoryUsedPercentStr,
        cpuUsedPercentThreshold: "",
        memoryUsedPercentThreshold: "",
      });
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((issue) => issue.path[0])).toEqual([
        cpuUsedPercentStr,
        memoryUsedPercentStr,
      ]);
    });

    it("keeps optional networks empty and enforces explicit network/zone requirements", async () => {
      const values = { ...createValues(), zoneUuid: "" };
      expect(await createClusterConfigSchema(intl).parseAsync(values)).toEqual(
        values,
      );
      const result = await createClusterConfigSchema(intl, {
        requireZone: true,
        requireDisplayNetworkCidr: true,
        requireMigrateNetworkCidr: true,
      }).safeParseAsync(values);
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((issue) => issue.path[0])).toEqual([
        "zoneUuid",
        "displayNetworkCidr",
        "migrateNetworkCidr",
      ]);
    });

    it("retains duplicate-name, over-provisioning and hugepage memory validation", async () => {
      const schema = createClusterConfigSchema(intl);
      mocks.query.mockResolvedValueOnce({
        data: { resourceList: { list: [{ name: "cluster-01" }] } },
      });
      const duplicate = await schema.safeParseAsync(createValues());
      expect(duplicate.success).toBe(false);
      expect(duplicate.error?.issues[0].path).toEqual(["name"]);
      const invalid = await schema.safeParseAsync({
        ...createValues(),
        hostCpuOverProvisioningRatio: "0",
        memoryOverProvisioning: "0",
        premiumClusterHugepageEnable: true,
        kvmReservedMemory: { number: 1, unit: "G" },
      });
      expect(invalid.success).toBe(false);
      expect(invalid.error?.issues.map((issue) => issue.path[0])).toEqual([
        "hostCpuOverProvisioningRatio",
        "memoryOverProvisioning",
        "kvmReservedMemory",
      ]);
    });

    describe.each([false, true])(
      "reserved memory with hugepage=%s",
      (premiumClusterHugepageEnable) => {
        it.each([
          { entry: "create", options: { requireZone: true } },
          { entry: "edit", options: { originName: "cluster-01" } },
          {
            entry: "host settings",
            options: {
              originName: "cluster-01",
              validateNetwork: false,
              validateOverProvision: false,
            },
          },
        ])("rejects invalid numeric text in $entry", async ({ options }) => {
          const schema = createClusterConfigSchema(intl, options);

          for (const number of [
            "abc",
            "NaN",
            "Infinity",
            "-Infinity",
            "1e309",
          ]) {
            const result = await schema.safeParseAsync({
              ...createValues(),
              premiumClusterHugepageEnable,
              kvmReservedMemory: { number, unit: "G" },
            });

            expect({ number, success: result.success }).toEqual({
              number,
              success: false,
            });
            expect(result.error?.issues).toEqual([
              expect.objectContaining({
                path: ["kvmReservedMemory"],
                message: "无效的容量",
              }),
            ]);
          }
        });

        it("rejects invalid text through the dialog adapter", async () => {
          const values = {
            ...createValues(),
            premiumClusterHugepageEnable,
            kvmReservedMemory: { number: "abc", unit: "G" },
          };
          const schema = createClusterConfigSchema(intl, {
            originName: values.name,
          });
          const { result } = renderHook(() => {
            const form = useForm({
              defaultValues: values,
              resolver: zodResolver(schema),
            });
            return useDialogHookFormAdapter(form, values);
          });

          await act(async () => {
            await expect(result.current.validateFields()).rejects.toMatchObject(
              {
                errorFields: [
                  {
                    name: ["kvmReservedMemory"],
                    errors: ["无效的容量"],
                  },
                ],
              },
            );
          });
        });

        it("preserves optional empty memory values", async () => {
          const schema = createClusterConfigSchema(intl);

          for (const number of [undefined, "", " "]) {
            const values = {
              ...createValues(),
              premiumClusterHugepageEnable,
              kvmReservedMemory: { number, unit: "G" },
            };
            expect(await schema.parseAsync(values)).toEqual(values);
          }
        });

        it("preserves valid numeric and text memory payloads", async () => {
          const schema = createClusterConfigSchema(intl);

          for (const number of [4, "4"]) {
            const values = {
              ...createValues(),
              premiumClusterHugepageEnable,
              kvmReservedMemory: { number, unit: "G" },
            };
            const parsed = await schema.parseAsync(values);

            expect(parsed).toEqual(values);
            expect(
              buildClusterResourceConfigList(parsed, ["kvmReservedMemory"]),
            ).toEqual([
              { category: "kvm", name: "reservedMemory", value: "4G" },
            ]);
          }
        });
      },
    );

    const current: Cluster = {
      uuid: "cluster-1",
      name: "cluster-01",
      zoneUuid: "zone-1",
      description: "Original description",
      isHugePageMemoryCanOpen: true,
      realCpuMemoryCapacity: {},
      resourceConfigValue: {
        hostCpuOverProvisioningRatio: "4",
        mevocoOverProvisioningMemory: "1",
        kvmReservedMemory: "1G",
        haVmHaLevel: "NeverStop",
        vmVmHaAcrossClusters: "true",
        kvmAutoSetVmNicMultiqueue: "true",
      },
    };

    interface EditScenario {
      name: string;
      load: () => Promise<{
        default: ComponentType<IActionWrapperProps<Cluster>>;
      }>;
      options: ClusterConfigSchemaOptions;
      changes: Partial<ClusterConfigFormValues>;
      payload: Record<string, unknown>;
    }

    const scenarios: EditScenario[] = [
      {
        name: "full config",
        load: () => import("../modify-config"),
        options: {},
        changes: {
          description: "Updated description",
          checkCpuModel: true,
          drsSchedulingInterval: { number: 20, unit: "minute" },
          kvmReservedMemory: { number: 2, unit: "G" },
          haVmHaLevel: false,
        },
        payload: {
          clusterUuid: current.uuid,
          description: "Updated description",
          checkCpuModel: "true",
          resourceConfigList: [
            { category: "drs", name: "drs.schedulingInterval", value: "1200" },
            { category: "kvm", name: "reservedMemory", value: "2G" },
            { category: "ha", name: "vm.ha.level", value: "None" },
          ],
        },
      },
      {
        name: "networks",
        load: () =>
          import("../../detail/resource-config/action/modify-network-setting"),
        options: {
          validateOverProvision: false,
          validateReservedMemory: false,
        },
        changes: {
          displayNetworkCidr: "192.0.2.0/24",
          migrateNetworkCidr: "198.51.100.0/24",
          kvmIgnoreMsrs: true,
        },
        payload: {
          clusterUuid: current.uuid,
          displayNetworkCidr: "192.0.2.0/24",
          migrateNetworkCidr: "198.51.100.0/24",
          resourceConfigList: [],
        },
      },
      {
        name: "over-provisioning",
        load: () =>
          import("../../detail/resource-config/action/modify-resource-config"),
        options: { validateNetwork: false, validateReservedMemory: false },
        changes: {
          hostCpuOverProvisioningRatio: "8",
          memoryOverProvisioning: "1.5",
          kvmIgnoreMsrs: true,
        },
        payload: {
          clusterUuid: current.uuid,
          resourceConfigList: [
            {
              category: "host",
              name: "cpu.overProvisioning.ratio",
              value: "8",
            },
            {
              category: "mevoco",
              name: "overProvisioning.memory",
              value: "1.5",
            },
          ],
        },
      },
      {
        name: "host settings",
        load: () =>
          import("../../detail/resource-config/action/modify-host-setting"),
        options: { validateNetwork: false, validateOverProvision: false },
        changes: {
          checkCpuModel: true,
          kvmIgnoreMsrs: true,
          premiumClusterEnableZeroCopy: true,
          premiumClusterHugepageEnable: true,
          kvmReservedMemory: { number: 4, unit: "G" },
          hostCpuOverProvisioningRatio: "8",
        },
        payload: {
          clusterUuid: current.uuid,
          checkCpuModel: "true",
          resourceConfigList: [
            { category: "kvm", name: "ignoreMsrs", value: "true" },
            {
              category: "premiumCluster",
              name: "enable.zeroCopy",
              value: "true",
            },
            {
              category: "premiumCluster",
              name: "hugepage.enable",
              value: "true",
            },
            { category: "kvm", name: "reservedMemory", value: "4G" },
          ],
        },
      },
      {
        name: "VM settings",
        load: () =>
          import("../../detail/resource-config/action/modify-vm-setting"),
        options: {
          validateNetwork: false,
          validateOverProvision: false,
          validateReservedMemory: false,
        },
        changes: {
          cpuMode: "host-model",
          haVmHaLevel: false,
          vmVmHaAcrossClusters: false,
          vmEmulateHyperV: true,
          vmVideoType: "virtio",
          kvmAutoSetVmNicMultiqueue: false,
          kvmIgnoreMsrs: true,
        },
        payload: {
          clusterUuid: current.uuid,
          cpuMode: "host-model",
          resourceConfigList: [
            { category: "ha", name: "vm.ha.level", value: "None" },
            { category: "vm", name: "vm.ha.across.clusters", value: "false" },
            { category: "vm", name: "emulateHyperV", value: "true" },
            { category: "vm", name: "videoType", value: "virtio" },
            {
              category: "kvm",
              name: "auto.set.vm.nic.multiqueue",
              value: "false",
            },
          ],
        },
      },
    ];

    it.each(scenarios)(
      "initializes complete RHF defaults and preserves $name payload",
      async ({ load, options, changes, payload }) => {
        const { default: Component } = await load();
        render(
          createElement(
            IntlProvider,
            { locale: "zh-CN", messages: {} },
            createElement(Component, {
              visible: true,
              setVisible: vi.fn(),
              selectedList: [current],
              position: "row",
              view: "main",
            }),
          ),
        );
        const dialog = mocks.dialog;
        if (!dialog) {
          throw new Error("Edit dialog was not rendered");
        }
        const expectedDefaults = createClusterConfigValuesFromResource(current);
        expect(Object.keys(expectedDefaults)).toHaveLength(28);
        expect(dialog.form.getFieldsValue()).toEqual(expectedDefaults);
        let defaults: ClusterConfigFormValues | undefined;
        await act(async () => {
          defaults = await dialog.form.validateFields();
        });
        expect(defaults).toEqual(expectedDefaults);
        const values = await createClusterConfigSchema(intl, {
          ...options,
          originName: current.name,
        }).parseAsync({ ...expectedDefaults, ...changes });
        await act(async () => {
          await dialog.onOk(values);
        });
        expect(mocks.doAction).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({ payload }),
        );
      },
    );
  });

  describe("cluster DRS dialog schema", () => {
    const createValidValues = () => ({
      automationLevel: "Manual",
      monitorItem: cpuAndMemoryUsedPercentStr,
      cpuUsedPercentThreshold: 60,
      memoryUsedPercentThreshold: 70,
      thresholdDuration: { number: 10, unit: "minute" },
      drsMigrateVmConcurrent: 1,
      drsSchedulingInterval: { number: 5, unit: "minute" },
    });

    it.each([
      { monitorItem: cpuUsedPercentStr, field: "cpuUsedPercentThreshold" },
      {
        monitorItem: memoryUsedPercentStr,
        field: "memoryUsedPercentThreshold",
      },
      {
        monitorItem: cpuAndMemoryUsedPercentStr,
        field: "cpuUsedPercentThreshold",
      },
      {
        monitorItem: cpuAndMemoryUsedPercentStr,
        field: "memoryUsedPercentThreshold",
      },
    ] as const)(
      "rejects cleared $field in $monitorItem mode without defaulting it",
      ({ monitorItem, field }) => {
        const schema = createClusterDrsDialogSchema(intl);

        for (const empty of [undefined, "", " "]) {
          const values = {
            ...createValidValues(),
            monitorItem,
            [field]: empty,
          };
          const result = schema.safeParse(values);

          expect(result.success).toBe(false);
          expect(result.error?.issues).toEqual([
            expect.objectContaining({
              path: [field],
              message: "输入内容需在1~100范围内",
            }),
          ]);
          expect(values[field]).toBe(empty);
        }
      },
    );

    it.each([
      {
        monitorItem: cpuUsedPercentStr,
        hiddenField: "memoryUsedPercentThreshold",
        threshold: "60",
      },
      {
        monitorItem: memoryUsedPercentStr,
        hiddenField: "cpuUsedPercentThreshold",
        threshold: "70",
      },
    ])(
      "does not default or submit hidden $hiddenField",
      ({ monitorItem, hiddenField, threshold }) => {
        const values = {
          ...createValidValues(),
          monitorItem,
          [hiddenField]: undefined,
        };
        const parsed = createClusterDrsDialogSchema(intl).parse(values);

        expect(parsed).toEqual(values);
        expect(buildClusterDrsDialogThresholds(parsed)).toEqual([
          {
            operator: ">=",
            thresholdName: monitorItem,
            thresholdValue: threshold,
          },
        ]);
      },
    );

    it("keeps initialization defaults separate from cleared input", () => {
      const defaults = createClusterDrsDialogDefaultValues();
      const schema = createClusterDrsDialogSchema(intl);

      expect(defaults.cpuUsedPercentThreshold).toBe(60);
      expect(defaults.memoryUsedPercentThreshold).toBe(60);
      expect(schema.parse(defaults)).toEqual(defaults);
      expect(
        schema.safeParse({
          ...defaults,
          cpuUsedPercentThreshold: undefined,
        }).success,
      ).toBe(false);
    });

    it("validates CPU and memory thresholds in the 1-100 range", () => {
      const schema = createClusterDrsDialogSchema(intl);

      expect(
        schema.safeParse({
          ...createValidValues(),
          cpuUsedPercentThreshold: 1,
          memoryUsedPercentThreshold: 100,
        }).success,
      ).toBe(true);
      expect(
        schema.safeParse({
          ...createValidValues(),
          cpuUsedPercentThreshold: 0,
        }).success,
      ).toBe(false);
      expect(
        schema.safeParse({
          ...createValidValues(),
          memoryUsedPercentThreshold: 101,
        }).success,
      ).toBe(false);
    });

    it("validates threshold duration required and range rules", () => {
      const schema = createClusterDrsDialogSchema(intl);

      expect(
        schema.safeParse({
          ...createValidValues(),
          thresholdDuration: { number: "", unit: "minute" },
        }).success,
      ).toBe(false);
      expect(
        schema.safeParse({
          ...createValidValues(),
          thresholdDuration: { number: 7, unit: "hour" },
        }).success,
      ).toBe(false);
      expect(
        schema.safeParse({
          ...createValidValues(),
          thresholdDuration: { number: 6, unit: "hour" },
        }).success,
      ).toBe(true);
    });

    it("validates migrate concurrency required and 1-100 integer rules", () => {
      const schema = createClusterDrsDialogSchema(intl);

      expect(
        schema.safeParse({
          ...createValidValues(),
          drsMigrateVmConcurrent: "",
        }).success,
      ).toBe(false);
      expect(
        schema.safeParse({
          ...createValidValues(),
          drsMigrateVmConcurrent: 1.5,
        }).success,
      ).toBe(false);
      expect(
        schema.safeParse({
          ...createValidValues(),
          drsMigrateVmConcurrent: 101,
        }).success,
      ).toBe(false);
      expect(
        schema.safeParse({
          ...createValidValues(),
          drsMigrateVmConcurrent: 100,
        }).success,
      ).toBe(true);
    });

    it("validates scheduling interval from 5 minutes to 168 hours", () => {
      const schema = createClusterDrsDialogSchema(intl);

      expect(
        schema.safeParse({
          ...createValidValues(),
          drsSchedulingInterval: { number: 4, unit: "minute" },
        }).success,
      ).toBe(false);
      expect(
        schema.safeParse({
          ...createValidValues(),
          drsSchedulingInterval: { number: 5, unit: "minute" },
        }).success,
      ).toBe(true);
      expect(
        schema.safeParse({
          ...createValidValues(),
          drsSchedulingInterval: { number: 168, unit: "hour" },
        }).success,
      ).toBe(true);
      expect(
        schema.safeParse({
          ...createValidValues(),
          drsSchedulingInterval: { number: 169, unit: "hour" },
        }).success,
      ).toBe(false);
    });

    it("validates thresholds conditionally by monitor item and builds payload", () => {
      const schema = createClusterDrsDialogSchema(intl);
      const cpuOnlyValues = schema.parse({
        ...createValidValues(),
        monitorItem: cpuUsedPercentStr,
        memoryUsedPercentThreshold: "",
      });
      const memoryOnlyValues = schema.parse({
        ...createValidValues(),
        monitorItem: memoryUsedPercentStr,
        cpuUsedPercentThreshold: "",
      });

      expect(buildClusterDrsDialogThresholds(cpuOnlyValues)).toEqual([
        {
          operator: ">=",
          thresholdName: cpuUsedPercentStr,
          thresholdValue: "60",
        },
      ]);
      expect(buildClusterDrsDialogThresholds(memoryOnlyValues)).toEqual([
        {
          operator: ">=",
          thresholdName: memoryUsedPercentStr,
          thresholdValue: "70",
        },
      ]);
      expect(buildClusterDrsDialogResourceConfigList(cpuOnlyValues)).toEqual([
        {
          category: "drs",
          name: "drs.migrateVm.concurrent",
          value: "1",
        },
        {
          category: "drs",
          name: "drs.schedulingInterval",
          value: "300",
        },
      ]);
    });

    it("derives default values from existing DRS thresholds and resource config", () => {
      expect(
        createClusterDrsDialogDefaultValues({
          automationLevel: "Automatic",
          thresholdDuration: 3600,
          thresholds: [
            {
              thresholdName: cpuUsedPercentStr,
              thresholdValue: "75",
            },
            {
              thresholdName: memoryUsedPercentStr,
              thresholdValue: "80",
            },
          ],
          resourceConfigValue: {
            drsDrsMigrateVmConcurrent: "3",
            drsDrsSchedulingInterval: "7200",
          },
        }),
      ).toMatchObject({
        automationLevel: "Automatic",
        monitorItem: cpuAndMemoryUsedPercentStr,
        cpuUsedPercentThreshold: 75,
        memoryUsedPercentThreshold: 80,
        thresholdDuration: { number: 1, unit: "hour" },
        drsMigrateVmConcurrent: "3",
        drsSchedulingInterval: { number: 2, unit: "hour" },
      });
    });
  });
});
