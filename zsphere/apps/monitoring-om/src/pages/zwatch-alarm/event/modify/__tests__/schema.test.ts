import { createMockIntl } from "@zstack/form/testing";
import { describe, expect, it } from "vitest";

import { createModifyEventAlarmSchema } from "../schema";

const intl = createMockIntl();

describe("modify event alarm schema", () => {
  it("keeps emergency level options", () => {
    const schema = createModifyEventAlarmSchema(intl);

    expect(schema.parse({ emergencyLevel: "Important" })).toEqual({
      emergencyLevel: "Important",
    });
    expect(schema.parse({ emergencyLevel: "Emergent" })).toEqual({
      emergencyLevel: "Emergent",
    });
    expect(schema.parse({ emergencyLevel: "Normal" })).toEqual({
      emergencyLevel: "Normal",
    });
    expect(schema.safeParse({ emergencyLevel: "Unknown" }).success).toBe(false);
  });
});
