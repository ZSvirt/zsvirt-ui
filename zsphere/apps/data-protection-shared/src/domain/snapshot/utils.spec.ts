import type {
  VmInstance,
  VolumeSnapshotGroup,
  ZSVVolumeSnapshotGroupTree,
  ZSVVolumeSnapshotGroupTreeRef,
} from "@zstack/zsphere-types/graphql";
import { describe, expect, it } from "vitest";

import type { SnapshotGroupTreeViewNode } from "./types";
import {
  SnapshotGroupTreeMappingError,
  buildCustomRecoverySnapshotRefs,
  buildSnapshotGroupTree,
  getSelectedCustomRecoverySnapshotUuids,
  getAliveSnapshotGroupTreeRefs,
  mergeSnapshotGroupTreeDetail,
  mergeTrees,
  transformData,
} from "./utils";

const aliveRef: ZSVVolumeSnapshotGroupTreeRef = {
  snapshotDeleted: false,
  volumeUuid: "volume-1",
  volumeName: "data-1",
  volumeType: "Data",
  volumeSnapshotUuid: "snapshot-1",
  snapshot: {
    uuid: "snapshot-1",
  },
};

const deletedRef: ZSVVolumeSnapshotGroupTreeRef = {
  snapshotDeleted: true,
  volumeUuid: "volume-2",
  volumeSnapshotUuid: "snapshot-2",
};

const tree: ZSVVolumeSnapshotGroupTree = {
  rootUuids: ["group-root", "group-second"],
  nodes: [
    {
      uuid: "group-root",
      name: "root",
      current: false,
      incomplete: true,
      refs: [aliveRef, deletedRef],
    },
    {
      uuid: "group-child-a",
      parentGroupUuid: "group-root",
      name: "child-a",
      current: true,
      incomplete: false,
      refs: [],
    },
    {
      uuid: "group-child-b",
      parentGroupUuid: "group-root",
      name: "child-b",
      current: false,
      incomplete: false,
      refs: [],
    },
    {
      uuid: "group-second",
      name: "second",
      current: false,
      incomplete: false,
      refs: [],
    },
  ],
};

describe("snapshot group tree mapping", () => {
  it("rebuilds roots and children in backend order without mutating its input", () => {
    const before = structuredClone(tree);

    const mapped = buildSnapshotGroupTree(tree);

    expect(mapped.map((node) => node.uuid)).toEqual([
      "group-root",
      "group-second",
    ]);
    expect(mapped[0]?.children.map((node) => node.uuid)).toEqual([
      "group-child-a",
      "group-child-b",
    ]);
    expect(mapped[0]).toMatchObject({
      current: false,
      incomplete: true,
      isLeaf: false,
      snapshotGroupTreeRefs: [aliveRef, deletedRef],
    });
    expect(mapped[0]?.children[0]?.isLeaf).toBe(true);
    expect(mapped[1]?.isLeaf).toBe(true);
    expect(mapped[0]).not.toHaveProperty("latest");
    expect(tree).toEqual(before);
  });

  it("rejects malformed root, parent, and duplicate node contracts", () => {
    expect(() =>
      buildSnapshotGroupTree({
        ...tree,
        rootUuids: ["missing-root"],
      }),
    ).toThrow(SnapshotGroupTreeMappingError);
    expect(() =>
      buildSnapshotGroupTree({
        ...tree,
        nodes: [
          ...tree.nodes,
          {
            uuid: "orphan",
            parentGroupUuid: "missing-parent",
            current: false,
            incomplete: false,
            refs: [],
          },
        ],
      }),
    ).toThrow("Missing parent snapshot group");
    expect(() =>
      buildSnapshotGroupTree({
        ...tree,
        nodes: [...tree.nodes, tree.nodes[0]!],
      }),
    ).toThrow("Duplicate snapshot group UUID");
  });

  it("uses the loaded VM UUID when a snapshot group omits vmInstanceUuid", () => {
    const vmInstance = { uuid: "vm-fallback" } as VmInstance;

    const mapped = buildSnapshotGroupTree(tree, vmInstance);

    expect(mapped[0]?.vmInstanceUuid).toBe("vm-fallback");
    expect(mapped[0]?.children[0]?.vmInstanceUuid).toBe("vm-fallback");
  });

  it("keeps the detail-query integrity value when the existing tree node is stale", () => {
    const detail = {
      uuid: "group-root",
      incomplete: false,
    } as VolumeSnapshotGroup;
    const treeNode = {
      uuid: "group-root",
      incomplete: true,
      current: true,
      snapshotGroupTreeRefs: [aliveRef],
    } as SnapshotGroupTreeViewNode;

    expect(mergeSnapshotGroupTreeDetail(detail, treeNode)).toMatchObject({
      incomplete: false,
      current: true,
      snapshotGroupTreeRefs: [aliveRef],
    });
  });

  it("uses only live snapshot UUIDs for custom recovery candidates", () => {
    expect(getAliveSnapshotGroupTreeRefs([aliveRef, deletedRef])).toEqual([
      aliveRef,
    ]);
    expect(buildCustomRecoverySnapshotRefs([aliveRef, deletedRef])).toEqual([
      {
        snapshotUuid: "snapshot-1",
        volumeUuid: "volume-1",
        volumeName: "data-1",
        volumeType: "Data",
        volumeLastAttachDate: undefined,
      },
    ]);
  });

  it("does not accept a backend ref whose two snapshot UUIDs disagree", () => {
    expect(() =>
      buildCustomRecoverySnapshotRefs([
        {
          ...aliveRef,
          volumeSnapshotUuid: "different-snapshot",
        },
      ]),
    ).toThrow("Snapshot reference UUID mismatch");
  });

  it("submits only selected live snapshot UUIDs and rejects empty or stale selections", () => {
    const candidates = buildCustomRecoverySnapshotRefs([aliveRef, deletedRef]);

    expect(
      getSelectedCustomRecoverySnapshotUuids(["snapshot-1"], candidates),
    ).toEqual(["snapshot-1"]);
    expect(() =>
      getSelectedCustomRecoverySnapshotUuids([], candidates),
    ).toThrow("Select at least one recoverable snapshot");
    expect(() =>
      getSelectedCustomRecoverySnapshotUuids(
        ["snapshot-1", "snapshot-2"],
        candidates,
      ),
    ).toThrow("The selected snapshot is no longer recoverable");
  });

  it("keeps the legacy MF tree helpers compatible", () => {
    const legacySnapshotTree = transformData([
      {
        current: true,
        tree: {
          inventory: {
            uuid: "legacy-group",
            volumeUuid: "root-volume",
            group: {
              name: "legacy snapshot group",
              hasEncryptionResource: true,
            },
          },
          children: [
            {
              inventory: {
                uuid: "legacy-child",
                group: { name: "legacy child" },
              },
            },
          ],
        },
      },
    ]);

    expect(legacySnapshotTree[0]).toMatchObject({
      key: "legacy-group",
      title: "legacy snapshot group",
      current: true,
      attr: {
        encryptionResource: { hasEncryptionResource: true },
      },
      children: [{ key: "legacy-child", current: true }],
    });
    expect(
      mergeTrees(
        [
          {
            key: "vm-1",
            title: "VM 1",
            attr: { rootVolumeUuid: "root-volume" },
          },
        ],
        legacySnapshotTree,
      ),
    ).toMatchObject([
      {
        key: "vm-1",
        children: [
          {
            key: "legacy-group",
            parentUuid: "vm-1",
            group: { vmName: "VM 1" },
          },
        ],
      },
    ]);
  });
});
