import type { IntlLike } from "@zstack/form";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createCloneVmSchema } from "../schema";

vi.mock("@zstack/form", () => ({
  commonNameString: () => z.string().min(1),
  uniqueResourceName: () => z.string(),
}));
vi.mock("@zstack/zsphere-types", () => ({
  ResourceQueryType: { VmInstance: "VmInstance" },
  Op: { eq: "eq" },
}));
vi.mock("@zstack/zsphere-utils", () => ({
  isIP: () => true,
  isIpInRange: () => true,
  isValidNetMask: () => true,
}));

const intl: IntlLike = {
  formatMessage: ({ defaultMessage, id }) => defaultMessage ?? id ?? "",
};

describe("clone NIC validation", () => {
  const schema = createCloneVmSchema(intl);
  const values = {
    name: "clone",
    count: 1,
    "nicType-0": "virtio",
    "l3NetworkUuids-0": [{ uuid: "network-1" }],
  };

  it("requires a NIC model", async () => {
    const result = await schema.safeParseAsync({
      ...values,
      "nicType-0": undefined,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toContainEqual(
        expect.objectContaining({ path: ["nicType-0"] }),
      );
    }
  });

  it("rejects a cleared network and accepts compatible selections", async () => {
    const result = await schema.safeParseAsync({
      ...values,
      "l3NetworkUuids-0": [],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toContainEqual(
        expect.objectContaining({ path: ["l3NetworkUuids-0"] }),
      );
    }
    expect((await schema.safeParseAsync(values)).success).toBe(true);
  });

  it("validates both bandwidth limits when QoS is enabled", async () => {
    const result = await schema.safeParseAsync({
      ...values,
      "netCardQosEnabled-0": true,
      "inboundBandwidth-0": { number: 1, unit: "Kbps" },
      "outboundBandwidth-0": { number: 31, unit: "Gbps" },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: ["inboundBandwidth-0"] }),
          expect.objectContaining({ path: ["outboundBandwidth-0"] }),
        ]),
      );
    }
  });
});
