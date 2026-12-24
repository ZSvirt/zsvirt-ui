import {
  act,
  fireEvent,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import React from "react";
import { createIntl, RawIntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

interface StoredUploadFileHandleMock {
  fileName: string;
  fileSize: number;
  handle: {
    getFile: () => Promise<File>;
  };
  hash: string;
  lastModified: number;
  savedAt: number;
}

const hookMocks = vi.hoisted(() => {
  const fileUploadInstances: Array<{
    args: unknown[];
    launch: ReturnType<typeof vi.fn>;
  }> = [];
  const FileUpload = vi.fn(function (...args: unknown[]) {
    const instance = {
      args,
      launch: vi.fn(),
    };
    fileUploadInstances.push(instance);
    return instance;
  });

  return {
    FileUpload,
    fileUploadInstances,
    getUploadAutoResumeConfig: vi.fn(() => ({})),
    getUploadTargetTime: vi.fn(async () => 60),
    platformState: {
      fileResume: {},
      migrationServicePackageResume: {},
      platformServicePackageResume: {},
      setFileResume: vi.fn(),
      setMigrationServicePackageResume: vi.fn(),
      setPlatformServicePackageResume: vi.fn(),
      setStoragePackageResume: vi.fn(),
      storagePackageResume: {},
    },
    getUploadFileHandle: vi.fn(
      async (): Promise<StoredUploadFileHandleMock | null> => null,
    ),
    notifyUploadOperationLogRefresh: vi.fn(),
    removeUploadFileHandle: vi.fn(async () => {}),
    requestUploadFileReadPermission: vi.fn(async () => true),
    simpleHash: vi.fn(async () => "fresh-hash"),
  };
});


vi.mock("@zstack/zsphere-platform-store", () => ({
  usePlatformStore: () => hookMocks.platformState,
}));

vi.mock("../use-upload-target-time", () => ({
  default: () => hookMocks.getUploadTargetTime,
}));

vi.mock("../use-upload-auto-resume", () => ({
  UPLOAD_OPERATION_LOG_RESUME_REFRESH_DELAY: 1500,
  default: () => hookMocks.getUploadAutoResumeConfig,
  notifyUploadOperationLogRefresh: hookMocks.notifyUploadOperationLogRefresh,
}));

vi.mock("../use-upload-file-handle", () => ({
  getUploadFileHandle: hookMocks.getUploadFileHandle,
  removeUploadFileHandle: hookMocks.removeUploadFileHandle,
  requestUploadFileReadPermission: hookMocks.requestUploadFileReadPermission,
}));

vi.mock("@zstack/zsphere-utils", () => ({
  FileUpload: hookMocks.FileUpload,
  simpleHash: hookMocks.simpleHash,
}));

import {
  getUploadResumeHashCandidates,
  getUploadTypeFromJobName,
  isUploadResumeSupported,
  isSameUploadSessionFile,
  openUploadConfirmModal,
  resolveUploadResumeCheck,
  default as useResume,
  type OpenUploadConfirmModal,
} from ".";


afterEach(() => {
  document.body.innerHTML = "";
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  hookMocks.fileUploadInstances.length = 0;
  hookMocks.platformState.fileResume = {};
  hookMocks.platformState.storagePackageResume = {};
  hookMocks.platformState.migrationServicePackageResume = {};
  hookMocks.platformState.platformServicePackageResume = {};
  hookMocks.getUploadFileHandle.mockResolvedValue(null);
  hookMocks.requestUploadFileReadPermission.mockResolvedValue(true);
});

describe("getUploadTypeFromJobName", () => {
  it("maps real backend upload job names to frontend upload types", () => {
    expect(getUploadTypeFromJobName("APIAddImageMsg")).toBe("image");
    expect(getUploadTypeFromJobName("APIUploadSoftwarePackageMsg")).toBe(
      "storagePackage",
    );
    expect(
      getUploadTypeFromJobName("APIUploadSoftwarePackageToBackupStorageMsg"),
    ).toBe("migrationServicePackage");
    expect(
      getUploadTypeFromJobName("APIUploadAndExecuteSoftwareUpgradePackageMsg"),
    ).toBe("migrationServicePackage");
    expect(getUploadTypeFromJobName("APIUploadSoftwarePackageToVmMsg")).toBe(
      "migrationServicePackage",
    );
    expect(getUploadTypeFromJobName("APIUploadPlatformServicePackageMsg")).toBe(
      "platformServicePackage",
    );
  });

  it("falls back to image for unknown job names", () => {
    expect(getUploadTypeFromJobName("APINonUploadMsg")).toBe("image");
  });

  it("disables resume for platform service package jobs", () => {
    expect(isUploadResumeSupported("APIUploadPlatformServicePackageMsg")).toBe(
      false,
    );
    expect(isUploadResumeSupported("APIUploadSoftwarePackageMsg")).toBe(true);
  });
});

describe("resume upload file matching", () => {
  const createFile = (options?: { lastModified?: number; name?: string }) =>
    new File(["same-content"], options?.name || "openEuler.raw", {
      lastModified: options?.lastModified ?? 1779857396248,
      type: "application/octet-stream",
    });

  it("treats the selected file as the same resumable file when metadata matches", () => {
    const file = createFile();

    expect(
      isSameUploadSessionFile(
        {
          artifactUuid: "artifact-1",
          fileName: file.name,
          fileSize: file.size,
          hash: "stored-hash",
          lastModified: file.lastModified,
          longJobUuid: "job-1",
          offset: 1024,
          status: "UPLOADING",
          uploadUrl: "http://example.com/upload",
        },
        file,
      ),
    ).toBe(true);
  });

  it("does not trust a same-name file when size or modified time changed", () => {
    const file = createFile();

    expect(
      isSameUploadSessionFile(
        {
          artifactUuid: "artifact-1",
          fileName: file.name,
          fileSize: file.size + 1,
          hash: "stored-hash",
          lastModified: file.lastModified,
          longJobUuid: "job-1",
          offset: 1024,
          status: "UPLOADING",
          uploadUrl: "http://example.com/upload",
        },
        file,
      ),
    ).toBe(false);
    expect(
      isSameUploadSessionFile(
        {
          artifactUuid: "artifact-1",
          fileName: file.name,
          fileSize: file.size,
          hash: "stored-hash",
          lastModified: file.lastModified + 1,
          longJobUuid: "job-1",
          offset: 1024,
          status: "UPLOADING",
          uploadUrl: "http://example.com/upload",
        },
        file,
      ),
    ).toBe(false);
  });

  it("tries the stored session hash before the freshly calculated hash for the same file", () => {
    const file = createFile();

    expect(
      getUploadResumeHashCandidates(
        "fresh-hash",
        {
          artifactUuid: "artifact-1",
          fileName: file.name,
          fileSize: file.size,
          hash: "stored-hash",
          lastModified: file.lastModified,
          longJobUuid: "job-1",
          offset: 1024,
          status: "UPLOADING",
          uploadUrl: "http://example.com/upload",
        },
        file,
      ),
    ).toEqual(["stored-hash", "fresh-hash"]);
  });

  it("does not use the stored DB offset when hashcheck cannot verify the long job", async () => {
    const file = createFile();
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        json: async () => ({
          longJobUuid: "another-job",
          offset: 2048,
          imageUploadUrl: "http://example.com/server-upload",
          imageUuid: "server-image",
        }),
      })),
    );

    await expect(
      resolveUploadResumeCheck({
        config: {
          hashCheckPath: (hash: string) => `/api/uploadhashcheck/${hash}`,
          resumeStateKey: "fileResume",
          uploadUrlKey: "imageUploadUrl",
          uuidKey: "imageUuid",
        } as never,
        file,
        jobId: "job-1",
        selectedHash: "fresh-hash",
        uploadSession: {
          artifactUuid: "artifact-1",
          fileName: file.name,
          fileSize: file.size,
          hash: "stored-hash",
          lastModified: file.lastModified,
          longJobUuid: "job-1",
          offset: 1024,
          status: "UPLOADING",
          uploadUrl: "http://example.com/db-upload",
        },
      }),
    ).resolves.toBeUndefined();
  });

  it("prefers the upload-session offset facade when the selected hash matches the stored session hash", async () => {
    const file = createFile();
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        longJobUuid: "job-1",
        hash: "stored-hash",
        offset: 3072,
        uploadUrl: "http://example.com/session-upload",
        artifactUuid: "image-session",
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      resolveUploadResumeCheck({
        config: {
          hashCheckPath: (hash: string) => `/api/uploadhashcheck/${hash}`,
          resumeStateKey: "fileResume",
          uploadUrlKey: "imageUploadUrl",
          uuidKey: "imageUuid",
        } as never,
        file,
        jobId: "job-1",
        selectedHash: "stored-hash",
        uploadSession: {
          artifactUuid: "artifact-1",
          fileName: file.name,
          fileSize: file.size,
          hash: "stored-hash",
          lastModified: file.lastModified,
          longJobUuid: "job-1",
          offset: 1024,
          status: "UPLOADING",
          uploadUrl: "http://example.com/db-upload",
        },
      }),
    ).resolves.toEqual({
      hash: "stored-hash",
      next: 3072,
      uploadUrl: "http://example.com/session-upload",
      uuid: "image-session",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/upload-sessions/job-1/offset",
      expect.any(Object),
    );
  });
});


