import {
  commonNameString,
  longDescriptionString,
  requiredString,
  type IntlLike,
  uniqueResourceName,
} from "@zstack/form";
import { ResourceQueryType } from "@zstack/zsphere-types";
import type {
  Cluster as ICluster,
  ClusterResourceConfig,
  Thresholds as IThresholds,
} from "@zstack/zsphere-types/graphql";
import { isOfferingSize, isUint, parseNumber } from "@zstack/zsphere-utils";
import { z } from "zod";

export const createClusterUpdateSchema = (intl: IntlLike) =>
  z.object({
    name: commonNameString(intl),
    description: longDescriptionString(intl),
  });

export type ClusterUpdateFormValues = z.infer<
  ReturnType<typeof createClusterUpdateSchema>
>;

export const cpuUsedPercentStr = "cpuUsedPercentThreshold";
export const memoryUsedPercentStr = "memoryUsedPercentThreshold";
export const cpuAndMemoryUsedPercentStr =
  "cpuUsedPercentThreshold,memoryUsedPercentThreshold";

export const clusterTimerMap = {
  second: 1,
  minute: 60,
  hour: 60 * 60,
} as const;

export type ClusterTimeUnit = keyof typeof clusterTimerMap;

export interface ClusterUnitValue {
  number?: string | number;
  unit?: string;
}

const unitValueSchema = z.object({
  number: z.union([z.string(), z.number()]).optional(),
  unit: z.string().optional(),
});

export const clusterTimeUnitOptions = (intl: IntlLike) => [
  {
    value: "second",
    displayName: intl.formatMessage({ id: "second", defaultMessage: "秒" }),
  },
  {
    value: "minute",
    displayName: intl.formatMessage({ id: "minute", defaultMessage: "分钟" }),
  },
  {
    value: "hour",
    displayName: intl.formatMessage({ id: "hours", defaultMessage: "小时" }),
  },
];

export const clusterMemoryUnitOptions = [
  { value: "K", displayName: "KB" },
  { value: "M", displayName: "MB" },
  { value: "G", displayName: "GB" },
];

export const getUnitNumber = (value?: ClusterUnitValue) => {
  if (!value || value.number === undefined || value.number === null) {
    return undefined;
  }

  const text = String(value.number).trim();
  if (!text) {
    return undefined;
  }

  const number = Number(text);
  return Number.isFinite(number) ? number : undefined;
};

export const unitValueToSeconds = (value?: ClusterUnitValue) => {
  const number = getUnitNumber(value);
  const unit = (value?.unit || "second") as ClusterTimeUnit;

  if (number === undefined) {
    return undefined;
  }

  return number * (clusterTimerMap[unit] ?? 1);
};

export const formatSecondsToClusterUnit = (
  seconds: string | number | undefined,
): ClusterUnitValue => {
  const value = Number(seconds);

  if (
    Number.isFinite(value) &&
    value >= clusterTimerMap.hour &&
    value < clusterTimerMap.hour * 169 &&
    value % clusterTimerMap.hour === 0
  ) {
    return { number: value / clusterTimerMap.hour, unit: "hour" };
  }

  if (
    Number.isFinite(value) &&
    value >= clusterTimerMap.minute &&
    value < clusterTimerMap.hour * 169 &&
    value % clusterTimerMap.minute === 0
  ) {
    return { number: value / clusterTimerMap.minute, unit: "minute" };
  }

  if (Number.isFinite(value) && value > 0) {
    return { number: value, unit: "second" };
  }

  return { number: 0, unit: "second" };
};

export const formatMemoryToClusterUnit = (
  value?: string | null,
): ClusterUnitValue => {
  const text = value ?? "0";
  const unit = clusterMemoryUnitOptions.find((item) =>
    text.includes(item.value),
  )?.value;

  return {
    number: Number(text.replace(unit ?? "G", "")) || 1,
    unit: unit ?? "G",
  };
};

export interface ClusterConfigSchemaOptions {
  originName?: string;
  requireZone?: boolean;
  requireDisplayNetworkCidr?: boolean;
  requireMigrateNetworkCidr?: boolean;
  validateNetwork?: boolean;
  validateOverProvision?: boolean;
  validateReservedMemory?: boolean;
}

