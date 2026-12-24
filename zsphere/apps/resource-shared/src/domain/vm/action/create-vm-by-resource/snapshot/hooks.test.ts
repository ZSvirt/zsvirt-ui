import { describe, expect, it, vi } from "vitest";

import { transformParams } from "./hooks";

vi.mock("@zstack/zsphere-components", () => ({}));
vi.mock("./advance-card/hardware/disk", () => ({}));
vi.mock("./advance-card/hardware/netcard", () => ({}));
vi.mock("./advance-card/hardware/tpm", () => ({
  TpmConfigMethodEnum: { Reset: "Reset", Retain: "Retain" },
}));

describe("snapshot VM NIC submission", () => {
  it("keeps the selected networks, default network, DNS and security groups", () => {
    const payload = transformParams(
      {
        name: "snapshot-vm",
        guest: "Linux",
        dnsAllocationType: "manual",
        dnsList: ["192.0.2.1"],
        "l3NetworkUuids-0": [{ uuid: "l3-first" }],
        "nicType-0": "SR-IOV",
        "nicDevice-0": [{ uuid: "stale-vf" }],
        "l3NetworkUuids-2": [{ uuid: "l3-second" }],
        "securityGroup-2": [{ uuid: "flat-sg" }],
      },
      "zone-1",
      { group: { uuid: "snapshot-group" } },
    );

    expect(payload).toMatchObject({
      volumeSnapshotGroupUuid: "snapshot-group",
      l3NetworkUuids: ["l3-first", "l3-second"],
      defaultL3NetworkUuid: "l3-first",
      systemTags: [
        "l3::l3-second::SecurityGroupUuids::flat-sg",
      ],
    });
    expect(JSON.parse(payload.vmNicParams)).toEqual([
      { l3NetworkUuid: "l3-first", dnsList: ["192.0.2.1"] },
      { l3NetworkUuid: "l3-second" },
    ]);
  });
});
