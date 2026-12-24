import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { usePlatformServiceVmStop } from "../../components/use-platform-service-vm-stop";
import DisasterRecoveryServicePage from "../index";
import { useZlrPlatformService } from "../use-zlr-platform-service";

vi.mock("@zstack/zsphere-components", () => ({ Header: { List: () => null } }));
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogWeakP1: ({
    visible,
    onConfirm,
  }: {
    visible: boolean;
    onConfirm: () => void;
  }) =>
    visible ? (
      <button type="button" onClick={onConfirm}>
        确认关机
      </button>
    ) : null,
}));
vi.mock("../../components/platform-service-overview-layout", () => ({
  PlatformServiceOverviewLayout: ({
    onUndeploy,
    onShutdown,
  }: {
    onUndeploy: () => void;
    onShutdown: () => void;
  }) => (
    <>
      <button type="button" onClick={onUndeploy}>
        卸载服务
      </button>
      <button type="button" onClick={onShutdown}>
        关机
      </button>
    </>
  ),
}));
vi.mock("../../components/use-platform-service-vm-config", () => ({
  usePlatformServiceVmConfig: () => ({
    consoleVm: { uuid: "vm-zlr", state: "Running" },
    refreshVmConfig: vi.fn(),
    vmConfig: null,
  }),
}));
vi.mock("../../components/use-platform-service-vm-console", () => ({
  usePlatformServiceVmConsole: () => vi.fn(),
}));
vi.mock("../../components/use-platform-service-vm-power-refresh", () => ({
  usePlatformServiceVmPowerRefresh: () => ({
    displayState: "Running",
    startPowerRefresh: vi.fn(),
  }),
}));
vi.mock("../../components/use-platform-service-vm-start", () => ({
  usePlatformServiceVmStart: () => vi.fn(),
}));
vi.mock("../../components/use-platform-service-vm-stop", () => ({
  usePlatformServiceVmStop: vi.fn(),
}));
vi.mock("../use-zlr-platform-service", () => ({
  useZlrPlatformService: vi.fn(),
}));
vi.mock("../zlr-uninstall-dialog", () => ({
  ZlrUninstallDialog: ({
    stage,
    taskCount,
    onConfirm,
  }: {
    stage: string;
    taskCount: number;
    onConfirm: () => void;
  }) => (
    <div>
      <span data-testid="uninstall-stage">{stage}</span>
      <span data-testid="replication-task-count">{taskCount}</span>
      {stage === "confirm" ? (
        <button type="button" onClick={onConfirm}>
          确认卸载
        </button>
      ) : null}
    </div>
  ),
}));
vi.mock("../zlr-shutdown-precheck-dialog", () => ({
  ZlrShutdownPrecheckDialog: ({
    stage,
    onRetry,
  }: {
    stage: string;
    onRetry: () => void;
  }) => (
    <div>
      <span data-testid="shutdown-precheck-stage">{stage}</span>
      {stage === "check-failed" ? (
        <button type="button" onClick={onRetry}>
          重试关机检查
        </button>
      ) : null}
    </div>
  ),
}));