const addIssue = (ctx: z.RefinementCtx, path: string, message: string) => {
  ctx.addIssue({
    code: "custom",
    path: [path],
    message,
  });
};

const isBlank = (value: unknown) => String(value ?? "").trim().length === 0;

const isIntegerNumber = (value: unknown) => /^-?\d+$/.test(String(value ?? ""));

const ipv4CidrReg =
  /^(([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])\.){3}([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])(\/([0-9]|[1-2][0-9]|3[0-2]))$/;

const validateCidrField = (
  intl: IntlLike,
  ctx: z.RefinementCtx,
  path: "displayNetworkCidr" | "migrateNetworkCidr",
  value: string,
  required?: boolean,
) => {
  if (isBlank(value)) {
    if (required) {
      addIssue(
        ctx,
        path,
        intl.formatMessage({
          id: "global.field.validator.input.required",
          defaultMessage: "输入内容不能为空",
        }),
      );
    }
    return;
  }

  if (!ipv4CidrReg.test(value)) {
    addIssue(
      ctx,
      path,
      intl.formatMessage({
        id: "cluster.field.cidr.validator.format",
        defaultMessage: "无效的CIDR",
      }),
    );
    return;
  }

  const [ip, netmask] = value.split("/");
  const ipArray = ip.split(".");
  const last = ipArray.pop();
  ipArray.push("0");

  if (last !== "0") {
    addIssue(
      ctx,
      path,
      intl.formatMessage(
        {
          id: "virtualization.cluster.network.setting.cidr.valid.message",
          defaultMessage:
            "格式不正确，{m}非标准 CIDR，可使用 {n}（即最后为 0 ）",
        },
        {
          m: value,
          n: [ipArray.join("."), netmask].join("/"),
        },
      ),
    );
  }
};

const validateOverProvision = (
  intl: IntlLike,
  ctx: z.RefinementCtx,
  path: "hostCpuOverProvisioningRatio" | "memoryOverProvisioning",
  value: string,
  reg: RegExp,
) => {
  if (isBlank(value)) {
    addIssue(
      ctx,
      path,
      intl.formatMessage({
        id: "global.field.validator.input.required",
        defaultMessage: "输入内容不能为空",
      }),
    );
    return;
  }

  if (!reg.test(value)) {
    addIssue(
      ctx,
      path,
      intl.formatMessage({
        id: "illegal.input",
        defaultMessage: "无效的输入值",
      }),
    );
  }
};

const validateDuration = (
  intl: IntlLike,
  ctx: z.RefinementCtx,
  path: "thresholdDuration",
  value: ClusterUnitValue,
) => {
  const number = getUnitNumber(value);
  const unit = (value.unit || "second") as ClusterTimeUnit;
  const hours =
    number === undefined ? undefined : (number * clusterTimerMap[unit]) / 3600;

  if (number === undefined) {
    addIssue(
      ctx,
      path,
      intl.formatMessage({
        id: "global.field.validator.input.required",
        defaultMessage: "输入内容不能为空",
      }),
    );
    return;
  }

  if (
    !Number.isInteger(number) ||
    number < 0 ||
    (hours ?? 0) > 6 ||
    (unit === "second" && number === 0)
  ) {
    addIssue(
      ctx,
      path,
      intl.formatMessage({
        id: "drs.field.thresholdDuration.validator.range",
        defaultMessage: "输入的内容应该为整数数字，可输入时间区间为0秒-6小时",
      }),
    );
  }
};

const validateSchedulingInterval = (
  intl: IntlLike,
  ctx: z.RefinementCtx,
  path: "drsSchedulingInterval",
  value: ClusterUnitValue,
) => {
  const number = getUnitNumber(value);
  const unit = (value.unit || "minute") as ClusterTimeUnit;
  const minutes =
    number === undefined ? undefined : (number * clusterTimerMap[unit]) / 60;

  if (number === undefined) {
    addIssue(
      ctx,
      path,
      intl.formatMessage({
        id: "global.field.validator.input.required",
        defaultMessage: "输入内容不能为空",
      }),
    );
    return;
  }

  if (
    !Number.isInteger(number) ||
    number < 0 ||
    (minutes ?? 0) < 5 ||
    (minutes ?? 0) > 168 * 60
  ) {
    addIssue(
      ctx,
      path,
      intl.formatMessage({
        id: "drs.field.validator.integer.range",
        defaultMessage:
          "输入的内容应该为整数数字，设置数值应在5分钟到168小时之间",
      }),
    );
  }
};

