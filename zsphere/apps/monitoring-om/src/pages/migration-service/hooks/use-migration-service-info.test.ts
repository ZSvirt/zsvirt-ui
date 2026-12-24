import type * as ApolloClient from "@apollo/client";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MigrationServiceInfo } from "../types";
import { useVddkUploadLifecycle } from "../vddk/upload/lifecycle-store";
import { useMigrationServiceInfo } from "./use-migration-service-info";

const query = vi.hoisted(() => ({
  fetch: vi.fn(),
  data: undefined as { getZMigrateInfos: MigrationServiceInfo } | undefined,
  loading: false,
}));

vi.mock("@apollo/client", async (importOriginal) => ({
  ...(await importOriginal<typeof ApolloClient>()),
  useLazyQuery: () => [
    query.fetch,
    { data: query.data, loading: query.loading },
  ],
}));

const SERVICE_INFO: MigrationServiceInfo = {
  uuid: "migration-service",
  status: "Running",
  version: "1.0.0",
  platformCount: 0,
  gatewayCount: 0,
  taskCount: 0,
  startTime: "",
  vddkUploaded: true,
  vddkUploadStatus: "UPLOADED",
};

const seedCache = (vddkUploaded: boolean) => {
  sessionStorage.setItem(
    "zmigrate_service_info",
    JSON.stringify({
      serviceInfo: { ...SERVICE_INFO, vddkUploaded },
      upgradeTasks: [],
      hasRunningTask: false,
    }),
  );
};

const getCachedVddkUploaded = () => {
  const cached = JSON.parse(
    sessionStorage.getItem("zmigrate_service_info") ?? "{}",
  ) as { serviceInfo?: MigrationServiceInfo };
  return cached.serviceInfo?.vddkUploaded;
};

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

