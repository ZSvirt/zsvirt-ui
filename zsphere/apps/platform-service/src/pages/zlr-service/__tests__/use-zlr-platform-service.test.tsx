import { useApolloClient, useQuery } from "@apollo/client";
import type * as ApolloClient from "@apollo/client";
import { renderHook, act } from "@testing-library/react";
import { useAction } from "@zstack/zsphere-hooks";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PlatformServiceCardState } from "../../all-services/types";
import {
  CHECK_PLATFORM_SERVICE_HEALTH,
  DEPLOY_PLATFORM_SERVICE,
  GET_ZLR_UNINSTALL_PRECHECK,
  UPLOAD_PLATFORM_SERVICE_PACKAGE,
} from "../queries";
import { useZlrPlatformService } from "../use-zlr-platform-service";

vi.mock("@apollo/client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApolloClient>();

  return {
    ...actual,
    useApolloClient: vi.fn(),
    useQuery: vi.fn(),
  };
});

vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: vi.fn(),
}));

function createService(
  overrides: Partial<PlatformServiceCardState> = {},
): PlatformServiceCardState {
  return {
    serviceType: "ZLR",
    name: "ZLR Service",
    description: "Business continuity service.",
    status: "not-installed",
    healthStatus: "Unknown",
    entryPath: "/virtualization-platform-service/all-services?service=ZLR",
    overviewPath: "/virtualization-platform-service/zlr-service",
    ...overrides,
  };
}

function wrapper({ children }: { children: ReactNode }) {
  return (
    <IntlProvider
      locale="en-US"
      messages={{
        "platformService.operation.uploadPackage": "Upload Package",
        "platformService.operation.deployService": "Install Service",
        "platformService.action.checkHealth": "Check Health",
      }}
    >
      {children}
    </IntlProvider>
  );
}

