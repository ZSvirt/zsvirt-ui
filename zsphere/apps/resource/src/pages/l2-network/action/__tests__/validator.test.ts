import type { L2Network } from "@zstack/zsphere-types/graphql";
import { describe, expect, it } from "vitest";

import { verifyCanShare } from "../validator";

describe("distributed switch sharing eligibility", () => {
  it("preserves ordinary switch eligibility and hardware sharing restrictions", () => {
    const network: L2Network = {
      uuid: "switch-1",
      name: "ordinary-switch",
      type: "L2NoVlanNetwork",
      shareType: "None" as L2Network["shareType"],
    };
    expect(verifyCanShare(network)).toBe(true);
    expect(verifyCanShare({ ...network, type: "HardwareVxlanNetwork" })).toBe(
      false,
    );
  });
});
