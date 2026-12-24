import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useGetData } from "./hooks";

const mocks = vi.hoisted(() => ({
  useLazyQuery: vi.fn(),
}));

vi.mock("@apollo/client", () => ({
  gql: (strings: TemplateStringsArray) => strings.join(""),
  useLazyQuery: mocks.useLazyQuery,
}));

const groupTreeResponse = {
  data: {
    zsvVolumeSnapshotGroupTree: {
      rootUuids: ["group-1"],
      nodes: [
        {
          uuid: "group-1",
          current: true,
          incomplete: true,
          refs: [],
        },
      ],
    },
  },
};

describe("useGetData snapshot group tree query", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses the supplied VM UUID as the required group-tree query variable", async () => {
    const getVmList = vi.fn();
    const getSnapshotGroupTree = vi.fn().mockResolvedValue(groupTreeResponse);
    mocks.useLazyQuery
      .mockReturnValueOnce([getVmList, { loading: false }])
      .mockReturnValueOnce([getSnapshotGroupTree, { loading: false }]);

    const { result } = renderHook(() => useGetData());

    await expect(result.current.getSnapshotTree(" vm-1 ")).resolves.toEqual([
      expect.objectContaining({
        uuid: "group-1",
        current: true,
        incomplete: true,
      }),
    ]);
    expect(getSnapshotGroupTree).toHaveBeenCalledWith({
      variables: { vmInstanceUuid: "vm-1" },
    });
    expect(getVmList).not.toHaveBeenCalled();
  });

  it("does not issue a group-tree request without a VM UUID", async () => {
    const getSnapshotGroupTree = vi.fn();
    mocks.useLazyQuery
      .mockReturnValueOnce([vi.fn(), { loading: false }])
      .mockReturnValueOnce([getSnapshotGroupTree, { loading: false }]);

    const { result } = renderHook(() => useGetData());

    await expect(result.current.getSnapshotTree("   ")).rejects.toThrow(
      "vmInstanceUuid must be a non-empty string",
    );
    expect(getSnapshotGroupTree).not.toHaveBeenCalled();
  });
});