const validateReservedMemory = (
  intl: IntlLike,
  ctx: z.RefinementCtx,
  values: {
    kvmReservedMemory?: ClusterUnitValue;
    premiumClusterHugepageEnable?: boolean;
  },
) => {
  const { kvmReservedMemory, premiumClusterHugepageEnable } = values;
  const number = getUnitNumber(kvmReservedMemory);
  const unit = kvmReservedMemory?.unit || "G";

  if (number === undefined) {
    if (!isBlank(kvmReservedMemory?.number)) {
      addIssue(
        ctx,
        "kvmReservedMemory",
        intl.formatMessage({
          id: "virtualization.memory.card.field.memory.validator.valueRange",
          defaultMessage: "无效的容量",
        }),
      );
    }
    return;
  }

  if (
    premiumClusterHugepageEnable &&
    parseNumber(number, unit) < parseNumber(4, "G")
  ) {
    addIssue(
      ctx,
      "kvmReservedMemory",
      intl.formatMessage({
        id: "virtualization.cluster.field.reservedMemory.validator.enableHugepage.text",
        defaultMessage: "已开启集群大页，主机需至少预留 4GB 内存",
      }),
    );
    return;
  }

  const size = Number(parseNumber(number, unit));
  if (Number(size) === 0 || size < 0) {
    addIssue(
      ctx,
      "kvmReservedMemory",
      intl.formatMessage({
        id: "reserved.capacity.validate.range",
        defaultMessage: "输入内容应该为整数数字，设置数值在[1KB, 1TB]之间",
      }),
    );
    return;
  }

  if (!isUint(number) || !isOfferingSize(`${number}${unit}`)) {
    addIssue(
      ctx,
      "kvmReservedMemory",
      intl.formatMessage({
        id: "virtualization.memory.card.field.memory.validator.valueRange",
        defaultMessage: "无效的容量",
      }),
    );
  }
};

