import { describe, expect, it } from "vitest";

import {
  createEnableHaStrategicSchema,
  createModifyHaAdvanceSettingsSchema,
  createModifyMigrationStrategySchema,
} from "../schema";

const intl = {
  formatMessage: ({ id }: { id: string }) => id,
};

const validUnitValue = { number: "1", unit: "" };

const validAdvanceValues = {
  notificationTimeliness: "1",
  neverStopVmGcMaxRetryIntervalTime: validUnitValue,
  neverStopVmRetryDelay: validUnitValue,
  neverStopVmScanInterval: validUnitValue,
  hostSelfFencerStorageCheckerTimeout: validUnitValue,
  hostCheckInterval: validUnitValue,
  hostCheckMaxAttempts: validUnitValue,
  hostCheckSuccessInterval: validUnitValue,
  hostCheckSuccessRatio: validUnitValue,
  hostCheckSuccessTimes: validUnitValue,
};

const validMigrationStrategyValues = {
  hostStorageState: true,
  hostBusinessNic: false,
  hostBusinessNicHostStorageState: true,
  hostSelfFencerInterval: validUnitValue,
  hostSelfFencerMaxAttempts: validUnitValue,
};

describe("ha strategic schema", () => {
  it("keeps advanced settings unit fields required", () => {
    const schema = createModifyHaAdvanceSettingsSchema(intl);

    expect(
      schema.safeParse({
        ...validAdvanceValues,
        hostCheckInterval: { number: "", unit: "" },
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "globalConfig.edit.validator.cannot.be.empty",
          }),
        ]),
      },
    });
  });

  it("keeps advanced settings integer and lower-bound rules", () => {
    const schema = createModifyHaAdvanceSettingsSchema(intl);

    expect(
      schema.safeParse({
        ...validAdvanceValues,
        hostCheckMaxAttempts: { number: "-1", unit: "" },
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message:
              "globalConfig.validate.setting.value.shall.not.be.less.than.zero.times",
          }),
        ]),
      },
    });
    expect(
      schema.safeParse({
        ...validAdvanceValues,
        neverStopVmScanInterval: { number: "-1", unit: "" },
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "globalConfig.validate.one.seconds",
          }),
        ]),
      },
    });
    expect(
      schema.safeParse({
        ...validAdvanceValues,
        hostCheckSuccessRatio: { number: "1.5", unit: "" },
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({ message: "setting.value.range.one.to.99" }),
        ]),
      },
    });
  });

  it("keeps migration strategy unit field errors on the parent field", () => {
    const schema = createModifyMigrationStrategySchema(intl);
    const result = schema.safeParse({
      ...validMigrationStrategyValues,
      hostSelfFencerMaxAttempts: { number: "-1", unit: "" },
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual([
        "hostSelfFencerMaxAttempts",
      ]);
      expect(result.error.issues[0]?.message).toBe(
        "globalConfig.validate.setting.value.shall.not.be.less.than.zero.times",
      );
    }

    expect(
      schema.safeParse({
        ...validMigrationStrategyValues,
        hostSelfFencerInterval: { number: "-1", unit: "" },
      }),
    ).toMatchObject({
      success: false,
      error: {
        issues: expect.arrayContaining([
          expect.objectContaining({
            message: "globalConfig.validate.zero.seconds",
          }),
        ]),
      },
    });
  });

  it("keeps enable ha strategic switch and advanced fields valid", () => {
    const schema = createEnableHaStrategicSchema(intl);

    expect(
      schema.parse({
        hostStorageState: true,
        hostBusinessNic: false,
        hostBusinessNicHostStorageState: true,
        hostSelfFencerInterval: validUnitValue,
        hostSelfFencerMaxAttempts: validUnitValue,
        vmHaLevel: true,
        allowSiblingCrossClusters: false,
        ...validAdvanceValues,
      }),
    ).toMatchObject({
      hostStorageState: true,
      hostBusinessNic: false,
      hostBusinessNicHostStorageState: true,
      vmHaLevel: true,
      allowSiblingCrossClusters: false,
    });
  });
});

const zeroSecondsMessage = "globalConfig.validate.zero.seconds";
const zeroTimesMessage =
  "globalConfig.validate.setting.value.shall.not.be.less.than.zero.times";

const advanceFieldRules = [
  {
    field: "neverStopVmGcMaxRetryIntervalTime",
    min: 0,
    max: Infinity,
    message: zeroSecondsMessage,
  },
  {
    field: "neverStopVmRetryDelay",
    min: 0,
    max: Infinity,
    message: zeroSecondsMessage,
  },
  {
    field: "neverStopVmScanInterval",
    min: 1,
    max: Infinity,
    message: "globalConfig.validate.one.seconds",
  },
  {
    field: "hostSelfFencerStorageCheckerTimeout",
    min: 0,
    max: Infinity,
    message: zeroSecondsMessage,
  },
  {
    field: "hostCheckInterval",
    min: 0,
    max: Infinity,
    message: zeroSecondsMessage,
  },
  {
    field: "hostCheckMaxAttempts",
    min: 0,
    max: Infinity,
    message: zeroTimesMessage,
  },
  {
    field: "hostCheckSuccessInterval",
    min: 0,
    max: Infinity,
    message: zeroSecondsMessage,
  },
  {
    field: "hostCheckSuccessRatio",
    min: 1,
    max: 99,
    message: "setting.value.range.one.to.99",
  },
  {
    field: "hostCheckSuccessTimes",
    min: 0,
    max: Infinity,
    message: zeroTimesMessage,
  },
] as const;

describe.each([
  {
    name: "modify advanced settings",
    createSchema: createModifyHaAdvanceSettingsSchema,
  },
  { name: "enable HA", createSchema: createEnableHaStrategicSchema },
])("$name original advanced field rules", ({ createSchema }) => {
  const schema = createSchema({
    formatMessage: ({ id }: { id: string; defaultMessage: string }) => id,
  });
  const values = {
    ...validMigrationStrategyValues,
    ...validAdvanceValues,
    vmHaLevel: true,
    allowSiblingCrossClusters: false,
  };

  it.each(advanceFieldRules)(
    "$field keeps required and integer message keys on the field",
    ({ field, message }) => {
      for (const number of ["", undefined, "-1", "1.5"]) {
        const result = schema.safeParse({
          ...values,
          [field]: { number, unit: "" },
        });

        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.issues).toEqual([
            expect.objectContaining({
              path: [field],
              message:
                number === "" || number === undefined
                  ? "globalConfig.edit.validator.cannot.be.empty"
                  : message,
            }),
          ]);
        }
      }
    },
  );

  it.each(advanceFieldRules)(
    "$field preserves numeric boundaries without transforming values",
    ({ field, min, max }) => {
      for (const numericValue of [0, 1, 99, 100]) {
        for (const number of [numericValue, String(numericValue)]) {
          const value = { number, unit: "" };
          const result = schema.safeParse({ ...values, [field]: value });

          expect(result.success, `${field}=${number}`).toBe(
            numericValue >= min && numericValue <= max,
          );
          if (result.success) {
            expect(result.data[field]).toEqual(value);
          }
        }
      }
    },
  );
});
