// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import zsvZhCnMessages from "@zstack/i18n/zstack/zsv/locale/zh-CN.json";
import React from "react";
import { createIntl, RawIntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

const hookMocks = vi.hoisted(() => ({
  cleanupExpiredUploadFileHandles: vi.fn(async () => 0),
  getUploadFileHandle: vi.fn(async () => null),
  goingOn: vi.fn((options?: { onResumeStarted?: () => void }) => options),
  goingOnWithFile: vi.fn(async () => true),
  notifyUploadOperationLogRefresh: vi.fn(),
  queryUploadFileReadPermission: vi.fn(async () => false),
  refreshUploadSessions: vi.fn(),
  removeUploadFileHandle: vi.fn(async () => {}),
  removeUploadSession: vi.fn(),
  resumeWithOperationLog: vi.fn(),
  requestUploadFileReadPermission: vi.fn(async () => true),
  sessions: [
    {
      fileName: "openEuler.raw",
      fileSize: 100,
      hash: "hash-1",
      lastModified: 1,
      lastOpDate: "2026-05-27T10:00:00.000Z",
      longJobUuid: "job-1",
      offset: 25,
      pauseReason: "USER",
      resumable: true,
      status: "WAITING_FOR_FILE",
      uploadType: "image",
    },
  ] as Array<{
    fileName: string;
    fileSize: number;
    hash: string;
    lastModified: number;
    lastOpDate: string;
    longJobUuid: string;
    offset: number;
    pauseReason?: string | null;
    resumable: boolean;
    status: string;
    uploadType: string;
  }>,
}));

vi.mock("@zstack/design", () => ({
  Button: ({
    children,
    onClick,
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button onClick={onClick} type="button" {...props}>
      {children}
    </button>
  ),
  InfoPopover: ({
    content,
    trigger,
  }: {
    content: React.ReactNode;
    trigger: React.ReactNode;
  }) => (
    <div>
      {trigger}
      {content}
    </div>
  ),
}));

vi.mock("@zstack/icon", () => ({
  Icon: () => <span data-testid="upload-icon" />,
}));

vi.mock("@zstack/utils", () => ({
  cn: (...classes: Array<string | false | undefined>) =>
    classes.filter(Boolean).join(" "),
}));

vi.mock("@zstack/zsphere-components", () => ({
  openZsvUploadConfirmModal: vi.fn(),
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  cleanupExpiredUploadFileHandles: hookMocks.cleanupExpiredUploadFileHandles,
  getUploadFileHandle: hookMocks.getUploadFileHandle,
  notifyUploadOperationLogRefresh: hookMocks.notifyUploadOperationLogRefresh,
  queryUploadFileReadPermission: hookMocks.queryUploadFileReadPermission,
  removeUploadFileHandle: hookMocks.removeUploadFileHandle,
  requestUploadFileReadPermission: hookMocks.requestUploadFileReadPermission,
  useResume: () => (operationLog: unknown) => {
    hookMocks.resumeWithOperationLog(operationLog);
    return {
      goingOn: hookMocks.goingOn,
      goingOnWithFile: hookMocks.goingOnWithFile,
    };
  },
  useResumableUploadSessions: () => ({
    refreshUploadSessions: hookMocks.refreshUploadSessions,
    removeUploadSession: hookMocks.removeUploadSession,
    sessions: hookMocks.sessions,
  }),
}));

vi.mock("@zstack/zsphere-utils", () => ({
  formatBytesToSize: (value: number) => `${value} B`,
}));

vi.mock("react-router", () => ({
  useNavigate: () => vi.fn(),
}));

import UploadResumeEntry from "./upload-resume-entry";

const renderUploadResumeEntry = () => {
  const intl = createIntl({ locale: "zh-CN", messages: zsvZhCnMessages });

  return render(
    <RawIntlProvider value={intl}>
      <UploadResumeEntry />
    </RawIntlProvider>,
  );
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  hookMocks.cleanupExpiredUploadFileHandles.mockResolvedValue(0);
  hookMocks.getUploadFileHandle.mockResolvedValue(null);
  hookMocks.goingOnWithFile.mockResolvedValue(true);
  hookMocks.notifyUploadOperationLogRefresh.mockReset();
  hookMocks.queryUploadFileReadPermission.mockResolvedValue(false);
  hookMocks.removeUploadFileHandle.mockResolvedValue(undefined as void);
  hookMocks.requestUploadFileReadPermission.mockResolvedValue(true);
  Reflect.deleteProperty(window, "requestIdleCallback");
  hookMocks.sessions = [
    {
      fileName: "openEuler.raw",
      fileSize: 100,
      hash: "hash-1",
      lastModified: 1,
      lastOpDate: "2026-05-27T10:00:00.000Z",
      longJobUuid: "job-1",
      offset: 25,
      pauseReason: "USER",
      resumable: true,
      status: "WAITING_FOR_FILE",
      uploadType: "image",
    },
  ];
});

describe("UploadResumeEntry", () => {
  it("schedules expired IndexedDB handle cleanup as an idle task on mount", async () => {
    const idleCallbacks: IdleRequestCallback[] = [];
    const requestIdleCallbackMock = vi.fn((callback: IdleRequestCallback) => {
      idleCallbacks.push(callback);
      return idleCallbacks.length;
    });
    Object.defineProperty(window, "requestIdleCallback", {
      configurable: true,
      value: requestIdleCallbackMock,
    });

    renderUploadResumeEntry();

    expect(requestIdleCallbackMock).toHaveBeenCalledWith(expect.any(Function), {
      timeout: 5 * 1000,
    });
    expect(hookMocks.cleanupExpiredUploadFileHandles).not.toHaveBeenCalled();

    await act(async () => {
      idleCallbacks[0]?.({
        didTimeout: false,
        timeRemaining: () => 50,
      });
      await Promise.resolve();
    });

    expect(hookMocks.cleanupExpiredUploadFileHandles).toHaveBeenCalledTimes(1);
  });

  it("refreshes resumable sessions after choosing to continue without removing the session eagerly", async () => {
    renderUploadResumeEntry();

    await act(async () => {
      fireEvent.click(screen.getByText("选择文件继续"));
    });

    expect(hookMocks.goingOn).toHaveBeenCalledTimes(1);
    expect(hookMocks.refreshUploadSessions).not.toHaveBeenCalled();
    const [{ onResumeStarted }] = hookMocks.goingOn.mock.calls[0];
    onResumeStarted?.();
    expect(hookMocks.refreshUploadSessions).toHaveBeenCalledTimes(1);
    expect(hookMocks.removeUploadSession).not.toHaveBeenCalled();
  });

  it("continues a page-refresh upload session through a synthetic operation log", async () => {
    renderUploadResumeEntry();

    await act(async () => {
      fireEvent.click(screen.getByText("选择文件继续"));
    });

    expect(hookMocks.resumeWithOperationLog).toHaveBeenCalledWith(
      expect.objectContaining({
        actionId: "job-1",
        name: "openEuler.raw",
        uploadSession: expect.objectContaining({
          hash: "hash-1",
          longJobUuid: "job-1",
          status: "WAITING_FOR_FILE",
        }),
        longjobs: [
          expect.objectContaining({
            jobName: "APIAddImageMsg",
            longJobUuid: "job-1",
          }),
        ],
      }),
    );
    expect(hookMocks.goingOn).toHaveBeenCalledTimes(1);
  });

  it("uses the cached file handle when the user chooses to continue", async () => {
    const file = new File(["content"], "openEuler.raw", {
      lastModified: 1,
    });
    Object.defineProperty(file, "size", { value: 100 });
    const handle = {
      getFile: vi.fn(async () => file),
    };
    hookMocks.getUploadFileHandle.mockResolvedValue({
      handle,
      hash: "hash-1",
      fileName: "openEuler.raw",
      fileSize: 100,
      lastModified: 1,
      savedAt: Date.now(),
    });
    hookMocks.sessions = [
      {
        fileName: "openEuler.raw",
        fileSize: 100,
        hash: "hash-1",
        lastModified: 1,
        lastOpDate: "2026-05-27T10:00:00.000Z",
        longJobUuid: "job-1",
        offset: 25,
        pauseReason: null,
        resumable: true,
        status: "WAITING_FOR_FILE",
        uploadType: "image",
      },
    ];

    renderUploadResumeEntry();

    await waitFor(() => {
      expect(hookMocks.getUploadFileHandle).toHaveBeenCalledWith("hash-1");
    });

    await act(async () => {
      fireEvent.click(screen.getByText("选择文件继续"));
    });

    expect(hookMocks.requestUploadFileReadPermission).toHaveBeenCalledWith(
      handle,
    );
    expect(hookMocks.goingOnWithFile).toHaveBeenCalledWith(file, {
      silentMismatch: false,
    });
    expect(hookMocks.resumeWithOperationLog).toHaveBeenCalledWith(
      expect.objectContaining({
        actionId: "job-1",
        uploadSession: expect.objectContaining({
          pauseReason: null,
        }),
      }),
    );
    expect(hookMocks.goingOn).not.toHaveBeenCalled();
    expect(hookMocks.notifyUploadOperationLogRefresh).toHaveBeenCalledTimes(1);
    expect(hookMocks.refreshUploadSessions).toHaveBeenCalledTimes(1);
  });

  it("auto continues a resumable session when the stored file handle is readable", async () => {
    const idleCallbacks: IdleRequestCallback[] = [];
    const requestIdleCallbackMock = vi.fn((callback: IdleRequestCallback) => {
      idleCallbacks.push(callback);
      return idleCallbacks.length;
    });
    Object.defineProperty(window, "requestIdleCallback", {
      configurable: true,
      value: requestIdleCallbackMock,
    });
    const file = new File(["content"], "openEuler.raw", {
      lastModified: 1,
    });
    Object.defineProperty(file, "size", { value: 100 });
    const handle = {
      getFile: vi.fn(async () => file),
    };
    hookMocks.getUploadFileHandle.mockResolvedValue({
      handle,
      hash: "hash-1",
      fileName: "openEuler.raw",
      fileSize: 100,
      lastModified: 1,
      savedAt: Date.now(),
    });
    hookMocks.queryUploadFileReadPermission.mockResolvedValue(true);
    hookMocks.sessions = [
      {
        fileName: "openEuler.raw",
        fileSize: 100,
        hash: "hash-1",
        lastModified: 1,
        lastOpDate: "2026-05-27T10:00:00.000Z",
        longJobUuid: "job-1",
        offset: 25,
        pauseReason: null,
        resumable: true,
        status: "WAITING_FOR_FILE",
        uploadType: "image",
      },
    ];

    renderUploadResumeEntry();

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(requestIdleCallbackMock).toHaveBeenCalledWith(expect.any(Function), {
      timeout: 5 * 1000,
    });
    expect(hookMocks.goingOnWithFile).not.toHaveBeenCalled();

    await act(async () => {
      idleCallbacks[1]?.({
        didTimeout: false,
        timeRemaining: () => 50,
      });
      await Promise.resolve();
    });

    expect(hookMocks.getUploadFileHandle).toHaveBeenCalledWith("hash-1");
    expect(hookMocks.goingOnWithFile).not.toHaveBeenCalled();
    expect(idleCallbacks.length).toBe(3);

    await act(async () => {
      idleCallbacks[2]?.({
        didTimeout: false,
        timeRemaining: () => 50,
      });
      await Promise.resolve();
    });

    expect(hookMocks.goingOnWithFile).toHaveBeenCalledWith(file, {
      silentMismatch: false,
    });
    expect(hookMocks.requestUploadFileReadPermission).not.toHaveBeenCalled();
    expect(hookMocks.goingOn).not.toHaveBeenCalled();
    expect(hookMocks.notifyUploadOperationLogRefresh).toHaveBeenCalledTimes(1);
    expect(hookMocks.refreshUploadSessions).toHaveBeenCalledTimes(1);
    expect(hookMocks.resumeWithOperationLog).toHaveBeenCalledWith(
      expect.objectContaining({
        actionId: "job-1",
        uploadSession: expect.objectContaining({
          pauseReason: null,
        }),
      }),
    );
  });

  it("auto continues only one resumable upload session at a time", async () => {
    const idleCallbacks: IdleRequestCallback[] = [];
    const requestIdleCallbackMock = vi.fn((callback: IdleRequestCallback) => {
      idleCallbacks.push(callback);
      return idleCallbacks.length;
    });
    Object.defineProperty(window, "requestIdleCallback", {
      configurable: true,
      value: requestIdleCallbackMock,
    });
    const firstFile = new File(["content"], "openEuler.raw", {
      lastModified: 1,
    });
    Object.defineProperty(firstFile, "size", { value: 100 });
    const secondFile = new File(["content"], "kylin.raw", {
      lastModified: 2,
    });
    Object.defineProperty(secondFile, "size", { value: 200 });
    hookMocks.getUploadFileHandle.mockImplementation(async (hash: string) => {
      const isFirst = hash === "hash-1";
      return {
        handle: {
          getFile: vi.fn(async () => (isFirst ? firstFile : secondFile)),
        },
        hash,
        fileName: isFirst ? "openEuler.raw" : "kylin.raw",
        fileSize: isFirst ? 100 : 200,
        lastModified: isFirst ? 1 : 2,
        savedAt: Date.now(),
      };
    });
    hookMocks.queryUploadFileReadPermission.mockResolvedValue(true);
    hookMocks.sessions = [
      {
        fileName: "openEuler.raw",
        fileSize: 100,
        hash: "hash-1",
        lastModified: 1,
        lastOpDate: "2026-05-27T10:00:00.000Z",
        longJobUuid: "job-1",
        offset: 25,
        pauseReason: null,
        resumable: true,
        status: "WAITING_FOR_FILE",
        uploadType: "image",
      },
      {
        fileName: "kylin.raw",
        fileSize: 200,
        hash: "hash-2",
        lastModified: 2,
        lastOpDate: "2026-05-27T09:00:00.000Z",
        longJobUuid: "job-2",
        offset: 50,
        pauseReason: null,
        resumable: true,
        status: "WAITING_FOR_FILE",
        uploadType: "image",
      },
    ];

    renderUploadResumeEntry();

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(requestIdleCallbackMock).toHaveBeenCalledTimes(3);

    await act(async () => {
      for (const idleCallback of idleCallbacks.slice(1, 3)) {
        idleCallback({
          didTimeout: false,
          timeRemaining: () => 50,
        });
      }
      await Promise.resolve();
    });

    expect(idleCallbacks.length).toBe(4);

    await act(async () => {
      idleCallbacks[3]?.({
        didTimeout: false,
        timeRemaining: () => 50,
      });
      await Promise.resolve();
    });

    expect(hookMocks.goingOnWithFile).toHaveBeenCalledTimes(1);
    expect(hookMocks.goingOnWithFile).toHaveBeenCalledWith(firstFile, {
      silentMismatch: false,
    });
  });

  it("does not auto continue a user-paused session even when the stored file handle is readable", async () => {
    const file = new File(["content"], "openEuler.raw", {
      lastModified: 1,
    });
    Object.defineProperty(file, "size", { value: 100 });
    hookMocks.getUploadFileHandle.mockResolvedValue({
      handle: {
        getFile: vi.fn(async () => file),
      },
      hash: "hash-1",
      fileName: "openEuler.raw",
      fileSize: 100,
      lastModified: 1,
      savedAt: Date.now(),
    });
    hookMocks.queryUploadFileReadPermission.mockResolvedValue(true);

    renderUploadResumeEntry();

    await waitFor(() => {
      expect(hookMocks.getUploadFileHandle).toHaveBeenCalledWith("hash-1");
    });

    expect(hookMocks.goingOn).not.toHaveBeenCalled();
    expect(hookMocks.goingOnWithFile).not.toHaveBeenCalled();
    expect(hookMocks.refreshUploadSessions).not.toHaveBeenCalled();
  });

  it("falls back to manual file selection when the cached handle permission is denied", async () => {
    const file = new File(["content"], "openEuler.raw", {
      lastModified: 1,
    });
    Object.defineProperty(file, "size", { value: 100 });
    hookMocks.getUploadFileHandle.mockResolvedValue({
      handle: {
        getFile: vi.fn(async () => file),
      },
      hash: "hash-1",
      fileName: "openEuler.raw",
      fileSize: 100,
      lastModified: 1,
      savedAt: Date.now(),
    });
    hookMocks.sessions = [
      {
        fileName: "openEuler.raw",
        fileSize: 100,
        hash: "hash-1",
        lastModified: 1,
        lastOpDate: "2026-05-27T10:00:00.000Z",
        longJobUuid: "job-1",
        offset: 25,
        pauseReason: null,
        resumable: true,
        status: "WAITING_FOR_FILE",
        uploadType: "image",
      },
    ];
    hookMocks.requestUploadFileReadPermission.mockResolvedValue(false);

    renderUploadResumeEntry();

    await waitFor(() => {
      expect(hookMocks.getUploadFileHandle).toHaveBeenCalledWith("hash-1");
    });

    await act(async () => {
      fireEvent.click(screen.getByText("选择文件继续"));
    });

    expect(hookMocks.requestUploadFileReadPermission).toHaveBeenCalled();
    expect(hookMocks.goingOn).toHaveBeenCalledTimes(1);
    expect(hookMocks.goingOnWithFile).not.toHaveBeenCalled();
    expect(hookMocks.refreshUploadSessions).not.toHaveBeenCalled();
    const [{ onResumeStarted }] = hookMocks.goingOn.mock.calls[0];
    onResumeStarted?.();
    expect(hookMocks.refreshUploadSessions).toHaveBeenCalledTimes(1);
  });

  it("removes the stored file handle when the readable file no longer matches the session", async () => {
    const file = new File(["content"], "another.raw", {
      lastModified: 1,
    });
    Object.defineProperty(file, "size", { value: 100 });
    hookMocks.getUploadFileHandle.mockResolvedValue({
      handle: {
        getFile: vi.fn(async () => file),
      },
      hash: "hash-1",
      fileName: "openEuler.raw",
      fileSize: 100,
      lastModified: 1,
      savedAt: Date.now(),
    });
    hookMocks.queryUploadFileReadPermission.mockResolvedValue(true);
    hookMocks.sessions = [
      {
        fileName: "openEuler.raw",
        fileSize: 100,
        hash: "hash-1",
        lastModified: 1,
        lastOpDate: "2026-05-27T10:00:00.000Z",
        longJobUuid: "job-1",
        offset: 25,
        pauseReason: null,
        resumable: true,
        status: "WAITING_FOR_FILE",
        uploadType: "image",
      },
    ];

    renderUploadResumeEntry();

    await waitFor(() => {
      expect(hookMocks.removeUploadFileHandle).toHaveBeenCalledWith("hash-1");
    });

    expect(hookMocks.goingOnWithFile).not.toHaveBeenCalled();
  });

  it("only prefetches handles after receiving resumable sessions and does not auto continue without read permission", async () => {
    hookMocks.sessions = [
      {
        fileName: "openEuler.raw",
        fileSize: 100,
        hash: "hash-1",
        lastModified: 1,
        lastOpDate: "2026-05-27T10:00:00.000Z",
        longJobUuid: "job-1",
        offset: 25,
        pauseReason: null,
        resumable: true,
        status: "WAITING_FOR_FILE",
        uploadType: "image",
      },
    ];

    renderUploadResumeEntry();

    await waitFor(() => {
      expect(hookMocks.getUploadFileHandle).toHaveBeenCalledWith("hash-1");
    });

    expect(hookMocks.goingOn).not.toHaveBeenCalled();
    expect(hookMocks.goingOnWithFile).not.toHaveBeenCalled();
    expect(hookMocks.refreshUploadSessions).not.toHaveBeenCalled();
  });
});