describe("useZlrPlatformService", () => {
  const refetch = vi.fn();
  const doAction = vi.fn();
  const clientQuery = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformService: createService(),
      },
      loading: false,
      refetch,
    } as never);
    vi.mocked(useAction).mockReturnValue(doAction as never);
    vi.mocked(useApolloClient).mockReturnValue({ query: clientQuery } as never);
  });

  it("checks the current ZLR instance without using cached precheck results", async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformService: createService({ instanceUuid: "instance-zlr" }),
      },
      loading: false,
      refetch,
    } as never);
    clientQuery.mockResolvedValue({
      data: {
        zlrUninstallPrecheck: {
          canShutdown: false,
          hasReplicationTasks: true,
          replicationTaskCount: 3,
        },
      },
    });

    const { result } = renderHook(() => useZlrPlatformService(), { wrapper });

    await expect(result.current.getUninstallPrecheck()).resolves.toEqual({
      canShutdown: false,
      hasReplicationTasks: true,
      replicationTaskCount: 3,
    });
    expect(clientQuery).toHaveBeenCalledWith({
      query: GET_ZLR_UNINSTALL_PRECHECK,
      variables: { uuid: "instance-zlr" },
      fetchPolicy: "network-only",
    });
  });

  it("rejects a missing or malformed uninstall precheck result", async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformService: createService({ instanceUuid: "instance-zlr" }),
      },
      loading: false,
      refetch,
    } as never);
    clientQuery.mockResolvedValue({
      data: {
        zlrUninstallPrecheck: {
          canShutdown: true,
          hasReplicationTasks: false,
          replicationTaskCount: -1,
        },
      },
    });

    const { result } = renderHook(() => useZlrPlatformService(), { wrapper });
    await expect(result.current.getUninstallPrecheck()).rejects.toThrow(
      "Invalid ZLR uninstall precheck response",
    );

    clientQuery.mockResolvedValue({
      data: {
        zlrUninstallPrecheck: {
          hasReplicationTasks: false,
          replicationTaskCount: 0,
        },
      },
    });
    await expect(result.current.getUninstallPrecheck()).rejects.toThrow(
      "Invalid ZLR uninstall precheck response",
    );
  });

  function resolveActionOnWebhook(
    options: { onFinish?: (result: Record<string, number>) => void },
    actionId: string,
  ) {
    queueMicrotask(() =>
      options.onFinish?.({
        total: 1,
        current: 1,
        success: 1,
        suspended: 0,
        running: 0,
        fail: 0,
        exception: 0,
      }),
    );
    return Promise.resolve({
      data: { action: { actionId } },
    });
  }

  it("uploads ZLR through the platform-service API and immediately exposes the uploaded package for install", async () => {
    const uploadedService = createService({
      status: "package-uploaded",
      packageUuid: "pkg-zlr",
      packageName: "zlr-service.qcow2",
      version: "1.0.0",
    });
    doAction.mockImplementation((options) =>
      resolveActionOnWebhook(options, "action-1"),
    );
    refetch.mockResolvedValue({
      data: {
        platformService: uploadedService,
      },
    });

    const { result } = renderHook(() => useZlrPlatformService(), {
      wrapper,
    });

    expect(result.current.service?.status).toBe("not-installed");

    await act(async () => {
      await result.current.uploadPackage({
        packageName: "zlr-service.qcow2",
        backupStorageUuid: "bs-1",
        url: "https://downloads.example.local/zlr-service.qcow2",
      });
    });

    expect(doAction).toHaveBeenCalledWith(
      expect.objectContaining({
        mutation: UPLOAD_PLATFORM_SERVICE_PACKAGE,
        payload: expect.objectContaining({
          serviceType: "ZLR",
          packageName: "zlr-service.qcow2",
          backupStorageUuid: "bs-1",
          url: "https://downloads.example.local/zlr-service.qcow2",
        }),
      }),
    );
    expect(result.current.service).toMatchObject({
      serviceType: "ZLR",
      status: "package-uploaded",
      packageUuid: "pkg-zlr",
    });
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("uploads ZLR without selecting image storage", async () => {
    const uploadedService = createService({
      status: "package-uploaded",
      packageUuid: "pkg-zlr",
      packageName: "zlr-service.qcow2",
    });
    doAction.mockImplementation((options) =>
      resolveActionOnWebhook(options, "action-1"),
    );
    refetch.mockResolvedValue({
      data: {
        platformService: uploadedService,
      },
    });

    const { result } = renderHook(() => useZlrPlatformService(), {
      wrapper,
    });

    await act(async () => {
      await result.current.uploadPackage({
        packageName: "zlr-service.qcow2",
        url: "https://downloads.example.local/zlr-service.qcow2",
      });
    });

    expect(doAction).toHaveBeenCalledWith(
      expect.objectContaining({
        mutation: UPLOAD_PLATFORM_SERVICE_PACKAGE,
        payload: expect.objectContaining({
          serviceType: "ZLR",
          packageName: "zlr-service.qcow2",
          url: "https://downloads.example.local/zlr-service.qcow2",
        }),
      }),
    );
    expect(doAction).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.not.objectContaining({
          backupStorageUuid: expect.any(String),
        }),
      }),
    );
  });

  it("installs ZLR through the platform-service API using the uploaded package UUID", async () => {
    const uploadedService = createService({
      status: "package-uploaded",
      packageUuid: "pkg-zlr",
      packageName: "zlr-service.qcow2",
    });
    const deployedService = createService({
      status: "deployed",
      packageUuid: "pkg-zlr",
      instanceUuid: "instance-zlr",
      managementAddress: "https://zlr.example.local",
    });
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformService: uploadedService,
      },
      loading: false,
      refetch,
    } as never);
    doAction.mockImplementation((options) =>
      resolveActionOnWebhook(options, "action-2"),
    );
    refetch.mockResolvedValue({
      data: {
        platformService: deployedService,
      },
    });

    const { result } = renderHook(() => useZlrPlatformService(), {
      wrapper,
    });

    await act(async () => {
      await result.current.deployService({
        name: "ZLR Service",
        clusterUuid: "cluster-1",
        primaryStorageUuid: "ps-1",
        l3NetworkUuid: "l3-1",
        cpuNum: "8",
        memoryGiB: "16",
        diskGiB: "100",
        ipAllocationMode: "Dhcp",
      });
    });

    expect(doAction).toHaveBeenCalledWith(
      expect.objectContaining({
        mutation: DEPLOY_PLATFORM_SERVICE,
        payload: expect.objectContaining({
          serviceType: "ZLR",
          packageUuid: "pkg-zlr",
          name: "ZLR Service",
          clusterUuid: "cluster-1",
          primaryStorageUuid: "ps-1",
          l3NetworkUuids: ["l3-1"],
          cpuNum: 8,
          memorySize: 16 * 1024 ** 3,
          diskSize: 100 * 1024 ** 3,
          ipAllocationMode: "Dhcp",
        }),
      }),
    );
    expect(result.current.service).toMatchObject({
      status: "deployed",
      instanceUuid: "instance-zlr",
    });
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("refreshes the page query without creating an action", async () => {
    const refreshedService = createService({
      status: "deployed",
      instanceUuid: "instance-zlr",
      healthStatus: "Healthy",
    });
    refetch.mockResolvedValue({
      data: {
        platformService: refreshedService,
      },
    });

    const { result } = renderHook(() => useZlrPlatformService(), {
      wrapper,
    });

    await act(async () => {
      await result.current.refreshService();
    });

    expect(refetch).toHaveBeenCalledTimes(1);
    expect(doAction).not.toHaveBeenCalled();
    expect(result.current.service).toMatchObject(refreshedService);
  });

  it("checks health through the standard action and refreshes page data on finish", async () => {
    const deployedService = createService({
      status: "deployed",
      instanceUuid: "instance-zlr",
      healthStatus: "Unknown",
    });
    const healthyService = createService({
      status: "deployed",
      instanceUuid: "instance-zlr",
      healthStatus: "Healthy",
    });
    vi.mocked(useQuery).mockReturnValue({
      data: {
        platformService: deployedService,
      },
      loading: false,
      refetch,
    } as never);
    doAction.mockImplementation((options) =>
      resolveActionOnWebhook(options, "action-health"),
    );
    refetch.mockResolvedValue({
      data: {
        platformService: healthyService,
      },
    });

    const { result } = renderHook(() => useZlrPlatformService(), {
      wrapper,
    });

    await act(async () => {
      await result.current.checkHealth();
    });

    expect(doAction).toHaveBeenCalledWith(
      expect.objectContaining({
        mutation: CHECK_PLATFORM_SERVICE_HEALTH,
        payload: {
          serviceType: "ZLR",
          instanceUuid: "instance-zlr",
        },
        name: "Check Health",
        type: "PlatformService",
      }),
    );
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(result.current.service?.healthStatus).toBe("Healthy");
  });
});
