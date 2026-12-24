import { describe, expect, it } from "vitest";

import { getCpuModel } from "../cpu-model";

const createHardwareInfos = (cpuModel?: string | null) => ({
  basic: { cpu_model: cpuModel },
});

describe("getCpuModel", () => {
  it("returns undefined when CPU model is unavailable", () => {
    expect(getCpuModel()).toBeUndefined();
    expect(getCpuModel({})).toBeUndefined();
    expect(getCpuModel(createHardwareInfos())).toBeUndefined();
    expect(getCpuModel(createHardwareInfos(null))).toBeUndefined();
    expect(getCpuModel(createHardwareInfos(""))).toBeUndefined();
  });

  it("trims surrounding whitespace and collapses repeated whitespace", () => {
    expect(
      getCpuModel(createHardwareInfos("  Intel(R)\tXeon(R)\nGold  6330 CPU  ")),
    ).toBe("Intel(R) Xeon(R) Gold 6330 CPU");
  });

  it("does not hide an invalid CPU model type", () => {
    for (const cpuModel of [0, false]) {
      const hardwareInfos = createHardwareInfos(cpuModel as unknown as string);
      expect(() => getCpuModel(hardwareInfos)).toThrow(TypeError);
    }
  });
});