export const createClusterConfigSchema = (
  intl: IntlLike,
  options: ClusterConfigSchemaOptions = {},
) =>
  z
    .object({
      name: commonNameString(intl).and(
        uniqueResourceName(
          intl,
          ResourceQueryType.Cluster,
          options.originName,
          intl.formatMessage({
            id: "cluster.field.name.validator.duplicate",
            defaultMessage: "已存在相同名称的集群",
          }),
          true,
        ),
      ),
      description: longDescriptionString(intl).optional(),
      zoneUuid: z.string(),
      architecture: z.string(),
      enabledStatus: z.boolean(),
      automationLevel: z.string(),
      monitorItem: z.string(),
      cpuUsedPercentThreshold: z.union([z.number(), z.string()]).optional(),
      memoryUsedPercentThreshold: z.union([z.number(), z.string()]).optional(),
      thresholdDuration: unitValueSchema,
      drsMigrateVmConcurrent: z.union([z.number(), z.string()]),
      drsSchedulingInterval: unitValueSchema,
      displayNetworkCidr: z.string(),
      migrateNetworkCidr: z.string(),
      hostCpuOverProvisioningRatio: z.string(),
      memoryOverProvisioning: z.string(),
      checkCpuModel: z.boolean(),
      kvmIgnoreMsrs: z.boolean(),
      premiumClusterEnableZeroCopy: z.boolean(),
      premiumClusterHugepageEnable: z.boolean(),
      kvmVmCpuHypervisorFeature: z.boolean(),
      kvmReservedMemory: unitValueSchema,
      haVmHaLevel: z.boolean(),
      vmVmHaAcrossClusters: z.boolean(),
      cpuMode: z.string(),
      vmEmulateHyperV: z.boolean(),
      vmVideoType: z.string(),
      kvmAutoSetVmNicMultiqueue: z.boolean(),
    })
    .superRefine((values, ctx) => {
      if (options.requireZone && isBlank(values.zoneUuid)) {
        addIssue(
          ctx,
          "zoneUuid",
          intl.formatMessage({
            id: "global.field.validator.select.required",
            defaultMessage: "选择不能为空",
          }),
        );
      }

      if (options.validateNetwork !== false) {
        validateCidrField(
          intl,
          ctx,
          "displayNetworkCidr",
          values.displayNetworkCidr,
          options.requireDisplayNetworkCidr,
        );
        validateCidrField(
          intl,
          ctx,
          "migrateNetworkCidr",
          values.migrateNetworkCidr,
          options.requireMigrateNetworkCidr,
        );
      }

      if (options.validateOverProvision !== false) {
        validateOverProvision(
          intl,
          ctx,
          "hostCpuOverProvisioningRatio",
          values.hostCpuOverProvisioningRatio,
          /^([1-9]\d{0,2}|1000)$/,
        );
        validateOverProvision(
          intl,
          ctx,
          "memoryOverProvisioning",
          values.memoryOverProvisioning,
          /^([1-9]\d{0,2}|[1-9]\d{0,2}(\.\d{1,2}?)|1000|1000.0|1000.00)$/,
        );
      }

      if (values.enabledStatus) {
        const monitorItem = values.monitorItem;
        const rangeMessage = intl.formatMessage(
          {
            id: "global.field.validator.numberRange",
            defaultMessage: "输入内容需在{min}~{max}范围内",
          },
          { min: 1, max: 100 },
        );

        if (monitorItem !== memoryUsedPercentStr) {
          const value = Number(values.cpuUsedPercentThreshold);
          if (
            isBlank(values.cpuUsedPercentThreshold) ||
            !Number.isFinite(value) ||
            value < 1 ||
            value > 100
          ) {
            addIssue(ctx, "cpuUsedPercentThreshold", rangeMessage);
          }
        }

        if (monitorItem !== cpuUsedPercentStr) {
          const value = Number(values.memoryUsedPercentThreshold);
          if (
            isBlank(values.memoryUsedPercentThreshold) ||
            !Number.isFinite(value) ||
            value < 1 ||
            value > 100
          ) {
            addIssue(ctx, "memoryUsedPercentThreshold", rangeMessage);
          }
        }

        validateDuration(
          intl,
          ctx,
          "thresholdDuration",
          values.thresholdDuration,
        );

        if (
          isBlank(values.drsMigrateVmConcurrent) ||
          !isIntegerNumber(values.drsMigrateVmConcurrent) ||
          Number(values.drsMigrateVmConcurrent) < 1 ||
          Number(values.drsMigrateVmConcurrent) > 100
        ) {
          addIssue(
            ctx,
            "drsMigrateVmConcurrent",
            isBlank(values.drsMigrateVmConcurrent)
              ? intl.formatMessage({
                  id: "global.field.validator.input.required",
                  defaultMessage: "输入内容不能为空",
                })
              : intl.formatMessage({
                  id: "drs.field.validator.integer.positive",
                  defaultMessage: "输入内容应该为1-100之间的整数",
                }),
          );
        }

        validateSchedulingInterval(
          intl,
          ctx,
          "drsSchedulingInterval",
          values.drsSchedulingInterval,
        );
      }

      if (options.validateReservedMemory !== false) {
        validateReservedMemory(intl, ctx, values);
      }
    });

export type ClusterConfigFormValues = z.infer<
  ReturnType<typeof createClusterConfigSchema>
>;

