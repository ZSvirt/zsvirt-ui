import type { IntlLike } from "@zstack/form";
import { z } from "zod";

const createIntegerUnitSchema = (
  intl: IntlLike,
  {
    min = 0,
    max = Infinity,
    ...message
  }: {
    id: string;
    defaultMessage: string;
    min?: number;
    max?: number;
  },
) =>
  z
    .object({
      number: z.union([z.string(), z.number()]).optional(),
      unit: z.string().optional(),
    })
    .superRefine((value, ctx) => {
      if (
        value.number === undefined ||
        value.number === null ||
        String(value.number).trim() === ""
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: intl.formatMessage({
            id: "globalConfig.edit.validator.cannot.be.empty",
            defaultMessage: "Specify a number.",
          }),
        });
        return;
      }

      const numberValue = Number(value.number);

      if (
        !Number.isInteger(numberValue) ||
        numberValue < min ||
        numberValue > max
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: intl.formatMessage(message),
        });
      }
    });

export const createModifyMigrationStrategySchema = (intl: IntlLike) =>
  z.object({
    hostBusinessNic: z.boolean(),
    hostStorageState: z.boolean(),
    hostBusinessNicHostStorageState: z.boolean(),
    hostSelfFencerInterval: createIntegerUnitSchema(intl, {
      id: "globalConfig.validate.zero.seconds",
      defaultMessage: "Enter an integer that is equal to or greater than 0.",
    }),
    hostSelfFencerMaxAttempts: createIntegerUnitSchema(intl, {
      id: "globalConfig.validate.setting.value.shall.not.be.less.than.zero.times",
      defaultMessage: "Enter an integer that is equal to or greater than 0.",
    }),
  });

export type ModifyMigrationStrategyFormValues = z.infer<
  ReturnType<typeof createModifyMigrationStrategySchema>
>;

const HA_ADVANCE_UNIT_FIELDS = {
  neverStopVmGcMaxRetryIntervalTime: {
    id: "globalConfig.validate.zero.seconds",
    defaultMessage: "输入内容应该为整数数字，设置数值不得小于0",
  },
  neverStopVmRetryDelay: {
    id: "globalConfig.validate.zero.seconds",
    defaultMessage: "输入内容应该为整数数字，设置数值不得小于0",
  },
  neverStopVmScanInterval: {
    id: "globalConfig.validate.one.seconds",
    defaultMessage: "输入内容应该为整数数字，设置数值不得小于1",
    min: 1,
  },
  hostSelfFencerStorageCheckerTimeout: {
    id: "globalConfig.validate.zero.seconds",
    defaultMessage: "输入内容应该为整数数字，设置数值不得小于0",
  },
  hostCheckInterval: {
    id: "globalConfig.validate.zero.seconds",
    defaultMessage: "输入内容应该为整数数字，设置数值不得小于0",
  },
  hostCheckMaxAttempts: {
    id: "globalConfig.validate.setting.value.shall.not.be.less.than.zero.times",
    defaultMessage: "输入内容应该为整数数字，设置数值不得小于0",
  },
  hostCheckSuccessInterval: {
    id: "globalConfig.validate.zero.seconds",
    defaultMessage: "输入内容应该为整数数字，设置数值不得小于0",
  },
  hostCheckSuccessRatio: {
    id: "setting.value.range.one.to.99",
    defaultMessage: "输入内容应该为整数数字，设置数值在[1, 99]之间",
    min: 1,
    max: 99,
  },
  hostCheckSuccessTimes: {
    id: "globalConfig.validate.setting.value.shall.not.be.less.than.zero.times",
    defaultMessage: "输入内容应该为整数数字，设置数值不得小于0",
  },
} as const;

const createHaAdvanceUnitFieldsSchema = (intl: IntlLike) =>
  Object.fromEntries(
    Object.entries(HA_ADVANCE_UNIT_FIELDS).map(([key, message]) => [
      key,
      createIntegerUnitSchema(intl, message),
    ]),
  ) as {
    [key in keyof typeof HA_ADVANCE_UNIT_FIELDS]: ReturnType<
      typeof createIntegerUnitSchema
    >;
  };

export const createModifyHaAdvanceSettingsSchema = (intl: IntlLike) =>
  z.object({
    notificationTimeliness: z.string().optional(),
    ...createHaAdvanceUnitFieldsSchema(intl),
  });

export type ModifyHaAdvanceSettingsFormValues = z.infer<
  ReturnType<typeof createModifyHaAdvanceSettingsSchema>
>;

export const createEnableHaStrategicSchema = (intl: IntlLike) =>
  z.object({
    hostStorageState: z.boolean(),
    hostBusinessNic: z.boolean(),
    hostBusinessNicHostStorageState: z.boolean(),
    hostSelfFencerInterval: createIntegerUnitSchema(intl, {
      id: "globalConfig.validate.zero.seconds",
      defaultMessage: "输入内容应该为整数数字，设置数值不得小于0",
    }),
    hostSelfFencerMaxAttempts: createIntegerUnitSchema(intl, {
      id: "globalConfig.validate.setting.value.shall.not.be.less.than.zero.times",
      defaultMessage: "输入内容应该为整数数字，设置数值不得小于0",
    }),
    vmHaLevel: z.boolean(),
    allowSiblingCrossClusters: z.boolean(),
    notificationTimeliness: z.string().optional(),
    ...createHaAdvanceUnitFieldsSchema(intl),
  });

export type EnableHaStrategicFormValues = z.infer<
  ReturnType<typeof createEnableHaStrategicSchema>
>;
