import { isFunction } from "lodash-es";
import type { StoreApi } from "zustand";

import { isTabLoginRequired } from "./tab-session";
import type { IPlatformStoreState } from "./type";

type SetterValue<T extends keyof IPlatformStoreState> =
  | IPlatformStoreState[T]
  | ((prev: IPlatformStoreState[T]) => IPlatformStoreState[T]);

function isSetterUpdater<T extends keyof IPlatformStoreState>(
  value: SetterValue<T>,
): value is (prev: IPlatformStoreState[T]) => IPlatformStoreState[T] {
  return isFunction(value);
}

export function createSetter<T extends keyof IPlatformStoreState>(
  set: StoreApi<IPlatformStoreState>["setState"],
  name: T,
) {
  return (value: SetterValue<T>) => {
    if (!isSetterUpdater(value)) {
      set({ [name]: value });
    } else {
      set((store) => {
        const prevValue = store[name];
        const newValue = value(prevValue);
        return { [name]: newValue };
      });
    }
  };
}

const persistedKeyMap: Record<string, keyof IPlatformStoreState> = {
  currentZone: "currentZone",
  currentUser: "currentUser",
  recentVisitHistoryMap: "recentVisitHistoryMap",
  searchHistory: "searchHistory",
  managementNode: "managementNode",
  loginType: "loginType",
  systemView: "systemView",
  customColumnConfig: "customColumnConfig",
  customizedLicenseNameInfo: "customizedLicenseNameInfo",
  currentEnv: "currentEnv",
  currentStorage: "currentStorage",
  zopsSupportable: "zopsSupportable",
  currentZMigrate: "currentZMigrate",
  usertype: "userType",
  agentVoucher: "agentVoucher",
  isBootstrap: "isBootstrap",
  openPlatformStatus: "openPlatformStatus",
};

const persistedEntries = Object.entries(persistedKeyMap);
const sessionFields: Partial<Record<keyof IPlatformStoreState, true>> = {
  currentZone: true,
  currentUser: true,
  loginType: true,
  systemView: true,
  userType: true,
  agentVoucher: true,
};
// Hydrate the current tab's locale, but never write it with unrelated state.
const hydrationEntries: typeof persistedEntries = [
  ["locale", "locale"],
  ...persistedEntries,
];

export const flatStorage = {
  getItem: () => {
    const state: Partial<IPlatformStoreState> = {};
    const loginRequired = isTabLoginRequired();
    hydrationEntries.forEach(([persistedKey, storeKey]) => {
      if (loginRequired && sessionFields[storeKey]) return;
      const item = localStorage.getItem(persistedKey);
      if (item) {
        try {
          state[storeKey] = JSON.parse(item);
        } catch {
          // ignore
        }
      }
    });

    const sessionId = localStorage.getItem("sessionId");
    if (
      !loginRequired &&
      (state.currentUser?.sessionId ?? null) !== sessionId
    ) {
      // An older tab can write its snapshot after a newer session signs in.
      for (const [, key] of persistedEntries) {
        if (sessionFields[key]) delete state[key];
      }
      if (sessionId) state.currentUser = { sessionId };
    }

    return { state };
  },
  setItem: (_: string, { state }: { state: Partial<IPlatformStoreState> }) => {
    // A store update persists the whole snapshot. Only its session owner may
    // publish login state shared with other tabs and standalone pages.
    const sessionId = localStorage.getItem("sessionId");
    const ownsSharedSession =
      !isTabLoginRequired() &&
      (state.currentUser?.sessionId ?? null) === sessionId &&
      (!sessionId || !!state.currentUser?.accountUuid);
    persistedEntries.forEach(([persistedKey, storeKey]) => {
      if (!ownsSharedSession && sessionFields[storeKey]) return;
      try {
        const item = state[storeKey];
        if (item !== undefined) {
          localStorage.setItem(persistedKey, JSON.stringify(item));
        }
      } catch {
        // ignore
      }
    });
  },
  removeItem: () => {
    persistedEntries.forEach(([key]) => {
      localStorage.removeItem(key);
    });
  },
};