export const createClusterDrsDialogSchema = (intl: IntlLike) =>
  z
    .object({
      automationLevel: z.string().default("Manual"),
      monitorItem: z.string().default(cpuUsedPercentStr),
      cpuUsedPercentThreshold: z.union([z.number(), z.string()]).optional(),
      memoryUsedPercentThreshold: z.union([z.number(), z.string()]).optional(),
      thresholdDuration: unitValueSchema.default({
        number: 1,
        unit: "second",
      }),
      drsMigrateVmConcurrent: z.union([z.number(), z.string()]).default(1),
      drsSchedulingInterval: unitValueSchema.default({
        number: 5,
        unit: "minute",
      }),
    })
    .superRefine((values, ctx) => {
      const thresholdRangeMessage = intl.formatMessage(
        {
          id: "global.field.validator.numberRange",
          defaultMessage: "输入内容需在{min}~{max}范围内",
        },
        { min: 1, max: 100 },
      );

      if (values.monitorItem !== memoryUsedPercentStr) {
        const value = Number(values.cpuUsedPercentThreshold);

        if (
          isBlank(values.cpuUsedPercentThreshold) ||
          !Number.isFinite(value) ||
          value < 1 ||
          value > 100
        ) {
          addIssue(ctx, "cpuUsedPercentThreshold", thresholdRangeMessage);
        }
      }

      if (values.monitorItem !== cpuUsedPercentStr) {
        const value = Number(values.memoryUsedPercentThreshold);

        if (
          isBlank(values.memoryUsedPercentThreshold) ||
          !Number.isFinite(value) ||
          value < 1 ||
          value > 100
        ) {
          addIssue(ctx, "memoryUsedPercentThreshold", thresholdRangeMessage);
        }
      }

      validateDuration(
        intl,
        ctx,
        "thresholdDuration",
        values.thresholdDuration,
      );

      if (
        isBlank(values.drsMigrateVmConcurrent) ||
        !isIntegerNumber(values.drsMigrateVmConcurrent) ||
        Number(values.drsMigrateVmConcurrent) < 1 ||
        Number(values.drsMigrateVmConcurrent) > 100
      ) {
        addIssue(
          ctx,
          "drsMigrateVmConcurrent",
          isBlank(values.drsMigrateVmConcurrent)
            ? intl.formatMessage({
                id: "global.field.validator.input.required",
                defaultMessage: "输入内容不能为空",
              })
            : intl.formatMessage({
                id: "drs.field.validator.integer.positive",
                defaultMessage: "输入内容应该为1-100之间的整数",
              }),
        );
      }

      validateSchedulingInterval(
        intl,
        ctx,
        "drsSchedulingInterval",
        values.drsSchedulingInterval,
      );
    });

export type ClusterDrsDialogFormValues = z.infer<
  ReturnType<typeof createClusterDrsDialogSchema>
>;

type ClusterDrsThreshold = Pick<
  IThresholds,
  "thresholdName" | "thresholdValue"
>;

interface ClusterDrsDialogSource {
  automationLevel?: string | null;
  thresholds?: ClusterDrsThreshold[] | null;
  thresholdDuration?: string | number | null;
  resourceConfigValue?: {
    drsDrsMigrateVmConcurrent?: string | number | null;
    drsDrsSchedulingInterval?: string | number | null;
  } | null;
}

export const getClusterDrsMonitorItem = (
  thresholds?: ClusterDrsThreshold[] | null,
) => {
  const thresholdNames = thresholds?.map((item) => item.thresholdName) ?? [];

  if (thresholdNames.length === 1) {
    return thresholdNames[0];
  }

  if (thresholdNames.length === 2) {
    return cpuAndMemoryUsedPercentStr;
  }

  return cpuUsedPercentStr;
};

const getClusterDrsThresholdValue = (
  thresholds: ClusterDrsThreshold[] | null | undefined,
  thresholdName: string,
) => {
  const value = thresholds?.find(
    (item) => item.thresholdName === thresholdName,
  )?.thresholdValue;

  return value ? Number(value) : 60;
};

export const createClusterDrsDialogDefaultValues = (
  current?: ClusterDrsDialogSource,
): ClusterDrsDialogFormValues => ({
  automationLevel: current?.automationLevel ?? "Manual",
  monitorItem: getClusterDrsMonitorItem(current?.thresholds),
  cpuUsedPercentThreshold: getClusterDrsThresholdValue(
    current?.thresholds,
    cpuUsedPercentStr,
  ),
  memoryUsedPercentThreshold: getClusterDrsThresholdValue(
    current?.thresholds,
    memoryUsedPercentStr,
  ),
  thresholdDuration: formatSecondsToClusterUnit(
    current?.thresholdDuration ?? 1,
  ),
  drsMigrateVmConcurrent:
    current?.resourceConfigValue?.drsDrsMigrateVmConcurrent ?? 1,
  drsSchedulingInterval: formatSecondsToClusterUnit(
    current?.resourceConfigValue?.drsDrsSchedulingInterval ?? 300,
  ),
});

