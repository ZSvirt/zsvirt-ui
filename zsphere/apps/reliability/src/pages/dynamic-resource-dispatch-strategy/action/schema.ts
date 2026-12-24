import type { IntlLike } from "@zstack/form";
import type {
  ClusterResourceConfig,
  Thresholds as IThresholds,
} from "@zstack/zsphere-types/graphql";
import { z } from "zod";

import {
  cpuAndMemoryUsedPercentStr,
  cpuUsedPercentStr,
  memoryUsedPercentStr,
} from "../constant";

export const drsTimerMap = {
  second: 1,
  minute: 60,
  hour: 60 * 60,
} as const;

export type DrsTimeUnit = keyof typeof drsTimerMap;

export interface DrsUnitValue {
  number?: string | number;
  unit?: string;
}

const unitValueSchema = z.object({
  number: z.union([z.string(), z.number()]).optional(),
  unit: z.string().optional(),
});

const addIssue = (ctx: z.RefinementCtx, path: string, message: string) => {
  ctx.addIssue({
    code: "custom",
    path: [path],
    message,
  });
};

const isBlank = (value: unknown) => String(value ?? "").trim().length === 0;

const isIntegerNumber = (value: unknown) => /^-?\d+$/.test(String(value ?? ""));

export const getDrsUnitNumber = (value?: DrsUnitValue) => {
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

export const drsUnitValueToSeconds = (value?: DrsUnitValue) => {
  const number = getDrsUnitNumber(value);
  const unit = (value?.unit || "second") as DrsTimeUnit;

  if (number === undefined) {
    return undefined;
  }

  return number * (drsTimerMap[unit] ?? 1);
};

export const formatSecondsToDrsUnit = (
  seconds: string | number | undefined,
): DrsUnitValue => {
  const value = Number(seconds);

  if (
    Number.isFinite(value) &&
    value >= drsTimerMap.hour &&
    value < drsTimerMap.hour * 169 &&
    value % drsTimerMap.hour === 0
  ) {
    return { number: value / drsTimerMap.hour, unit: "hour" };
  }

  if (
    Number.isFinite(value) &&
    value >= drsTimerMap.minute &&
    value < drsTimerMap.hour * 169 &&
    value % drsTimerMap.minute === 0
  ) {
    return { number: value / drsTimerMap.minute, unit: "minute" };
  }

  if (Number.isFinite(value) && value > 0) {
    return { number: value, unit: "second" };
  }

  return { number: 0, unit: "second" };
};

export const drsTimeUnitOptions = (intl: IntlLike) => [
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

const validateDuration = (
  intl: IntlLike,
  ctx: z.RefinementCtx,
  path: "thresholdDuration",
  value: DrsUnitValue,
) => {
  const number = getDrsUnitNumber(value);
  const seconds = drsUnitValueToSeconds(value);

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
    (seconds ?? 0) > 6 * 60 * 60 ||
    seconds === 0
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
  value: DrsUnitValue,
) => {
  const number = getDrsUnitNumber(value);
  const seconds = drsUnitValueToSeconds(value);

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
    (seconds ?? 0) < 5 * 60 ||
    (seconds ?? 0) > 168 * 60 * 60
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

export const createDynamicResourceDispatchStrategyDrsSchema = (
  intl: IntlLike,
) =>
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

export type DynamicResourceDispatchStrategyDrsFormValues = z.infer<
  ReturnType<typeof createDynamicResourceDispatchStrategyDrsSchema>
>;

type DrsThreshold = Pick<IThresholds, "thresholdName" | "thresholdValue">;

interface DrsSource {
  automationLevel?: string | null;
  thresholds?: DrsThreshold[] | null;
  thresholdDuration?: string | number | null;
  resourceConfigValue?: {
    drsDrsMigrateVmConcurrent?: string | number | null;
    drsDrsSchedulingInterval?: string | number | null;
  } | null;
}

export const getDrsMonitorItem = (thresholds?: DrsThreshold[] | null) => {
  const thresholdNames = thresholds?.map((item) => item.thresholdName) ?? [];

  if (thresholdNames.length === 1) {
    return thresholdNames[0];
  }

  if (thresholdNames.length === 2) {
    return cpuAndMemoryUsedPercentStr;
  }

  return cpuUsedPercentStr;
};

const getDrsThresholdValue = (
  thresholds: DrsThreshold[] | null | undefined,
  thresholdName: string,
) => {
  const value = thresholds?.find(
    (item) => item.thresholdName === thresholdName,
  )?.thresholdValue;

  return value ? Number(value) : 60;
};

export const createDynamicResourceDispatchStrategyDrsDefaultValues = (
  current?: DrsSource,
): DynamicResourceDispatchStrategyDrsFormValues => ({
  automationLevel: current?.automationLevel ?? "Manual",
  monitorItem: getDrsMonitorItem(current?.thresholds),
  cpuUsedPercentThreshold: getDrsThresholdValue(
    current?.thresholds,
    cpuUsedPercentStr,
  ),
  memoryUsedPercentThreshold: getDrsThresholdValue(
    current?.thresholds,
    memoryUsedPercentStr,
  ),
  thresholdDuration: formatSecondsToDrsUnit(current?.thresholdDuration ?? 1),
  drsMigrateVmConcurrent:
    current?.resourceConfigValue?.drsDrsMigrateVmConcurrent ?? 1,
  drsSchedulingInterval: formatSecondsToDrsUnit(
    current?.resourceConfigValue?.drsDrsSchedulingInterval ?? 300,
  ),
});

export const buildDrsThresholds = (
  values: DynamicResourceDispatchStrategyDrsFormValues,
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

export const buildDrsResourceConfigList = (
  values: DynamicResourceDispatchStrategyDrsFormValues,
): ClusterResourceConfig[] => [
  {
    category: "drs",
    name: "drs.migrateVm.concurrent",
    value: String(values.drsMigrateVmConcurrent),
  },
  {
    category: "drs",
    name: "drs.schedulingInterval",
    value: String(drsUnitValueToSeconds(values.drsSchedulingInterval)),
  },
];