describe("useResume goingOn", () => {
  const createTestOpenConfirmModal = () => {
    const openConfirmModal: OpenUploadConfirmModal = ({
      title,
      content,
      onOk,
      zIndex,
    }) => {
      const modal = document.createElement("div");
      modal.setAttribute("data-testid", "upload-confirm-modal");
      if (zIndex !== undefined) {
        modal.setAttribute("data-z-index", String(zIndex));
      }
      modal.textContent = `${title ?? ""}${content ?? ""}`;

      const okButton = document.createElement("button");
      okButton.setAttribute("data-testid", "upload-confirm-ok");
      okButton.type = "button";
      okButton.textContent = "确定";
      okButton.addEventListener("click", () => {
        onOk?.();
      });
      modal.appendChild(okButton);
      document.body.appendChild(modal);

      return {
        destroy: vi.fn(() => {
          modal.remove();
        }),
      };
    };

    return vi.fn(openConfirmModal);
  };

  const renderUseResume = () => {
    const intl = createIntl({
      locale: "zh-CN",
      messages: {},
    });
    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(RawIntlProvider, { value: intl }, children);
    const openConfirmModal = createTestOpenConfirmModal();

    return renderHook(() => useResume({ openConfirmModal }), { wrapper });
  };

  const operationLog = {
    longjobs: [
      {
        jobName: "APIAddImageMsg",
        longJobUuid: "job-1",
      },
    ],
  };

  it("only destroys an in-memory VDDK upload when it is canceled", () => {
    const fileUpload = {
      destroy: vi.fn(),
      getRealUuid: vi.fn(() => "job-vddk"),
    };
    hookMocks.platformState.migrationServicePackageResume = {
      "job-vddk": fileUpload,
    };
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderUseResume();

    const controls = result.current({
      longjobs: [
        {
          jobName: "APIUploadSoftwarePackageToVmMsg",
          longJobUuid: "job-vddk",
        },
      ],
    } as never);

    act(() => {
      controls.pause();
      controls.goingOn();
      controls.del();
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(hookMocks.removeUploadFileHandle).not.toHaveBeenCalled();
    expect(fileUpload.destroy).toHaveBeenCalledTimes(1);
    expect(
      hookMocks.platformState.setMigrationServicePackageResume,
    ).toHaveBeenCalledWith({});
  });

  it("continues an in-memory upload from the BFF offset facade", async () => {
    const fileUpload = {
      getFileHash: vi.fn(async () => "hash-1"),
      resume: vi.fn(),
      setTargetUploadTime: vi.fn(),
    };
    hookMocks.platformState.fileResume = {
      "job-1": fileUpload,
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ longJobUuid: "job-1", offset: 4096 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ longJobUuid: "job-1", offset: 4096 }),
      });
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderUseResume();

    act(() => {
      result.current(operationLog as never).goingOn();
    });

    await waitFor(() => {
      expect(fileUpload.resume).toHaveBeenCalledWith(4096);
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/upload-sessions/job-1/offset",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/resumelongjob/job-1",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "/api/upload-sessions/job-1",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({
          status: "UPLOADING",
          retryStatus: "UPLOADING",
          offset: 4096,
        }),
      }),
    );
    expect(fileUpload.setTargetUploadTime).toHaveBeenCalledWith(60);
    expect(hookMocks.notifyUploadOperationLogRefresh).toHaveBeenCalledWith(
      1500,
    );
  });

  it("notifies callers after pausing an in-memory upload", async () => {
    const onPaused = vi.fn();
    const fileUpload = {
      getRealUuid: vi.fn(() => "job-1"),
      pause: vi.fn(),
    };
    hookMocks.platformState.fileResume = {
      "job-1": fileUpload,
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ longJobUuid: "job-1", status: "PAUSED" }),
    });
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderUseResume();

    act(() => {
      result.current(operationLog as never).pause({
        onPaused,
      });
    });

    fireEvent.click(await screen.findByTestId("upload-confirm-ok"));

    expect(onPaused).toHaveBeenCalledTimes(1);
    expect(fileUpload.pause).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("persists PAUSED directly when pausing without an in-memory upload", async () => {
    const onPaused = vi.fn();
    hookMocks.platformState.fileResume = {};
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ longJobUuid: "job-1", status: "PAUSED" }),
    });
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderUseResume();

    act(() => {
      result.current(operationLog as never).pause({
        onPaused,
      });
    });

    fireEvent.click(await screen.findByTestId("upload-confirm-ok"));

    await waitFor(() => {
      expect(onPaused).toHaveBeenCalledTimes(1);
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/upload-sessions/job-1",
      expect.objectContaining({
        body: JSON.stringify({
          status: "PAUSED",
        }),
        method: "PATCH",
      }),
    );
  });

  it("prompts to reselect the file when an in-memory upload file is no longer readable", async () => {
    class UnreadableFileReader {
      error = new Error("Local file is unavailable");
      onabort: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onload: (() => void) | null = null;
      result: ArrayBuffer | null = null;

      readAsArrayBuffer() {
        this.onerror?.();
      }
    }
    vi.stubGlobal(
      "FileReader",
      UnreadableFileReader as unknown as typeof FileReader,
    );
    const fileUpload = {
      file: new File(["content"], "openEuler.raw", {
        lastModified: 1779857396248,
      }),
      getFileHash: vi.fn(async () => "hash-1"),
      resume: vi.fn(),
      setTargetUploadTime: vi.fn(),
    };
    hookMocks.platformState.fileResume = {
      "job-1": fileUpload,
    };
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ longJobUuid: "job-1", offset: 4096 }),
    });
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderUseResume();

    act(() => {
      result.current(operationLog as never).goingOn();
    });

    await waitFor(() => {
      expect(screen.getByTestId("upload-confirm-modal").textContent).toContain(
        "本地文件不可用，请重新选择文件后继续上传",
      );
    });
    expect(fileUpload.resume).not.toHaveBeenCalled();
    expect(fileUpload.setTargetUploadTime).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalledWith(
      "/api/resumelongjob/job-1",
      expect.any(Object),
    );
    expect(fetchMock).not.toHaveBeenCalledWith(
      "/api/upload-sessions/job-1",
      expect.objectContaining({ method: "PATCH" }),
    );
  });

  it("falls back to hashcheck when the BFF offset facade is unavailable", async () => {
    const fileUpload = {
      getFileHash: vi.fn(async () => "hash-1"),
      resume: vi.fn(),
      setTargetUploadTime: vi.fn(),
    };
    hookMocks.platformState.fileResume = {
      "job-1": fileUpload,
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ longJobUuid: "job-1", offset: 8192 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ longJobUuid: "job-1", offset: 8192 }),
      });
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderUseResume();

    act(() => {
      result.current(operationLog as never).goingOn();
    });

    await waitFor(() => {
      expect(fileUpload.resume).toHaveBeenCalledWith(8192);
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/upload-sessions/job-1/offset",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/uploadhashcheck/hash-1",
      expect.any(Object),
    );
  });

  it("selects the same local file after page refresh and creates a resumed FileUpload", async () => {
    const file = new File(["same-content"], "openEuler.raw", {
      lastModified: 1779857396248,
      type: "application/octet-stream",
    });
    hookMocks.simpleHash.mockResolvedValueOnce("stored-hash");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          artifactUuid: "image-session",
          hash: "stored-hash",
          longJobUuid: "job-1",
          offset: 3072,
          uploadUrl: "http://example.com/session-upload",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          longJobUuid: "job-1",
          status: "UPLOADING",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [],
      });
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderUseResume();

    act(() => {
      result
        .current({
          longjobs: [
            {
              jobName: "APIAddImageMsg",
              longJobUuid: "job-1",
            },
          ],
          uploadSession: {
            artifactUuid: "old-image",
            fileName: file.name,
            fileSize: file.size,
            hash: "stored-hash",
            lastModified: file.lastModified,
            longJobUuid: "job-1",
            offset: 1024,
            status: "RETRY_READY",
            uploadUrl: "http://example.com/old-upload",
          },
        } as never)
        .goingOn();
    });

    fireEvent.click(await screen.findByTestId("upload-confirm-ok"));
    await waitFor(() => {
      expect(document.querySelector("#jobId-job-1")).toBeTruthy();
    });
    const input = document.querySelector("#jobId-job-1") as HTMLInputElement;
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [file],
    });
    fireEvent.input(input);

    await waitFor(() => {
      expect(hookMocks.FileUpload).toHaveBeenCalledTimes(1);
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/upload-sessions/job-1/offset",
      expect.any(Object),
    );
    expect(fetchMock).not.toHaveBeenCalledWith(
      "/api/resumelongjob/job-1",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/upload-sessions",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining('"status":"UPLOADING"'),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/upload-sessions",
      expect.objectContaining({
        body: expect.stringContaining('"retryStatus":"UPLOADING"'),
      }),
    );
    expect(hookMocks.FileUpload).toHaveBeenCalledWith(
      file,
      "http://example.com/session-upload",
      "job-1",
      "image-session",
      3072,
      "image",
      undefined,
      expect.objectContaining({ targetUploadTime: 60 }),
    );
    expect(hookMocks.fileUploadInstances[0].launch).toHaveBeenCalledTimes(1);
    expect(hookMocks.notifyUploadOperationLogRefresh).toHaveBeenCalledWith(
      1500,
    );
    expect(hookMocks.platformState.setFileResume).toHaveBeenCalledWith(
      expect.objectContaining({
        "job-1": hookMocks.fileUploadInstances[0],
        "stored-hash": hookMocks.fileUploadInstances[0],
      }),
    );
  });

  it("uses a stored file handle before falling back to manual selection", async () => {
    const file = new File(["same-content"], "openEuler.raw", {
      lastModified: 1779857396248,
      type: "application/octet-stream",
    });
    const handle = {
      getFile: vi.fn(async () => file),
    };
    hookMocks.getUploadFileHandle.mockResolvedValueOnce({
      fileName: file.name,
      fileSize: file.size,
      handle,
      hash: "stored-hash",
      lastModified: file.lastModified,
      savedAt: Date.now(),
    });
    hookMocks.simpleHash.mockResolvedValueOnce("stored-hash");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          artifactUuid: "image-session",
          hash: "stored-hash",
          longJobUuid: "job-1",
          offset: 3072,
          uploadUrl: "http://example.com/session-upload",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          longJobUuid: "job-1",
          status: "UPLOADING",
        }),
      });
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderUseResume();

    act(() => {
      result
        .current({
          longjobs: [
            {
              jobName: "APIAddImageMsg",
              longJobUuid: "job-1",
            },
          ],
          uploadSession: {
            artifactUuid: "old-image",
            fileName: file.name,
            fileSize: file.size,
            hash: "stored-hash",
            lastModified: file.lastModified,
            longJobUuid: "job-1",
            offset: 1024,
            status: "RETRY_READY",
            uploadUrl: "http://example.com/old-upload",
          },
        } as never)
        .goingOn();
    });

    fireEvent.click(await screen.findByTestId("upload-confirm-ok"));

    await waitFor(() => {
      expect(hookMocks.FileUpload).toHaveBeenCalledTimes(1);
    });
    expect(hookMocks.getUploadFileHandle).toHaveBeenCalledWith("stored-hash");
    expect(hookMocks.requestUploadFileReadPermission).toHaveBeenCalledWith(
      handle,
    );
    expect(handle.getFile).toHaveBeenCalledTimes(1);
    expect(document.querySelector("#jobId-job-1")).toBeNull();
    expect(hookMocks.FileUpload).toHaveBeenCalledWith(
      file,
      "http://example.com/session-upload",
      "job-1",
      "image-session",
      3072,
      "image",
      undefined,
      expect.objectContaining({ targetUploadTime: 60 }),
    );
    expect(hookMocks.fileUploadInstances[0].launch).toHaveBeenCalledTimes(1);
    expect(hookMocks.notifyUploadOperationLogRefresh).toHaveBeenCalledWith(
      1500,
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/upload-sessions",
      expect.objectContaining({
        body: expect.stringContaining('"retryStatus":"UPLOADING"'),
      }),
    );
  });

  it("does not launch a resumed FileUpload when upload session registration fails", async () => {
    const file = new File(["same-content"], "openEuler.raw", {
      lastModified: 1779857396248,
      type: "application/octet-stream",
    });
    hookMocks.simpleHash.mockResolvedValueOnce("stored-hash");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          artifactUuid: "image-session",
          hash: "stored-hash",
          longJobUuid: "job-1",
          offset: 3072,
          uploadUrl: "http://example.com/session-upload",
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
      });
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderUseResume();

    act(() => {
      result
        .current({
          longjobs: [
            {
              jobName: "APIAddImageMsg",
              longJobUuid: "job-1",
            },
          ],
          uploadSession: {
            artifactUuid: "old-image",
            fileName: file.name,
            fileSize: file.size,
            hash: "stored-hash",
            lastModified: file.lastModified,
            longJobUuid: "job-1",
            offset: 1024,
            status: "RETRY_READY",
            uploadUrl: "http://example.com/old-upload",
          },
        } as never)
        .goingOn();
    });

    fireEvent.click(await screen.findByTestId("upload-confirm-ok"));
    await waitFor(() => {
      expect(document.querySelector("#jobId-job-1")).not.toBeNull();
    });
    const input = document.querySelector("#jobId-job-1") as HTMLInputElement;
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [file],
    });
    fireEvent.input(input);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/upload-sessions",
        expect.objectContaining({ method: "POST" }),
      );
    });

    expect(hookMocks.FileUpload).not.toHaveBeenCalled();
    expect(hookMocks.notifyUploadOperationLogRefresh).not.toHaveBeenCalled();
    expect(hookMocks.platformState.setFileResume).not.toHaveBeenCalled();
  });

  it("destroys an in-memory upload rebound to the current long job when canceling", () => {
    const fileUpload = {
      destroy: vi.fn(),
      getRealUuid: vi.fn(() => "new-job"),
    };
    hookMocks.platformState.fileResume = {
      "old-job": fileUpload,
      "hash-1": fileUpload,
    };
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ status: "CANCELED" }),
      })),
    );
    const { result } = renderUseResume();

    act(() => {
      result
        .current({
          longjobs: [
            {
              jobName: "APIAddImageMsg",
              longJobUuid: "new-job",
            },
          ],
          uploadSession: {
            hash: "hash-1",
            longJobUuid: "new-job",
            uploadType: "image",
          },
        } as never)
        .del();
    });

    expect(fileUpload.destroy).toHaveBeenCalledTimes(1);
    expect(hookMocks.removeUploadFileHandle).toHaveBeenCalledWith("hash-1");
    expect(hookMocks.platformState.setFileResume).toHaveBeenCalledWith({});
  });
});
