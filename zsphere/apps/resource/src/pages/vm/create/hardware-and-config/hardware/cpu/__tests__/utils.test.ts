import { describe, expect, it } from "vitest";

import { getCpuModeAfterOsChange } from "../utils";

describe("getCpuModeAfterOsChange", () => {
  it.each([
    {
      name: "uses compatibility mode for a listed OS when the cluster mode is none",
      params: {
        currentCpuMode: "none",
        requiresCompatibility: true,
        runPath: [{ __typename: "Cluster", clusterKVMCpuModel: "none" }],
      },
      expected: "host-model",
    },
    {
      name: "restores none after switching to an unlisted OS",
      params: {
        currentCpuMode: "host-model",
        requiresCompatibility: false,
        runPath: [{ __typename: "Cluster", clusterKVMCpuModel: "none" }],
      },
      expected: "none",
    },
    {
      name: "keeps the inherited passthrough mode for a listed OS",
      params: {
        currentCpuMode: "host-passthrough",
        requiresCompatibility: true,
        runPath: [
          {
            __typename: "Cluster",
            clusterKVMCpuModel: "host-passthrough",
          },
        ],
      },
      expected: "host-passthrough",
    },
    {
      name: "restores compatibility mode from the selected cluster",
      params: {
        currentCpuMode: "host-model",
        requiresCompatibility: false,
        runPath: [{ __typename: "Cluster", clusterKVMCpuModel: "host-model" }],
      },
      expected: "host-model",
    },
    {
      name: "restores passthrough mode from the host's cluster",
      params: {
        currentCpuMode: "host-model",
        requiresCompatibility: false,
        runPath: [
          {
            __typename: "HostVO",
            cluster: { clusterKVMCpuModel: "host-passthrough" },
          },
        ],
      },
      expected: "host-passthrough",
    },
    {
      name: "falls back to none when no cluster CPU mode is available",
      params: {
        currentCpuMode: "host-model",
        requiresCompatibility: false,
        runPath: [],
      },
      expected: "none",
    },
  ])("$name", ({ params, expected }) => {
    expect(getCpuModeAfterOsChange(params)).toBe(expected);
  });
});
