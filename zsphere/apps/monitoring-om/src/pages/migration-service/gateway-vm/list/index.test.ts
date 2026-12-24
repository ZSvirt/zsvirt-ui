import { print } from "graphql";
import { describe, expect, it } from "vitest";

import { queryGatewayVmInstanceList } from ".";

describe("queryGatewayVmInstanceList", () => {
  it("does not request VDDK status when the list does not display it", () => {
    const query = print(queryGatewayVmInstanceList);

    expect(query).not.toContain("vddk");
  });
});