export const buildClusterDrsDialogThresholds = (
  values: ClusterDrsDialogFormValues,
) => {
  const thresholds = [];

  if (values.monitorItem !== memoryUsedPercentStr) {
    thresholds.push({
      operator: ">=",
      thresholdName: cpuUsedPercentStr,
      thresholdValue: String(values.cpuUsedPercentThreshold),
    });
  }

  if (values.monitorItem !== cpuUsedPercentStr) {
    thresholds.push({
      operator: ">=",
      thresholdName: memoryUsedPercentStr,
      thresholdValue: String(values.memoryUsedPercentThreshold),
    });
  }

  return thresholds;
};

export const buildClusterDrsDialogResourceConfigList = (
  values: ClusterDrsDialogFormValues,
): ClusterResourceConfig[] => [
  {
    category: "drs",
    name: "drs.migrateVm.concurrent",
    value: String(values.drsMigrateVmConcurrent),
  },
  {
    category: "drs",
    name: "drs.schedulingInterval",
    value: String(unitValueToSeconds(values.drsSchedulingInterval)),
  },
];

export const requiredClusterString = (intl: IntlLike) => requiredString(intl);

export const createClusterConfigDefaultValues =
  (): ClusterConfigFormValues => ({
    name: "",
    description: "",
    zoneUuid: "",
    architecture: "x86_64",
    enabledStatus: false,
    automationLevel: "closed",
    monitorItem: cpuUsedPercentStr,
    cpuUsedPercentThreshold: 60,
    memoryUsedPercentThreshold: 60,
    thresholdDuration: {
      number: 1,
      unit: "second",
    },
    drsMigrateVmConcurrent: 1,
    drsSchedulingInterval: {
      number: 10,
      unit: "minute",
    },
    displayNetworkCidr: "",
    migrateNetworkCidr: "",
    hostCpuOverProvisioningRatio: "4",
    memoryOverProvisioning: "1",
    checkCpuModel: false,
    kvmIgnoreMsrs: false,
    premiumClusterEnableZeroCopy: false,
    premiumClusterHugepageEnable: false,
    kvmVmCpuHypervisorFeature: true,
    kvmReservedMemory: {
      number: 1,
      unit: "G",
    },
    haVmHaLevel: true,
    vmVmHaAcrossClusters: true,
    cpuMode: "none",
    vmEmulateHyperV: false,
    vmVideoType: "vga",
    kvmAutoSetVmNicMultiqueue: true,
  });

const toBoolean = (value: unknown) => value === true || value === "true";

const clusterResourceFieldMap = {
  drsMigrateVmConcurrent: {
    category: "drs",
    name: "drs.migrateVm.concurrent",
  },
  drsSchedulingInterval: {
    category: "drs",
    name: "drs.schedulingInterval",
  },
  hostCpuOverProvisioningRatio: {
    category: "host",
    name: "cpu.overProvisioning.ratio",
  },
  memoryOverProvisioning: {
    category: "mevoco",
    name: "overProvisioning.memory",
  },
  kvmIgnoreMsrs: {
    category: "kvm",
    name: "ignoreMsrs",
  },
  premiumClusterEnableZeroCopy: {
    category: "premiumCluster",
    name: "enable.zeroCopy",
  },
  premiumClusterHugepageEnable: {
    category: "premiumCluster",
    name: "hugepage.enable",
  },
  kvmVmCpuHypervisorFeature: {
    category: "kvm",
    name: "vm.cpu.hypervisor.feature",
  },
  kvmReservedMemory: {
    category: "kvm",
    name: "reservedMemory",
  },
  haVmHaLevel: {
    category: "ha",
    name: "vm.ha.level",
  },
  vmVmHaAcrossClusters: {
    category: "vm",
    name: "vm.ha.across.clusters",
  },
  vmEmulateHyperV: {
    category: "vm",
    name: "emulateHyperV",
  },
  vmVideoType: {
    category: "vm",
    name: "videoType",
  },
  kvmAutoSetVmNicMultiqueue: {
    category: "kvm",
    name: "auto.set.vm.nic.multiqueue",
  },
} as const;

export type ClusterResourceField = keyof typeof clusterResourceFieldMap;

