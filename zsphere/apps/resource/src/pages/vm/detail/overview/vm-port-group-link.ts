import { LeftNavType } from "@zstack/zsphere-types";
import type { L3Network } from "@zstack/zsphere-types/graphql";

export function getVmPortGroupLink(
  network?: Pick<L3Network, "uuid"> | null,
) {
  if (!network?.uuid) return undefined;

  return {
    uuid: network.uuid,
    to: "/l3-network",
    microAppName: "virtualization-resource",
    leftnav: LeftNavType.Network,
  };
}