describe("useMigrationServiceInfo VDDK cache", () => {
  beforeEach(() => {
    sessionStorage.clear();
    query.data = undefined;
    query.loading = false;
    query.fetch.mockReset();
    useVddkUploadLifecycle.getState().clearCurrent();
  });

  afterEach(() => useVddkUploadLifecycle.getState().clearCurrent());

  it.each([true, false])(
    "does not trust cached vddkUploaded=%s before a fresh status response",
    (vddkUploaded) => {
      seedCache(vddkUploaded);
      query.loading = true;

      const { result } = renderHook(() => useMigrationServiceInfo());

      expect(result.current.serviceInfo.vddkUploaded).toBeUndefined();
      expect(result.current.serviceInfo.vddkUploadStatus).toBe("UNAVAILABLE");
      expect(result.current.loading).toBe(false);
    },
  );

  it.each([true, false])(
    "updates state and cache from authoritative vddkUploaded=%s response",
    async (vddkUploaded) => {
      seedCache(!vddkUploaded);
      query.fetch.mockResolvedValue({
        data: {
          getZMigrateInfos: {
            ...SERVICE_INFO,
            vddkUploaded,
            vddkUploadStatus: vddkUploaded ? "UPLOADED" : "NOT_UPLOADED",
          },
        },
      });
      const { result } = renderHook(() => useMigrationServiceInfo());

      await act(async () => {
        expect(await result.current.fetchFreshVddkUploadStatus()).toBe(
          vddkUploaded ? "UPLOADED" : "NOT_UPLOADED",
        );
      });
      expect(result.current.serviceInfo.vddkUploaded).toBe(vddkUploaded);
      expect(getCachedVddkUploaded()).toBe(vddkUploaded);
    },
  );

  it.each([undefined, null, "unexpected"])(
    "treats absent or invalid status %s as unavailable, even with uploaded=true",
    async (vddkUploadStatus) => {
      seedCache(true);
      query.fetch.mockResolvedValue({
        data: { getZMigrateInfos: { ...SERVICE_INFO, vddkUploadStatus } },
      });
      const { result } = renderHook(() => useMigrationServiceInfo());

      await act(async () => {
        expect(await result.current.fetchFreshVddkUploadStatus()).toBe(
          "UNAVAILABLE",
        );
      });

      expect(result.current.serviceInfo.vddkUploadStatus).toBe("UNAVAILABLE");
    },
  );

  it("marks a failed query unavailable and recovers on the next successful request", async () => {
    seedCache(false);
    query.fetch.mockRejectedValue(new Error("network unavailable"));
    const { result } = renderHook(() => useMigrationServiceInfo());

    await act(async () => {
      expect(await result.current.fetchFreshVddkUploadStatus()).toBe(
        "UNAVAILABLE",
      );
    });

    expect(result.current.serviceInfo.vddkUploaded).toBeUndefined();
    expect(result.current.serviceInfo.vddkUploadStatus).toBe("UNAVAILABLE");
    expect(getCachedVddkUploaded()).toBe(false);
    query.fetch.mockResolvedValue({ data: { getZMigrateInfos: SERVICE_INFO } });
    await act(async () => {
      expect(await result.current.fetchFreshVddkUploadStatus()).toBe(
        "UPLOADED",
      );
    });
    expect(result.current.serviceInfo.vddkUploadStatus).toBe("UPLOADED");
  });

  it.each([
    { data: { getZMigrateInfos: null } },
    {
      data: { getZMigrateInfos: SERVICE_INFO },
      errors: [new Error("partial query error")],
    },
  ])(
    "does not map null or GraphQL errors to not uploaded",
    async (response) => {
      query.fetch.mockResolvedValue(response);
      const { result } = renderHook(() => useMigrationServiceInfo());
      await act(async () => {
        expect(await result.current.fetchFreshVddkUploadStatus()).toBe(
          "UNAVAILABLE",
        );
      });
      expect(result.current.serviceInfo.vddkUploadStatus).toBe("UNAVAILABLE");
    },
  );

  it("ignores an older query resolving after a newer upload-state response, including Apollo data", async () => {
    const older = deferred<{
      data: { getZMigrateInfos: MigrationServiceInfo };
    }>();
    query.fetch.mockReturnValueOnce(older.promise).mockResolvedValueOnce({
      data: {
        getZMigrateInfos: { ...SERVICE_INFO, vddkUploadStatus: "UPLOADING" },
      },
    });
    const { result, rerender } = renderHook(() => useMigrationServiceInfo());
    let pending!: Promise<unknown>;
    act(() => {
      pending = result.current.fetchFreshVddkUploadStatus();
    });
    await act(async () => {
      await result.current.fetchFreshVddkUploadStatus();
    });
    await act(async () => {
      query.data = { getZMigrateInfos: SERVICE_INFO };
      older.resolve({ data: query.data });
      await pending;
    });
    rerender();
    expect(result.current.serviceInfo.vddkUploadStatus).toBe("UPLOADING");
    const cache = JSON.parse(
      sessionStorage.getItem("zmigrate_service_info") ?? "{}",
    );
    expect(cache.serviceInfo.vddkUploadStatus).toBe("UPLOADING");
  });

  it("does not apply a status response started before a new upload initialized", async () => {
    const older = deferred<{
      data: { getZMigrateInfos: MigrationServiceInfo };
    }>();
    query.fetch.mockReturnValue(older.promise);
    const { result } = renderHook(() => useMigrationServiceInfo());
    let pending!: Promise<unknown>;
    act(() => {
      pending = result.current.fetchFreshVddkUploadStatus();
    });
    const lifecycle = useVddkUploadLifecycle.getState();
    const attempt = lifecycle.beginAttempt();
    lifecycle.markInitializing(attempt);
    lifecycle.markInitialized(attempt, "new-action");
    await act(async () => {
      older.resolve({ data: { getZMigrateInfos: SERVICE_INFO } });
      expect(await pending).toBeUndefined();
    });
    expect(result.current.serviceInfo.vddkUploadStatus).toBe("UNAVAILABLE");
    expect(sessionStorage.getItem("zmigrate_service_info")).toBeNull();
  });

  it.each(["preparing", "initializing"])(
    "does not query a not-yet-created job during %s",
    async (phase) => {
      const lifecycle = useVddkUploadLifecycle.getState();
      const attempt = lifecycle.beginAttempt();
      if (phase === "initializing") {
        lifecycle.markInitializing(attempt);
      }
      const { result } = renderHook(() => useMigrationServiceInfo());
      await act(async () => {
        expect(
          await result.current.fetchFreshVddkUploadStatus(),
        ).toBeUndefined();
      });
      expect(query.fetch).not.toHaveBeenCalled();
      query.fetch.mockResolvedValue({
        data: {
          getZMigrateInfos: { ...SERVICE_INFO, vddkUploadStatus: "UPLOADING" },
        },
      });
      lifecycle.markInitialized(attempt, "created-action");
      await act(async () => {
        expect(await result.current.fetchFreshVddkUploadStatus()).toBe(
          "UPLOADING",
        );
      });
      expect(query.fetch).toHaveBeenCalledTimes(1);
      expect(result.current.serviceInfo.vddkUploadStatus).toBe("UPLOADING");
    },
  );

  it("ignores a query settling after unmount", async () => {
    const pendingResponse = deferred<{
      data: { getZMigrateInfos: MigrationServiceInfo };
    }>();
    query.fetch.mockReturnValue(pendingResponse.promise);
    const { result, unmount } = renderHook(() => useMigrationServiceInfo());
    let pending!: Promise<unknown>;
    act(() => {
      pending = result.current.fetchFreshVddkUploadStatus();
    });
    unmount();
    pendingResponse.resolve({ data: { getZMigrateInfos: SERVICE_INFO } });
    expect(await pending).toBeUndefined();
    expect(sessionStorage.getItem("zmigrate_service_info")).toBeNull();
  });
});
