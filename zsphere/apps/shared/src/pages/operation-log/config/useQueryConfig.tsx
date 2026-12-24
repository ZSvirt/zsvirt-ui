import { useQueryConfig } from "@zstack/zsphere-engine/src/operation-log";
import type { IQueryProps } from "@zstack/zsphere-engine/utils";

export default ({ defaultQuery }: { defaultQuery?: any }) => {
  const queryProps: IQueryProps = {
    resourceType: "OperationLog",
    needFuzzyQuery: true,
    defaultQuery,
  };

  return useQueryConfig([], queryProps);
};
