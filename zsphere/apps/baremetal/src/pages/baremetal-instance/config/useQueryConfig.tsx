import { useQueryConfig as _useQueryConfig } from "@zstack/zsphere-engine/src/baremetal-instance";
import { usePlatformStore } from "@zstack/zsphere-platform-store";

function useQueryConfig({ defaultQuery }: { defaultQuery?: any }) {
  const { currentUser } = usePlatformStore();

  const queryProps = {
    defaultQuery,
    resourceType: "BaremetalInstance",
    currentUser,
    needFuzzyQuery: true,
  };

  return _useQueryConfig([], queryProps);
}

export default useQueryConfig;
