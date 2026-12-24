import { useQueryConfig } from "@zstack/zsphere-engine/src/script-list";
import type { IQueryProps } from "@zstack/zsphere-engine/utils";
import type { IQuery } from "@zstack/zsphere-types";

export default (defaultQuery?: IQuery) => {
  const queryProps: IQueryProps = {
    resourceType: "Script",
    needFuzzyQuery: true,
    defaultQuery,
  };

  return useQueryConfig([], queryProps);
};
