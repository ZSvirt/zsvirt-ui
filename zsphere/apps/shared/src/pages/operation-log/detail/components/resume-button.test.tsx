import { act, fireEvent, render, screen } from "@testing-library/react";
import { OperationLongjobStatus } from "@zstack/zsphere-types";
import type { OperationLog } from "@zstack/zsphere-types/graphql";
import React from "react";
import { IntlProvider } from "react-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

const pause = vi.fn();
const goingOn = vi.fn();
const getFile = vi.fn();
const refreshUploadSessions = vi.fn();
const getUploadSession = vi.fn();

vi.mock("@zstack/design", () => ({
  Button: ({
    children,
    onClick,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
  }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
  Tooltip: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock("@zstack/icon", () => ({
  Icon: () => null,
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: () => vi.fn(),
}));

vi.mock("../../action/upload-action-guards", () => ({
  isUploadAutoRetryingStatus: () => false,
  UPLOAD_AUTO_RETRY_STATUSES: [],
}));

vi.mock("../../action/validators", () => ({
  getAllLongjobs: (operationLog: OperationLog) => operationLog.longjobs,
}));

vi.mock("../../upload-session-context", () => ({
  useOperationLogUploadSessions: () => ({
    getUploadSession,
    refreshUploadSessions,
  }),
}));

vi.mock("../../use-zsv-resume", () => ({
  useZsvResume: () => () => ({ del: vi.fn(), getFile, goingOn, pause }),
}));

import { ResumeButton } from "./resume-button";

const createUploadOperationLog = (jobName = "APIAddImageMsg") =>
  ({
    longjobs: [
      {
        data: JSON.stringify({ url: "upload://openEuler.raw" }),
        jobName,
        longJobUuid: "job-1",
        state: OperationLongjobStatus.RUNNING,
      },
    ],
    operationTasks: [
      {
        operationApis: [
          {
            resp: JSON.stringify({
              jobData: JSON.stringify({ url: "upload://openEuler.raw" }),
            }),
          },
        ],
      },
    ],
  }) as OperationLog;

const renderResumeButton = (
  longJobState: OperationLongjobStatus = OperationLongjobStatus.RUNNING,
  jobName = "APIAddImageMsg",
) =>
  render(
    <IntlProvider
      locale="zh-CN"
      messages={{
        "operation.cancel": "取消",
        "operation.goingOn": "继续",
        "operation.pause": "暂停",
      }}
    >
      <ResumeButton
        complete={false}
        operationLog={createUploadOperationLog(jobName)}
        longJobState={longJobState}
        refreshOperationLog={vi.fn()}
        setLongJobState={vi.fn()}
      />
    </IntlProvider>,
  );

describe("ResumeButton", () => {
  beforeEach(() => {
    pause.mockReset();
    goingOn.mockReset();
    getFile.mockReset();
    refreshUploadSessions.mockReset();
    getUploadSession.mockReset();
    getFile.mockReturnValue({ pause: vi.fn() });
    getUploadSession.mockReturnValue({
      longJobUuid: "job-1",
      status: "UPLOADING",
      resumable: true,
    });
  });

  it("keeps showing pause until the pause confirmation has completed", () => {
    let onPaused: (() => void) | undefined;
    pause.mockImplementation((options?: { onPaused?: () => void }) => {
      onPaused = options?.onPaused;
    });

    renderResumeButton();

    fireEvent.click(screen.getByText("暂停"));

    expect(pause).toHaveBeenCalledTimes(1);
    expect(screen.getByText("暂停")).toBeTruthy();
    expect(screen.queryByText("继续")).toBeNull();

    act(() => {
      onPaused?.();
    });

    expect(screen.getByText("继续")).toBeTruthy();
  });

  it("shows continue when the long job is suspended even if upload session is still uploading", () => {
    renderResumeButton(OperationLongjobStatus.SUSPENDED);

    expect(screen.queryByText("暂停")).toBeNull();
    expect(screen.getByText("继续")).toBeTruthy();
  });

  it("keeps VDDK cancellation available without pause or continue after the local file is lost", () => {
    getFile.mockReset();
    getUploadSession.mockReset();

    renderResumeButton(
      OperationLongjobStatus.RUNNING,
      "APIUploadSoftwarePackageToVmMsg",
    );

    expect(screen.getByText("取消")).toBeTruthy();
    expect(screen.queryByText("暂停")).toBeNull();
    expect(screen.queryByText("继续")).toBeNull();
    expect(screen.queryByText("选择文件继续")).toBeNull();
  });

  it("does not offer pause while the VDDK FileUpload remains in memory", () => {
    getUploadSession.mockReset();

    renderResumeButton(
      OperationLongjobStatus.RUNNING,
      "APIUploadSoftwarePackageToVmMsg",
    );

    expect(screen.getByText("取消")).toBeTruthy();
    expect(screen.queryByText("暂停")).toBeNull();
  });
});