const toResourceConfigValue = (
  field: ClusterResourceField,
  value: ClusterConfigFormValues[ClusterResourceField],
) => {
  if (field === "drsSchedulingInterval") {
    return unitValueToSeconds(value as ClusterUnitValue);
  }

  if (field === "kvmReservedMemory") {
    const unitValue = value as ClusterUnitValue;
    return `${unitValue?.number ?? ""}${unitValue?.unit ?? "G"}`;
  }

  if (field === "haVmHaLevel") {
    return value ? "NeverStop" : "None";
  }

  return value;
};

const normalizeForCompare = (value: unknown) => JSON.stringify(value ?? null);

export const buildClusterResourceConfigList = (
  values: ClusterConfigFormValues,
  fields?: ClusterResourceField[],
): ClusterResourceConfig[] =>
  (fields ?? (Object.keys(clusterResourceFieldMap) as ClusterResourceField[]))
    .map((field) => {
      const fieldConfig = clusterResourceFieldMap[field];
      const value = toResourceConfigValue(field, values[field]);

      if (value === undefined || value === null || value === "") {
        return undefined;
      }

      return {
        ...fieldConfig,
        value: String(value),
      };
    })
    .filter(Boolean) as ClusterResourceConfig[];

export const getChangedClusterResourceFields = (
  values: ClusterConfigFormValues,
  defaultValues: ClusterConfigFormValues,
): ClusterResourceField[] =>
  (Object.keys(clusterResourceFieldMap) as ClusterResourceField[]).filter(
    (field) =>
      normalizeForCompare(values[field]) !==
      normalizeForCompare(defaultValues[field]),
  );

export const createClusterConfigValuesFromResource = (
  current?: Partial<ICluster>,
): ClusterConfigFormValues => {
  const values = createClusterConfigDefaultValues();
  const resourceConfigValue = current?.resourceConfigValue ?? {};

  return {
    ...values,
    name: current?.name ?? "",
    description: current?.description ?? "",
    zoneUuid: current?.zoneUuid ?? "",
    architecture: current?.architecture ?? values.architecture,
    displayNetworkCidr: current?.displayNetworkCidr ?? "",
    migrateNetworkCidr: current?.migrateNetworkCidr ?? "",
    checkCpuModel: toBoolean(current?.checkCpuModel),
    hostCpuOverProvisioningRatio:
      resourceConfigValue.hostCpuOverProvisioningRatio ??
      values.hostCpuOverProvisioningRatio,
    memoryOverProvisioning:
      resourceConfigValue.mevocoOverProvisioningMemory ??
      values.memoryOverProvisioning,
    kvmIgnoreMsrs: toBoolean(resourceConfigValue.kvmIgnoreMsrs),
    premiumClusterEnableZeroCopy: toBoolean(
      resourceConfigValue.premiumClusterEnableZeroCopy,
    ),
    kvmReservedMemory: formatMemoryToClusterUnit(
      resourceConfigValue.kvmReservedMemory,
    ),
    premiumClusterHugepageEnable: toBoolean(
      resourceConfigValue.premiumClusterHugepageEnable,
    ),
    kvmVmCpuHypervisorFeature: toBoolean(
      resourceConfigValue.kvmVmCpuHypervisorFeature ??
        values.kvmVmCpuHypervisorFeature,
    ),
    haVmHaLevel: resourceConfigValue.haVmHaLevel === "NeverStop",
    vmVmHaAcrossClusters: toBoolean(resourceConfigValue.vmVmHaAcrossClusters),
    cpuMode: current?.clusterKVMCpuModel ?? values.cpuMode,
    vmEmulateHyperV: toBoolean(resourceConfigValue.vmEmulateHyperV),
    vmVideoType: resourceConfigValue.vmVideoType ?? values.vmVideoType,
    kvmAutoSetVmNicMultiqueue: toBoolean(
      resourceConfigValue.kvmAutoSetVmNicMultiqueue,
    ),
    drsMigrateVmConcurrent:
      resourceConfigValue.drsDrsMigrateVmConcurrent ??
      values.drsMigrateVmConcurrent,
    drsSchedulingInterval: formatSecondsToClusterUnit(
      resourceConfigValue.drsDrsSchedulingInterval,
    ),
  };
};