describe("ZLR service action flow", () => {
  const getUninstallPrecheck = vi.fn();
  const undeployService = vi.fn();
  const stopServiceVm = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    undeployService.mockImplementation(() => Promise.resolve());
    vi.mocked(usePlatformServiceVmStop).mockReturnValue(stopServiceVm);
    vi.mocked(useZlrPlatformService).mockReturnValue({
      service: {
        serviceType: "ZLR",
        name: "ZLR Service",
        description: "Disaster recovery",
        status: "deployed",
        healthStatus: "Healthy",
        entryPath: "/zlr",
        overviewPath: "/zlr",
        instanceUuid: "instance-zlr",
      },
      loading: false,
      checkHealth: vi.fn(),
      getUninstallPrecheck,
      undeployService,
      refreshService: vi.fn(),
      uploadPackage: vi.fn(),
      deployService: vi.fn(),
    });
  });

  function renderPage() {
    render(
      <IntlProvider locale="zh-CN" messages={{}}>
        <DisasterRecoveryServicePage />
      </IntlProvider>,
    );
  }

  it("shows the replication task count and does not undeploy when blocked", async () => {
    getUninstallPrecheck.mockResolvedValue({
      canShutdown: true,
      hasReplicationTasks: true,
      replicationTaskCount: 3,
    });
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "卸载服务" }));
    await waitFor(() =>
      expect(screen.getByTestId("uninstall-stage").textContent).toBe("blocked"),
    );
    expect(screen.getByTestId("replication-task-count").textContent).toBe("3");
    expect(undeployService).not.toHaveBeenCalled();
  });

  it("undeploys only after a clear precheck and confirmation", async () => {
    getUninstallPrecheck.mockResolvedValue({
      canShutdown: true,
      hasReplicationTasks: false,
      replicationTaskCount: 0,
    });
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "卸载服务" }));
    await waitFor(() =>
      expect(screen.getByTestId("uninstall-stage").textContent).toBe("confirm"),
    );
    expect(undeployService).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "确认卸载" }));
    await waitFor(() => expect(undeployService).toHaveBeenCalledTimes(1));
  });

  it.each([
    {
      reason: "running replication tasks",
      hasReplicationTasks: true,
      replicationTaskCount: 3,
    },
    {
      reason: "a running business operation",
      hasReplicationTasks: false,
      replicationTaskCount: 0,
    },
  ])(
    "blocks shutdown when canShutdown is false due to $reason",
    async (precheck) => {
      getUninstallPrecheck.mockResolvedValue({
        canShutdown: false,
        hasReplicationTasks: precheck.hasReplicationTasks,
        replicationTaskCount: precheck.replicationTaskCount,
      });
      renderPage();

      fireEvent.click(screen.getByRole("button", { name: "关机" }));
      await waitFor(() =>
        expect(screen.getByTestId("shutdown-precheck-stage").textContent).toBe(
          "blocked",
        ),
      );
      expect(screen.queryByRole("button", { name: "确认关机" })).toBeNull();
      expect(stopServiceVm).not.toHaveBeenCalled();
    },
  );

  it("allows shutdown when replication tasks are paused and canShutdown is true", async () => {
    getUninstallPrecheck.mockResolvedValue({
      canShutdown: true,
      hasReplicationTasks: true,
      replicationTaskCount: 3,
    });
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "关机" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "确认关机" })).toBeTruthy(),
    );
    fireEvent.click(screen.getByRole("button", { name: "确认关机" }));
    expect(stopServiceVm).toHaveBeenCalledTimes(1);
  });

  it("opens shutdown confirmation only after a clear precheck", async () => {
    getUninstallPrecheck.mockResolvedValue({
      canShutdown: true,
      hasReplicationTasks: false,
      replicationTaskCount: 0,
    });
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "关机" }));
    expect(screen.queryByRole("button", { name: "确认关机" })).toBeNull();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "确认关机" })).toBeTruthy(),
    );
    expect(stopServiceVm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "确认关机" }));
    expect(stopServiceVm).toHaveBeenCalledTimes(1);
  });

  it("does not open shutdown confirmation after a failed precheck and allows retry", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    getUninstallPrecheck
      .mockRejectedValueOnce(new Error("precheck failed"))
      .mockResolvedValueOnce({
        canShutdown: true,
        hasReplicationTasks: false,
        replicationTaskCount: 0,
      });
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "关机" }));
    await waitFor(() =>
      expect(screen.getByTestId("shutdown-precheck-stage").textContent).toBe(
        "check-failed",
      ),
    );
    expect(screen.queryByRole("button", { name: "确认关机" })).toBeNull();
    expect(stopServiceVm).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "重试关机检查" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "确认关机" })).toBeTruthy(),
    );
    expect(getUninstallPrecheck).toHaveBeenCalledTimes(2);
    consoleError.mockRestore();
  });
});
