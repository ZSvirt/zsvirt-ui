import ZSVAddIprange from "@zstack/virtualization-resource/src/pages/l3-network/action/add-ip-range";
import { useActionConfig } from "@zstack/zsphere-engine/src/ip-range";
import type {
  IpRange as IIpRange,
  L3Network,
} from "@zstack/zsphere-types/graphql";
import { useMemo } from "react";

import DeleteIprange from "../action/delete";

interface actionArgs {
  current: L3Network;
  ipVersion: 4 | 6;
  isEmpty?: boolean;
}

export default (actionArgs: actionArgs) =>
  useActionConfig<IIpRange>([
    {
      key: "virtualization.add.ipRange",
      autoInjectPreValidator: false,
      ActionWrapper: (props: any) => {
        const memoizedSelectedList = useMemo(
          () => [props.source],
          [props.source],
        );
        return (
          <ZSVAddIprange
            {...props}
            selectedList={memoizedSelectedList}
            {...actionArgs}
          />
        );
      },
    },
    {
      key: "virtualization.delete",
      ActionWrapper: (props) => <DeleteIprange {...props} />,
    },
  ]);
