import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  Observable,
} from "@apollo/client";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { platformStore } from "@zstack/zsphere-platform-store";
import { GraphQLError } from "graphql";
import { createElement, type PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type * as Zustand from "zustand";
import type * as ZustandShallow from "zustand/react/shallow";

vi.mock("@zstack/zsphere-platform-store", async () => {
  // vi.mock 工厂在静态导入初始化前执行，需在此加载真实 store 工厂。
  const { create, useStore } = await vi.importActual<typeof Zustand>("zustand");
  const { useShallow } = await vi.importActual<typeof ZustandShallow>(
    "zustand/react/shallow",
  );
  const platformStore = create((set) => ({
    currentUser: {},
    currentZMigrate: {},
    setCurrentZMigrate: (currentZMigrate: Record<string, unknown>) =>
      set({ currentZMigrate }),
  }));
  return {
    platformStore,
    usePlatformStore: <T,>(selector: (state: unknown) => T) =>
      useStore(platformStore, useShallow(selector)),
  };
});
vi.mock("@zstack/zsphere-utils", () => ({
  bus: { addListener: vi.fn(), removeListener: vi.fn() },
  ZMIGRATE_RUNTIME_REFRESH_EVENT: "runtime-refresh",
}));

import { useGetZMigrate, useRefreshZMigrateRuntime } from "./use-get-zmigrate";

const runtime = (gatewayHostIp: string) => ({
  getZMigrateRuntimeConfig: {
    gatewayHostIp,
    zsMnServer: "management.example.test",
    globalConfigs: {
      gatewaySshPassword: "",
      platformAccountUuid: "account",
      platformRegionUuid: "region",
    },
  },
  getMigrationServicePackage: {
    status: "Installed",
    gatewayImageUuid: "gateway",
    linuxBootImageUuid: "linux",
    windowsBootImageUuid: "windows",
  },
  getCurrentTime: { timezone: "Asia/Shanghai" },
});

function login(sessionId: string) {
  localStorage.setItem("sessionId", sessionId);
  platformStore.setState({ currentUser: { sessionId } });
}

function setup(sessionId: string) {
  login(sessionId);
  platformStore.setState({ currentZMigrate: {} });
  const requests: Array<{
    succeed: (host: string) => void;
    expire: () => void;
  }> = [];
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    link: new ApolloLink(
      () =>
        new Observable((observer) => {
          requests.push({
            succeed: (host) => {
              observer.next({ data: runtime(host) });
              observer.complete();
            },
            expire: () => {
              observer.next({
                data: {
                  getZMigrateRuntimeConfig: null,
                  getMigrationServicePackage: null,
                  getCurrentTime: null,
                },
                errors: [new GraphQLError("Session expired")],
              });
              observer.complete();
            },
          });
        }),
    ),
  });
  const wrapper = ({ children }: PropsWithChildren) =>
    createElement(ApolloProvider, { client, children });
  return { requests, wrapper, client };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("migration runtime session lifecycle", () => {
  it("重新登录后不复用 TTL 内旧会话配置", async () => {
    const { requests, wrapper } = setup("ttl-old");
    renderHook(() => useGetZMigrate(), { wrapper });
    await act(async () => requests[0].succeed("old-host"));
    expect(platformStore.getState().currentZMigrate.sessionId).toBe("ttl-old");
    await act(async () => login("ttl-new"));
    await waitFor(() => expect(requests).toHaveLength(2));
    await act(async () => requests[1].succeed("new-host"));
    expect(platformStore.getState().currentZMigrate).toMatchObject({
      sessionId: "ttl-new",
      gatewayHostIp: "new-host",
    });
  });

  it("过期会话的部分响应不写入配置，重新登录后恢复", async () => {
    const { requests, wrapper } = setup("expired-old");
    renderHook(() => useGetZMigrate(), { wrapper });
    await act(async () => requests[0].expire());
    expect(platformStore.getState().currentZMigrate).toEqual({});
    await act(async () => login("expired-new"));
    await waitFor(() => expect(requests).toHaveLength(2));
    await act(async () => requests[1].succeed("recovered-host"));
    expect(platformStore.getState().currentZMigrate).toMatchObject({
      sessionId: "expired-new",
      gatewayHostIp: "recovered-host",
    });
  });

  it("旧会话慢请求不阻塞新会话，也不能覆盖新配置", async () => {
    const { requests, wrapper } = setup("race-old");
    renderHook(() => useGetZMigrate(), { wrapper });
    await act(async () => login("race-new"));
    await waitFor(() => expect(requests).toHaveLength(2));
    await act(async () => requests[1].succeed("new-host"));
    await act(async () => requests[0].succeed("old-host"));
    expect(platformStore.getState().currentZMigrate).toMatchObject({
      sessionId: "race-new",
      gatewayHostIp: "new-host",
    });
  });

  it("同一会话的并发刷新共享在途请求", async () => {
    const { requests, wrapper } = setup("shared-session");
    const { result } = renderHook(() => useRefreshZMigrateRuntime(), {
      wrapper,
    });
    let first: Promise<unknown>;
    let second: Promise<unknown>;
    act(() => {
      first = result.current("boot");
      second = result.current("before-mount-zmigrate");
    });
    expect(requests).toHaveLength(1);
    await act(async () => {
      requests[0].succeed("shared-host");
      const results = await Promise.all([first!, second!]);
      expect(results[0]).toEqual(results[1]);
    });
    expect(platformStore.getState().currentZMigrate.gatewayHostIp).toBe(
      "shared-host",
    );
  });
});
