import type { ModuleFederationRuntimePlugin } from "@module-federation/enhanced/runtime";
import type { MessageDescriptor } from "react-intl";

import { createSimplePlugin } from "./error-handling";

interface FallbackConfig {
  // Backup service address
  backupEntryUrl?: string;
  // Custom error message descriptor
  errorMessage?: MessageDescriptor;
  // Error handling strategy: 'simple' | 'lifecycle-based'
  strategy?: "simple" | "lifecycle-based";
}

const fallbackPlugin = (
  config: FallbackConfig = {},
): ModuleFederationRuntimePlugin => {
  const {
    backupEntryUrl = "http://localhost:2002/mf-manifest.json",
    errorMessage,
    strategy = "lifecycle-based",
  } = config;

  return createSimplePlugin({ errorMessage });

  // Use the selected error handling strategy
  // if (strategy === 'simple') {
  //   return createSimplePlugin({ errorMessage });
  // }

  // return createLifecycleBasedPlugin({
  //   backupEntryUrl,
  //   errorMessage,
  // });
};

export default fallbackPlugin;
