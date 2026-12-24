import { act, cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { VddkUploadStatus } from "../types";

interface OverviewProps {
  uploadingVddk: boolean;
  vddkUploadFailed: boolean;
  uploadVddkDisabled: boolean;
  onUploadVddk: () => void;
}

const mocks = vi.hoisted(() => ({
  fetchFreshVddkUploadStatus:
    vi.fn<() => Promise<VddkUploadStatus | undefined>>(),
  serverStatus: "NOT_UPLOADED" as VddkUploadStatus,
  initialStatus: "NOT_UPLOADED" as VddkUploadStatus,
  vddkUploaded: false,
  onActionFinish: undefined as
    | ((
        type: string,
        currentWindow: boolean,
        result: { actionId: string },
      ) => void)
    | undefined,
  fetchPackage: vi.fn(),
  fetchServiceInfo: vi.fn(),
  overviewView: vi.fn((_props: OverviewProps) => null),
  setSearchParams: vi.fn(),
  setTab: vi.fn(),
}));

const searchParams = new URLSearchParams();

vi.mock("@apollo/client", () => ({
  gql: (parts: TemplateStringsArray) => parts.join(""),
  useLazyQuery: () => [mocks.fetchPackage, { data: undefined }],
}));

vi.mock("@zstack/zsphere-components", () => ({
  Tabs2: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TabPane2: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  useSetTab: () => ({ setTab: mocks.setTab }),
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  useActionSubscribe: ({
    onFinish,
  }: {
    onFinish: typeof mocks.onActionFinish;
  }) => {
    mocks.onActionFinish = onFinish;
  },
}));

vi.mock("antd", () => ({
  Modal: { warning: vi.fn() },
}));

vi.mock("react-router", () => ({
  useSearchParams: () => [searchParams, mocks.setSearchParams],
}));

vi.mock("../action", () => ({
  UninstallModal: () => null,
  UpgradeModal: () => null,
  UploadVddkDialog: ({ visible }: { visible: boolean }) =>
    visible ? <div data-testid="upload-vddk-dialog" /> : null,
}));

vi.mock("../components", () => ({
  OverviewView: mocks.overviewView,
}));

vi.mock("../gateway-vm/list", () => ({
  default: () => null,
}));

vi.mock("../hooks", () => ({
  useMigrationServiceInfo: () => {
    const [status, setStatus] = React.useState(mocks.initialStatus);
    const fetchFreshVddkUploadStatus = React.useCallback(async () => {
      const nextStatus = await mocks.fetchFreshVddkUploadStatus();
      if (nextStatus) {
        setStatus(nextStatus);
      }
      return nextStatus;
    }, []);
    return {
      serviceInfo: {
        vddkUploaded: mocks.vddkUploaded,
        vddkUploadStatus: status,
      },
      upgradeTasks: [],
      hasRunningTask: false,
      loading: false,
      fetchServiceInfo: mocks.fetchServiceInfo,
      fetchFreshVddkUploadStatus,
      startUpgradePolling: vi.fn(),
    };
  },
}));

import MigrationOverview from ".";
import { useVddkUploadLifecycle } from "../vddk/upload/lifecycle-store";

const renderOverview = () =>
  render(
    <IntlProvider locale="en-US" onError={vi.fn()}>
      <MigrationOverview />
    </IntlProvider>,
  );

const getLatestOverviewProps = () =>
  mocks.overviewView.mock.calls.at(-1)?.[0] as OverviewProps;

describe("MigrationOverview VDDK upload recovery", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mocks.initialStatus = "NOT_UPLOADED";
    Array.from(searchParams.keys()).forEach((key) => searchParams.delete(key));
    mocks.serverStatus = "NOT_UPLOADED";
    mocks.vddkUploaded = false;
    mocks.fetchFreshVddkUploadStatus.mockReset();
    mocks.fetchFreshVddkUploadStatus.mockImplementation(
      async () => mocks.serverStatus,
    );
    mocks.fetchPackage.mockReset();
    mocks.fetchServiceInfo.mockReset();
    mocks.overviewView.mockClear();
    mocks.setSearchParams.mockReset();
    mocks.setTab.mockReset();
    useVddkUploadLifecycle.getState().clearCurrent();
  });

  afterEach(() => {
    cleanup();
    useVddkUploadLifecycle.getState().clearCurrent();
    vi.useRealTimers();
  });

  it("restores an active upload after route remount and clears it when cancellation is observed", async () => {
    mocks.serverStatus = "UPLOADING";
    const lifecycle = useVddkUploadLifecycle.getState();
    const attemptId = lifecycle.beginAttempt();
    lifecycle.markInitializing(attemptId);
    lifecycle.markInitialized(attemptId, "action-vddk");

    let firstRoute!: ReturnType<typeof renderOverview>;
    await act(async () => {
      firstRoute = renderOverview();
    });
    expect(getLatestOverviewProps()).toMatchObject({
      uploadingVddk: true,
      uploadVddkDisabled: true,
    });
    expect(mocks.fetchFreshVddkUploadStatus).toHaveBeenCalled();

    firstRoute.unmount();
    expect(useVddkUploadLifecycle.getState()).toMatchObject({
      phase: "uploading",
      attemptId,
      actionId: "action-vddk",
    });

    mocks.serverStatus = "NOT_UPLOADED";
    await act(async () => {
      renderOverview();
    });
    expect(useVddkUploadLifecycle.getState().phase).toBe("idle");
    expect(getLatestOverviewProps()).toMatchObject({
      uploadingVddk: false,
      uploadVddkDisabled: false,
    });
  });

  it("shows a terminal transfer failure while the server job is still settling", async () => {
    mocks.serverStatus = "UPLOADING";
    const lifecycle = useVddkUploadLifecycle.getState();
    const attemptId = lifecycle.beginAttempt();
    lifecycle.markInitialized(attemptId, "action-vddk");
    await act(async () => {
      renderOverview();
    });

    await act(async () => {
      lifecycle.markTransferFailed(attemptId);
      lifecycle.markActionFinished("action-vddk");
    });
    expect(getLatestOverviewProps()).toMatchObject({
      uploadingVddk: false,
      vddkUploadFailed: true,
      uploadVddkDisabled: true,
    });

    mocks.serverStatus = "NOT_UPLOADED";
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(getLatestOverviewProps()).toMatchObject({
      vddkUploadFailed: false,
      uploadVddkDisabled: false,
    });
  });

  it.each([
    ["UPLOADED", false],
    ["NOT_UPLOADED", true],
  ] as const)(
    "uses confirmed %s to decide whether to report a late transfer error",
    async (serverStatus, shouldReportError) => {
      mocks.serverStatus = "UPLOADING";
      const lifecycle = useVddkUploadLifecycle.getState();
      const attemptId = lifecycle.beginAttempt();
      lifecycle.markInitialized(attemptId, "action-vddk");
      await act(async () => {
        renderOverview();
      });

      mocks.serverStatus = serverStatus;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
      });
      let reportError: boolean | undefined;
      act(() => {
        reportError = lifecycle.markTransferFailed(attemptId);
      });

      expect(reportError).toBe(shouldReportError);
      expect(getLatestOverviewProps()).toMatchObject({
        uploadingVddk: false,
        vddkUploadFailed: false,
        uploadVddkDisabled: false,
      });
    },
  );

  it("opens the upload dialog after a fresh not-uploaded status", async () => {
    await act(async () => {
      renderOverview();
    });

    act(() => {
      getLatestOverviewProps().onUploadVddk();
    });

    expect(screen.getByTestId("upload-vddk-dialog")).toBeTruthy();
    expect(mocks.fetchFreshVddkUploadStatus).toHaveBeenCalled();
  });

  it("recovers uploading after a page refresh without any local attempt, even when a package already exists", async () => {
    mocks.initialStatus = "UNAVAILABLE";
    mocks.serverStatus = "UPLOADING";
    mocks.vddkUploaded = true;
    await act(async () => {
      renderOverview();
    });
    expect(useVddkUploadLifecycle.getState().phase).toBe("idle");
    expect(getLatestOverviewProps()).toMatchObject({
      uploadingVddk: true,
      uploadVddkDisabled: true,
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000 + 5000);
    });
    expect(getLatestOverviewProps().uploadingVddk).toBe(true);
    mocks.serverStatus = "UPLOADED";
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(getLatestOverviewProps()).toMatchObject({
      uploadingVddk: false,
      uploadVddkDisabled: false,
    });
    const settledCalls = mocks.fetchFreshVddkUploadStatus.mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(mocks.fetchFreshVddkUploadStatus).toHaveBeenCalledTimes(
      settledCalls,
    );
  });

  it("keeps an unavailable status blocked and retries until the server confirms a terminal status", async () => {
    mocks.initialStatus = "UNAVAILABLE";
    mocks.serverStatus = "UNAVAILABLE";
    await act(async () => {
      renderOverview();
    });
    expect(getLatestOverviewProps()).toMatchObject({
      uploadingVddk: false,
      uploadVddkDisabled: true,
    });
    act(() => {
      getLatestOverviewProps().onUploadVddk();
    });
    expect(screen.queryByTestId("upload-vddk-dialog")).toBeNull();
    mocks.serverStatus = "NOT_UPLOADED";
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(getLatestOverviewProps().uploadVddkDisabled).toBe(false);
  });

  it.each(["preparing", "initializing"])(
    "does not reconcile an uncreated job during %s",
    async (phase) => {
      const lifecycle = useVddkUploadLifecycle.getState();
      const attempt = lifecycle.beginAttempt();
      if (phase === "initializing") {
        lifecycle.markInitializing(attempt);
      }
      await act(async () => {
        renderOverview();
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(15000);
      });
      expect(mocks.fetchFreshVddkUploadStatus).not.toHaveBeenCalled();
      expect(useVddkUploadLifecycle.getState().phase).toBe(phase);
      expect(getLatestOverviewProps().uploadVddkDisabled).toBe(true);
      mocks.serverStatus = "UPLOADING";
      await act(async () => {
        lifecycle.markInitialized(attempt, "new-action");
      });
      expect(mocks.fetchFreshVddkUploadStatus).toHaveBeenCalled();
      expect(useVddkUploadLifecycle.getState().phase).toBe("uploading");
    },
  );

  it("does not release a newer local attempt when an older status response arrives", async () => {
    let resolveOld!: (status: VddkUploadStatus) => void;
    mocks.fetchFreshVddkUploadStatus.mockReturnValue(
      new Promise((resolve) => {
        resolveOld = resolve;
      }),
    );
    const lifecycle = useVddkUploadLifecycle.getState();
    const oldAttempt = lifecycle.beginAttempt();
    lifecycle.markInitialized(oldAttempt, "old-action");
    renderOverview();
    let newAttempt = 0;
    act(() => {
      newAttempt = lifecycle.beginAttempt();
    });
    await act(async () => {
      resolveOld("NOT_UPLOADED");
    });
    expect(useVddkUploadLifecycle.getState()).toMatchObject({
      phase: "preparing",
      attemptId: newAttempt,
    });
    expect(getLatestOverviewProps().uploadVddkDisabled).toBe(true);
  });

  it("only refreshes on completion and keeps uploading while the server still reports a running job", async () => {
    mocks.serverStatus = "UPLOADING";
    const lifecycle = useVddkUploadLifecycle.getState();
    const attempt = lifecycle.beginAttempt();
    lifecycle.markInitialized(attempt, "action-vddk");
    await act(async () => {
      renderOverview();
    });
    const beforeFinish = mocks.fetchFreshVddkUploadStatus.mock.calls.length;
    await act(async () => {
      mocks.onActionFinish?.("MigrationService", true, {
        actionId: "action-vddk",
      });
    });
    expect(mocks.fetchFreshVddkUploadStatus.mock.calls.length).toBeGreaterThan(
      beforeFinish,
    );
    expect(getLatestOverviewProps().uploadVddkDisabled).toBe(true);
    expect(useVddkUploadLifecycle.getState().phase).toBe("verifying");
    mocks.serverStatus = "NOT_UPLOADED";
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(useVddkUploadLifecycle.getState().phase).toBe("idle");
    expect(getLatestOverviewProps().uploadVddkDisabled).toBe(false);
  });

  it("refreshes on focus and stops polling when the page is unmounted", async () => {
    mocks.initialStatus = "UNAVAILABLE";
    mocks.serverStatus = "UPLOADING";
    let page!: ReturnType<typeof renderOverview>;
    await act(async () => {
      page = renderOverview();
    });
    const beforeFocus = mocks.fetchFreshVddkUploadStatus.mock.calls.length;
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(mocks.fetchFreshVddkUploadStatus.mock.calls.length).toBeGreaterThan(
      beforeFocus,
    );
    page.unmount();
    const beforeUnmount = mocks.fetchFreshVddkUploadStatus.mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(mocks.fetchFreshVddkUploadStatus).toHaveBeenCalledTimes(
      beforeUnmount,
    );
  });

  it("keeps one status request in flight when a query takes longer than the poll interval", async () => {
    mocks.initialStatus = "UPLOADING";
    let resolve!: (status: VddkUploadStatus) => void;
    mocks.fetchFreshVddkUploadStatus.mockReturnValue(
      new Promise((done) => {
        resolve = done;
      }),
    );
    renderOverview();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(mocks.fetchFreshVddkUploadStatus).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolve("NOT_UPLOADED");
    });
    expect(getLatestOverviewProps().uploadVddkDisabled).toBe(false);
  });
});
