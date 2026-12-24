import { createMockIntl } from "@zstack/form/testing";
import { describe, expect, it } from "vitest";

import {
  cpuAndMemoryUsedPercentStr,
  cpuUsedPercentStr,
  memoryUsedPercentStr,
} from "../../constant";
import {
  buildDrsResourceConfigList,
  buildDrsThresholds,
  createDynamicResourceDispatchStrategyDrsDefaultValues,
  createDynamicResourceDispatchStrategyDrsSchema,
} from "../schema";

const intl = createMockIntl();

describe("dynamic resource dispatch strategy DRS schema", () => {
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
    { monitorItem: memoryUsedPercentStr, field: "memoryUsedPercentThreshold" },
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
      const schema = createDynamicResourceDispatchStrategyDrsSchema(intl);

      for (const empty of [undefined, "", " "]) {
        const values = { ...createValidValues(), monitorItem, [field]: empty };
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
      const parsed =
        createDynamicResourceDispatchStrategyDrsSchema(intl).parse(values);

      expect(parsed).toEqual(values);
      expect(buildDrsThresholds(parsed)).toEqual([
        {
          operator: ">=",
          thresholdName: monitorItem,
          thresholdValue: threshold,
        },
      ]);
    },
  );

  it("keeps initialization defaults separate from cleared input", () => {
    const defaults = createDynamicResourceDispatchStrategyDrsDefaultValues();
    const schema = createDynamicResourceDispatchStrategyDrsSchema(intl);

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
    const schema = createDynamicResourceDispatchStrategyDrsSchema(intl);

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
    const schema = createDynamicResourceDispatchStrategyDrsSchema(intl);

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
    const schema = createDynamicResourceDispatchStrategyDrsSchema(intl);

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
    const schema = createDynamicResourceDispatchStrategyDrsSchema(intl);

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
    const schema = createDynamicResourceDispatchStrategyDrsSchema(intl);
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

    expect(buildDrsThresholds(cpuOnlyValues)).toEqual([
      {
        operator: ">=",
        thresholdName: cpuUsedPercentStr,
        thresholdValue: "60",
      },
    ]);
    expect(buildDrsThresholds(memoryOnlyValues)).toEqual([
      {
        operator: ">=",
        thresholdName: memoryUsedPercentStr,
        thresholdValue: "70",
      },
    ]);
    expect(buildDrsResourceConfigList(cpuOnlyValues)).toEqual([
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
      createDynamicResourceDispatchStrategyDrsDefaultValues({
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
