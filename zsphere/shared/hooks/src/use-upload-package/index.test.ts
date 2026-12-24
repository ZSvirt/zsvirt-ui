import { renderHook } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  vi,
} from "vitest";

const hookMocks = vi.hoisted(() => {
  const fileUploadInstances: Array<{
    args: unknown[];
    destroy: Mock<() => void>;
    launch: ReturnType<typeof vi.fn>;
    rebindUploadTarget: ReturnType<typeof vi.fn>;
    resume: ReturnType<typeof vi.fn>;
    setTargetUploadTime: ReturnType<typeof vi.fn>;
  }> = [];
  const FileUpload = vi.fn(function (...args: unknown[]) {
    const instance = {
      args,
      destroy: vi.fn(),
      launch: vi.fn(),
      rebindUploadTarget: vi.fn(),
      resume: vi.fn(),
      setTargetUploadTime: vi.fn(),
    };
    fileUploadInstances.push(instance);
    return instance;
  });

  return {
    FileUpload,
    alovaInstance: {
      Get: vi.fn(() => ({
        send: vi.fn(async () => ({ offset: 0 })),
      })),
    },
    doAction: vi.fn<
      (...args: unknown[]) => Promise<{
        data: { addPackage: { actionId?: string; jobResult: string } };
      }>
    >(async () => ({
      data: {
        addPackage: {
          jobResult: JSON.stringify({
            artifactUuid: "package-uuid",
            realUuid: "long-job-uuid",
            uploadUrl: "upload://package-target",
          }),
        },
      },
    })),
    fileUploadInstances,
    getUploadAutoResumeConfig: vi.fn(() => ({})),
    getUploadTargetTime: vi.fn(async () => 60),
    notifyUploadOperationLogRefresh: vi.fn(),
    platformState: {
      migrationServicePackageResume: {},
      platformServicePackageResume: {},
      setMigrationServicePackageResume: vi.fn(),
      setPlatformServicePackageResume: vi.fn(),
      setStoragePackageResume: vi.fn(),
      storagePackageResume: {},
    },
    simpleHash: vi.fn(async () => "package-hash"),
  };
});

vi.mock("@zstack/alova-instance", () => ({
  default: hookMocks.alovaInstance,
}));

vi.mock("@zstack/zsphere-platform-store", () => ({
  usePlatformStore: () => hookMocks.platformState,
}));

vi.mock("@zstack/zsphere-utils", () => ({
  FileUpload: hookMocks.FileUpload,
  simpleHash: hookMocks.simpleHash,
}));

vi.mock("../use-action", () => ({
  default: () => hookMocks.doAction,
}));

vi.mock("../use-upload-auto-resume", () => ({
  UPLOAD_OPERATION_LOG_RESUME_REFRESH_DELAY: 1500,
  default: () => hookMocks.getUploadAutoResumeConfig,
  notifyUploadOperationLogRefresh: hookMocks.notifyUploadOperationLogRefresh,
}));

vi.mock("../use-upload-target-time", () => ({
  default: () => hookMocks.getUploadTargetTime,
}));

import useUploadPackage, { type UseUploadPackageConfig } from ".";

beforeEach(() => {
  const state = hookMocks.platformState;
  const storePairs = [
    ["migrationServicePackageResume", "setMigrationServicePackageResume"],
    ["platformServicePackageResume", "setPlatformServicePackageResume"],
    ["storagePackageResume", "setStoragePackageResume"],
  ] as const;
  for (const [storeKey, setterKey] of storePairs) {
    state[setterKey].mockImplementation(
      (
        value:
          | Record<string, unknown>
          | ((previous: Record<string, unknown>) => Record<string, unknown>),
      ) => {
        state[storeKey] =
          typeof value === "function" ? value(state[storeKey]) : value;
      },
    );
  }
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  hookMocks.fileUploadInstances.length = 0;
  hookMocks.platformState.storagePackageResume = {};
  hookMocks.platformState.migrationServicePackageResume = {};
  hookMocks.platformState.platformServicePackageResume = {};
});

describe("useUploadPackage", () => {
  const createConfig = (
    overrides: Partial<UseUploadPackageConfig> = {},
  ): UseUploadPackageConfig => ({
    actionName: "upload package",
    buildPayload: () => ({}),
    hashCheckEndpoint: "/api/uploadStoragePackagehashcheck",
    jobName: "APIUploadSoftwarePackageMsg",
    mutation: {} as never,
    mutationResponseKey: "addPackage",
    uploadType: "storagePackage",
    ...overrides,
  });

  const renderUseUploadPackage = (
    overrides: Partial<UseUploadPackageConfig> = {},
  ) => renderHook(() => useUploadPackage(createConfig(overrides)));

  it("passes resource type through URL uploads so action completion can refetch resources", async () => {
    const { result } = renderUseUploadPackage({
      resourceType: "MigrationService",
      uploadType: "migrationServicePackage",
      jobName: "APIUploadSoftwarePackageToBackupStorageMsg",
      hashCheckEndpoint: "/api/uploadMigrationServicePackagehashcheck",
    });

    await result.current.submitHandle(
      {
        uploadMethod: "url",
        url: "http://example.com/package.tar.gz",
      },
      null,
    );

    expect(hookMocks.doAction).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "MigrationService",
      }),
    );
    expect(hookMocks.simpleHash).not.toHaveBeenCalled();
    expect(hookMocks.FileUpload).not.toHaveBeenCalled();
  });

  it("resumes a suspended migration package long job from hashcheck target", async () => {
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    hookMocks.alovaInstance.Get.mockReturnValueOnce({
      send: vi.fn(async () => ({
        longJobUuid: "migration-job-1",
        longJobState: "SUSPENDED",
        offset: 1024,
        softwarePackageUuid: "migration-package-1",
        softwarePackageUploadUrl: "http://example.com/migration-upload",
      })),
    });
    const fetchMock = vi.fn(async (url: string) => ({
      ok: true,
      json: async () =>
        url.includes("/api/upload-sessions")
          ? { longJobUuid: "migration-job-1", status: "UPLOADING" }
          : {},
    }));
    vi.stubGlobal("fetch", fetchMock);
    const file = new File(["package"], "migration.tar.gz");
    const { result } = renderUseUploadPackage({
      actionName: "upload migration package",
      hashCheckEndpoint: "/api/uploadMigrationServicePackagehashcheck",
      jobName: "APIUploadSoftwarePackageToBackupStorageMsg",
      resourceType: "MigrationService",
      uploadType: "migrationServicePackage",
    });

    await result.current.submitHandle({ uploadMethod: "local" }, file);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/resumelongjob/migration-job-1",
      expect.objectContaining({
        headers: {
          "x-session-id": "session-1",
        },
      }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/upload-sessions",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining('"resourceType":"MigrationService"'),
      }),
    );
    expect(hookMocks.FileUpload).toHaveBeenCalledWith(
      file,
      "http://example.com/migration-upload",
      "migration-job-1",
      "migration-package-1",
      1024,
      "migrationServicePackage",
      undefined,
      expect.objectContaining({ targetUploadTime: 60 }),
    );
    expect(hookMocks.fileUploadInstances[0].launch).toHaveBeenCalledTimes(1);
    expect(hookMocks.notifyUploadOperationLogRefresh).toHaveBeenCalledWith(
      1500,
    );
    expect(hookMocks.platformState.migrationServicePackageResume).toEqual(
      expect.objectContaining({
        "migration-job-1": hookMocks.fileUploadInstances[0],
        "package-hash": hookMocks.fileUploadInstances[0],
      }),
    );
  });

  it("starts a new package upload when jobResult exposes target fields on the root object", async () => {
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ longJobUuid: "long-job-uuid" }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    hookMocks.doAction.mockResolvedValueOnce({
      data: {
        addPackage: {
          jobResult: JSON.stringify({
            realUuid: "long-job-uuid",
            softwarePackageUuid: "package-uuid",
            softwarePackageUploadUrl: "http://example.com/package-upload",
          }),
        },
      },
    });
    const file = new File(["package"], "upgrade.iso");
    const { result } = renderUseUploadPackage();

    await result.current.submitHandle({ uploadMethod: "local" }, file);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/upload-sessions",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining(
          '"uploadUrl":"http://example.com/package-upload"',
        ),
      }),
    );
    expect(hookMocks.FileUpload).toHaveBeenCalledWith(
      file,
      "http://example.com/package-upload",
      "long-job-uuid",
      "package-uuid",
      0,
      "storagePackage",
      undefined,
      expect.objectContaining({ targetUploadTime: 60 }),
    );
    expect(hookMocks.fileUploadInstances[0].launch).toHaveBeenCalledTimes(1);
    expect(hookMocks.notifyUploadOperationLogRefresh).toHaveBeenCalledWith(
      1500,
    );
  });

  it("starts platform service uploads without hashcheck or automatic resume", async () => {
    const onStart = vi.fn();
    const onComplete = vi.fn();
    const completeUpload = vi.fn(async () => {});
    const file = new File(["platform-package"], "zcenter.qcow2");
    const { result } = renderUseUploadPackage({
      actionName: "upload platform service package",
      uploadType: "platformServicePackage",
      jobName: "APIUploadPlatformServicePackageMsg",
      resourceType: "PlatformService",
      buildPayload: (formData, fileName, selectedFile) => ({
        fileName,
        fileSize: selectedFile?.size,
        serviceType: formData.serviceType,
        url: `upload://${fileName}`,
      }),
      buildResumeJobData: (payload) => ({
        artifactType: "Qcow2",
        hash: payload.hash,
        name: payload.fileName,
        serviceType: payload.serviceType,
        url: payload.url,
      }),
      registerSession: false,
      resumeEnabled: false,
      onStart,
      onComplete,
      completeUpload,
    });

    await result.current.submitHandle(
      { uploadMethod: "local", serviceType: "ZCenter" },
      file,
    );

    expect(hookMocks.alovaInstance.Get).not.toHaveBeenCalled();
    expect(hookMocks.doAction).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          fileName: "zcenter.qcow2",
          fileSize: file.size,
          hash: "package-hash",
          serviceType: "ZCenter",
          url: "upload://zcenter.qcow2",
        }),
        type: "PlatformService",
      }),
    );
    expect(hookMocks.getUploadAutoResumeConfig).not.toHaveBeenCalled();
    expect(onStart).toHaveBeenCalledWith(
      expect.objectContaining({
        artifactUuid: "package-uuid",
        file,
        hash: "package-hash",
        longJobUuid: "long-job-uuid",
      }),
    );
    expect(
      hookMocks.platformState.setPlatformServicePackageResume,
    ).not.toHaveBeenCalled();
    expect(hookMocks.fileUploadInstances[0].args[4]).toBe(0);
    expect(hookMocks.fileUploadInstances[0].resume).not.toHaveBeenCalled();
    expect(
      hookMocks.fileUploadInstances[0].rebindUploadTarget,
    ).not.toHaveBeenCalled();

    const workerConfig = hookMocks.fileUploadInstances[0].args[7] as {
      onComplete: (context: { upload: unknown }) => void;
    };
    workerConfig.onComplete({ upload: hookMocks.fileUploadInstances[0] });

    await vi.waitFor(() => {
      expect(completeUpload).toHaveBeenCalledTimes(1);
      expect(onComplete).toHaveBeenCalledTimes(1);
    });
  });

  it("keeps a memory-only upload available for current-session cancellation", async () => {
    hookMocks.doAction.mockResolvedValueOnce({
      data: {
        addPackage: {
          actionId: "action-vddk",
          jobResult: JSON.stringify({
            artifactUuid: "vddk-upload-task",
            realUuid: "vddk-long-job",
            uploadUrl: "http://example.com/vddk-upload",
          }),
        },
      },
    });
    const file = new File(["vddk-package"], "VMware-vix-disklib.tar.gz");
    const onStart = vi.fn();
    const { result } = renderUseUploadPackage({
      actionName: "upload VDDK",
      buildPayload: (_formData, fileName) => ({
        url: `upload://${fileName}`,
      }),
      jobName: "APIUploadSoftwarePackageToVmMsg",
      recovery: { mode: "memory" },
      resourceType: "MigrationService",
      onStart,
      uploadType: "migrationServicePackage",
    });

    await result.current.submitHandle({ uploadMethod: "local" }, file);

    expect(hookMocks.simpleHash).not.toHaveBeenCalled();
    expect(hookMocks.alovaInstance.Get).not.toHaveBeenCalled();
    expect(hookMocks.getUploadAutoResumeConfig).not.toHaveBeenCalled();
    expect(hookMocks.FileUpload).toHaveBeenCalledWith(
      file,
      "http://example.com/vddk-upload",
      "vddk-long-job",
      "vddk-upload-task",
      0,
      "migrationServicePackage",
      undefined,
      expect.objectContaining({ targetUploadTime: 60 }),
    );
    expect(hookMocks.platformState.migrationServicePackageResume).toEqual({
      "vddk-long-job": hookMocks.fileUploadInstances[0],
    });
    expect(
      hookMocks.platformState.setMigrationServicePackageResume.mock
        .invocationCallOrder[0],
    ).toBeLessThan(
      hookMocks.fileUploadInstances[0].launch.mock.invocationCallOrder[0],
    );
    expect(onStart).toHaveBeenCalledWith(
      expect.objectContaining({ actionId: "action-vddk" }),
    );

    const worker = hookMocks.fileUploadInstances[0].args[7] as {
      onComplete: (context: { upload: unknown }) => void;
    };
    worker.onComplete({ upload: hookMocks.fileUploadInstances[0] });
    expect(hookMocks.platformState.migrationServicePackageResume).toEqual({});
  });

  it.each([
    ["onRecoverableUploadError", { offset: 0, retryable: true, status: 504 }],
    [
      "onUnrecoverableUploadError",
      { offset: 0, retryable: false, status: 403 },
    ],
  ] as const)(
    "destroys and removes a failed memory-only upload on %s",
    async (callback, error) => {
      hookMocks.doAction.mockResolvedValueOnce({
        data: {
          addPackage: {
            actionId: "action-vddk",
            jobResult: JSON.stringify({
              artifactUuid: "vddk-upload-task",
              realUuid: "vddk-long-job",
              uploadUrl: "http://example.com/vddk-upload",
            }),
          },
        },
      });
      const file = new File(["vddk-package"], "VMware-vix-disklib.zip");
      const onUploadError = vi.fn();
      const { result } = renderUseUploadPackage({
        jobName: "APIUploadSoftwarePackageToVmMsg",
        onUploadError,
        recovery: { mode: "memory" },
        resourceType: "MigrationService",
        uploadType: "migrationServicePackage",
      });

      await result.current.submitHandle({ uploadMethod: "local" }, file);
      const upload = hookMocks.fileUploadInstances[0];
      const worker = upload.args[7] as Record<
        typeof callback,
        (context: { upload: unknown; error: typeof error }) => void
      >;
      worker[callback]({ upload, error });

      expect(upload.destroy).toHaveBeenCalledExactlyOnceWith();
      expect(hookMocks.platformState.migrationServicePackageResume).toEqual({});
      expect(upload.destroy.mock.invocationCallOrder[0]).toBeLessThan(
        onUploadError.mock.invocationCallOrder[0],
      );
      expect(onUploadError).toHaveBeenCalledExactlyOnceWith({
        artifactUuid: "vddk-upload-task",
        error,
        file,
        hash: "",
        longJobUuid: "vddk-long-job",
      });
    },
  );

  it("keeps both parallel memory uploads and correlates Action completion with each file", async () => {
    const files = [
      new File(["vddk-6"], "vddk-6.7.3.tar.gz"),
      new File(["vddk-8"], "vddk-8.0.3.tar.gz"),
    ];
    const makeResponse = (id: string) => ({
      data: {
        addPackage: {
          jobResult: JSON.stringify({
            artifactUuid: `artifact-${id}`,
            realUuid: `job-${id}`,
            uploadUrl: `http://example.com/upload-${id}`,
          }),
        },
      },
    });
    let resolveFirst!: (response: ReturnType<typeof makeResponse>) => void;
    hookMocks.doAction
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce(makeResponse("8"));
    const onActionFinish = vi.fn();
    const onComplete = vi.fn();
    const config: Partial<UseUploadPackageConfig> = {
      recovery: { mode: "memory" },
      uploadType: "migrationServicePackage",
      jobName: "APIUploadSoftwarePackageToVmMsg",
      onActionFinish,
      onComplete,
    };
    // Separate hook instances share the real store but retain separate render snapshots.
    const first = renderUseUploadPackage(config);
    const second = renderUseUploadPackage(config);
    const firstMetadata = { batchId: "batch-6" };
    const secondMetadata = { batchId: "batch-8" };
    const firstSubmit = first.result.current.submitHandle(
      firstMetadata,
      files[0],
    );
    const secondSubmit = second.result.current.submitHandle(
      secondMetadata,
      files[1],
    );
    await secondSubmit;
    resolveFirst(makeResponse("6"));
    await firstSubmit;

    const [upload8, upload6] = hookMocks.fileUploadInstances;
    expect(hookMocks.platformState.migrationServicePackageResume).toEqual({
      "job-8": upload8,
      "job-6": upload6,
    });
    expect(upload8.args.slice(0, 4)).toEqual([
      files[1],
      "http://example.com/upload-8",
      "job-8",
      "artifact-8",
    ]);
    expect(upload6.args.slice(0, 4)).toEqual([
      files[0],
      "http://example.com/upload-6",
      "job-6",
      "artifact-6",
    ]);
    expect(hookMocks.simpleHash).not.toHaveBeenCalled();
    expect(hookMocks.alovaInstance.Get).not.toHaveBeenCalled();
    expect(hookMocks.getUploadAutoResumeConfig).not.toHaveBeenCalled();
    expect(onActionFinish).not.toHaveBeenCalled();
    expect(hookMocks.doAction).toHaveBeenCalledWith(
      expect.objectContaining({
        forceRunCallback: true,
        onFinish: expect.any(Function),
      }),
    );

    const worker = upload8.args[7] as {
      onComplete: (context: { upload: unknown }) => void;
    };
    worker.onComplete({ upload: upload8 });
    await vi.waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    expect(onActionFinish).not.toHaveBeenCalled();

    type FinishResult = Parameters<
      NonNullable<UseUploadPackageConfig["onActionFinish"]>
    >[0];
    const callbacks = hookMocks.doAction.mock.calls as unknown as Array<
      [{ onFinish: (result: FinishResult) => void }]
    >;
    const success: FinishResult = {
      actionId: "action-8",
      total: 1,
      current: 1,
      success: 1,
      fail: 0,
      exception: 0,
      running: 0,
      suspended: 0,
    };
    const failure: FinishResult = {
      ...success,
      actionId: "action-6",
      success: 0,
      fail: 1,
    };
    callbacks[1][0].onFinish(success);
    callbacks[0][0].onFinish(failure);
    expect(onActionFinish).toHaveBeenNthCalledWith(
      1,
      success,
      files[1],
      secondMetadata,
    );
    expect(onActionFinish).toHaveBeenNthCalledWith(
      2,
      failure,
      files[0],
      firstMetadata,
    );
  });

  it("does not discard a successful parallel upload when the other initialization fails", async () => {
    const error = new Error("Management VM unavailable");
    hookMocks.doAction.mockRejectedValueOnce(error);
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const { result } = renderUseUploadPackage({
      recovery: { mode: "memory" },
      uploadType: "migrationServicePackage",
    });
    const outcomes = await Promise.allSettled([
      result.current.submitHandle({}, new File(["6"], "vddk6.tar.gz")),
      result.current.submitHandle({}, new File(["8"], "vddk8.tar.gz")),
    ]);
    expect(outcomes[0]).toEqual({ status: "rejected", reason: error });
    expect(outcomes[1].status).toBe("fulfilled");
    expect(hookMocks.fileUploadInstances).toHaveLength(1);
    expect(hookMocks.platformState.migrationServicePackageResume).toEqual({
      "long-job-uuid": hookMocks.fileUploadInstances[0],
    });
    consoleError.mockRestore();
  });

  it("reuses the hash upload process when a migration package job is recreated", async () => {
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    const existingProcess = {
      rebindUploadTarget: vi.fn(),
      resume: vi.fn(),
      setTargetUploadTime: vi.fn(),
    };
    hookMocks.platformState.migrationServicePackageResume = {
      "package-hash": existingProcess,
    };
    hookMocks.alovaInstance.Get.mockReturnValueOnce({
      send: vi.fn(async () => ({
        longJobUuid: "new-migration-job",
        offset: 2048,
        previousLongJobUuid: "old-migration-job",
        softwarePackageUuid: "new-migration-package",
        softwarePackageUploadUrl: "http://example.com/new-migration-upload",
      })),
    });
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ status: "UPLOADING" }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    const file = new File(["package"], "migration.tar.gz");
    const { result } = renderUseUploadPackage({
      actionName: "upload migration package",
      hashCheckEndpoint: "/api/uploadMigrationServicePackagehashcheck",
      jobName: "APIUploadSoftwarePackageToBackupStorageMsg",
      resourceType: "MigrationService",
      uploadType: "migrationServicePackage",
    });

    await result.current.submitHandle({ uploadMethod: "local" }, file);

    expect(hookMocks.FileUpload).not.toHaveBeenCalled();
    expect(existingProcess.rebindUploadTarget).toHaveBeenCalledWith({
      artifactUuid: "new-migration-package",
      offset: 2048,
      realUuid: "new-migration-job",
      uploadType: "migrationServicePackage",
      uploadUrl: "http://example.com/new-migration-upload",
    });
    expect(existingProcess.setTargetUploadTime).toHaveBeenCalledWith(60);
    expect(existingProcess.resume).toHaveBeenCalledWith(2048);
    expect(hookMocks.notifyUploadOperationLogRefresh).toHaveBeenCalledWith(
      1500,
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/upload-sessions/new-migration-job",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({
          status: "UPLOADING",
          retryStatus: "UPLOADING",
          offset: 2048,
        }),
      }),
    );
    expect(hookMocks.platformState.migrationServicePackageResume).toEqual({
      "package-hash": existingProcess,
      "new-migration-job": existingProcess,
    });
  });

  it("does not reuse a hash-only upload process when a storage package job is recreated", async () => {
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    const existingProcess = {
      rebindUploadTarget: vi.fn(),
      resume: vi.fn(),
      setTargetUploadTime: vi.fn(),
    };
    hookMocks.platformState.storagePackageResume = {
      "package-hash": existingProcess,
    };
    hookMocks.alovaInstance.Get.mockReturnValueOnce({
      send: vi.fn(async () => ({
        longJobUuid: "new-storage-job",
        offset: 2048,
        softwarePackageUuid: "new-storage-package",
        softwarePackageUploadUrl: "http://example.com/new-storage-upload",
      })),
    });
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ status: "UPLOADING" }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    const file = new File(["package"], "storage.tar.gz");
    const { result } = renderUseUploadPackage();

    await result.current.submitHandle({ uploadMethod: "local" }, file);

    expect(existingProcess.rebindUploadTarget).not.toHaveBeenCalled();
    expect(existingProcess.resume).not.toHaveBeenCalled();
    expect(hookMocks.FileUpload).toHaveBeenCalledWith(
      file,
      "http://example.com/new-storage-upload",
      "new-storage-job",
      "new-storage-package",
      2048,
      "storagePackage",
      undefined,
      expect.objectContaining({ targetUploadTime: 60 }),
    );
    expect(hookMocks.fileUploadInstances[0].launch).toHaveBeenCalledTimes(1);
    expect(hookMocks.notifyUploadOperationLogRefresh).toHaveBeenCalledWith(
      1500,
    );
    expect(hookMocks.platformState.storagePackageResume).toEqual(
      expect.objectContaining({
        "new-storage-job": hookMocks.fileUploadInstances[0],
        "package-hash": hookMocks.fileUploadInstances[0],
      }),
    );
  });

  it("rejects when hashcheck finds a package long job without an upload target", async () => {
    hookMocks.alovaInstance.Get.mockReturnValueOnce({
      send: vi.fn(async () => ({
        longJobUuid: "storage-job-without-target",
        offset: 0,
      })),
    });
    const file = new File(["package"], "storage.tar.gz");
    const { result } = renderUseUploadPackage();

    await expect(
      result.current.submitHandle({ uploadMethod: "local" }, file),
    ).rejects.toMatchObject({
      context: expect.objectContaining({
        uploadType: "storagePackage",
        longJobUuid: "storage-job-without-target",
        hasUploadUrl: false,
        hasPackageUuid: false,
      }),
      message: expect.stringContaining("without upload target"),
    });
  });

  it("does not launch package upload when upload session registration fails", async () => {
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    const fetchMock = vi.fn(async () => ({
      ok: false,
      status: 503,
    }));
    vi.stubGlobal("fetch", fetchMock);
    const file = new File(["package"], "upgrade.iso");
    const { result } = renderUseUploadPackage();

    await expect(result.current.submitHandle({}, file)).rejects.toThrow(
      "Upload session request failed with 503",
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/upload-sessions",
      expect.objectContaining({ method: "POST" }),
    );
    expect(hookMocks.FileUpload).not.toHaveBeenCalled();
    expect(hookMocks.notifyUploadOperationLogRefresh).not.toHaveBeenCalled();
    expect(
      hookMocks.platformState.setStoragePackageResume,
    ).not.toHaveBeenCalled();
  });

  it("uses the configured resource type for a URL upload", async () => {
    const { result } = renderHook(() =>
      useUploadPackage({
        actionName: "Upload migration package",
        buildPayload: () => ({ type: "ZMigrate" }),
        jobName: "APIUploadSoftwarePackageToBackupStorageMsg",
        mutation: {} as never,
        mutationResponseKey: "addPackage",
        recovery: { mode: "session", hashCheckEndpoint: "/api/hashcheck" },
        resourceType: "MigrationService",
        uploadType: "migrationServicePackage",
      }),
    );

    await result.current.submitHandle(
      { uploadMethod: "url", url: "https://example.com/zmigrate.tar.gz" },
      undefined,
    );

    expect(hookMocks.doAction).toHaveBeenCalledWith(
      expect.objectContaining({ type: "MigrationService" }),
    );
  });

  it("propagates the original URL action failure", async () => {
    const originalError = new Error("URL upload submission failed");
    const actionPromise = Promise.reject(originalError);
    void actionPromise.catch(() => undefined);
    hookMocks.doAction.mockReturnValueOnce(actionPromise);
    const { result } = renderHook(() =>
      useUploadPackage({
        actionName: "Upload migration package",
        buildPayload: () => ({ type: "ZMigrate" }),
        jobName: "APIUploadSoftwarePackageToBackupStorageMsg",
        mutation: {} as never,
        mutationResponseKey: "addPackage",
        recovery: { mode: "session", hashCheckEndpoint: "/api/hashcheck" },
        resourceType: "MigrationService",
        uploadType: "migrationServicePackage",
      }),
    );

    await expect(
      result.current.submitHandle(
        { uploadMethod: "url", url: "https://example.com/zmigrate.tar.gz" },
        undefined,
      ),
    ).rejects.toBe(originalError);
  });

  it("runs the complete migration package session upload chain", async () => {
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    const fetchMock = vi.fn(
      async (_url: string, _options?: RequestInit) => ({
        ok: true,
        json: vi.fn(async () => ({})),
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const hashCheckSend = vi.fn(async () => ({ offset: 0 }));
    hookMocks.alovaInstance.Get.mockReturnValueOnce({ send: hashCheckSend });
    hookMocks.doAction.mockResolvedValueOnce({
      data: {
        addPackage: {
          jobResult: JSON.stringify({
            artifactUuid: "migration-package-uuid",
            realUuid: "migration-long-job-uuid",
            uploadUrl: "http://example.com/migration-upload",
          }),
        },
      },
    });
    const buildPayload = vi.fn((_formData, fileName) => ({
      name: fileName,
      type: "ZMigrate",
      url: `upload://${fileName}`,
    }));
    const { result } = renderHook(() =>
      useUploadPackage({
        actionName: "Upload migration package",
        buildPayload,
        jobName: "APIUploadSoftwarePackageToBackupStorageMsg",
        mutation: {} as never,
        mutationResponseKey: "addPackage",
        recovery: {
          mode: "session",
          hashCheckEndpoint: "/api/uploadMigrationServicePackagehashcheck",
        },
        resourceType: "MigrationService",
        uploadType: "migrationServicePackage",
      }),
    );
    const file = new File(["migration-package"], "zmigrate.tar.gz", {
      lastModified: 1234,
    });

    await result.current.submitHandle({ uploadMethod: "local" }, file);

    expect(hookMocks.simpleHash).toHaveBeenCalledWith(file);
    expect(hookMocks.alovaInstance.Get).toHaveBeenCalledWith(
      "/api/uploadMigrationServicePackagehashcheck/package-hash",
    );
    expect(hashCheckSend).toHaveBeenCalledTimes(1);
    expect(hookMocks.doAction).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: {
          hash: "package-hash",
          name: "zmigrate.tar.gz",
          type: "ZMigrate",
          url: "upload://zmigrate.tar.gz",
        },
        type: "MigrationService",
      }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/upload-sessions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ "x-session-id": "session-1" }),
      }),
    );
    const registration = JSON.parse(
      (fetchMock.mock.calls[0][1] as RequestInit).body as string,
    );
    expect(registration).toMatchObject({
      uploadType: "migrationServicePackage",
      hash: "package-hash",
      fileName: "zmigrate.tar.gz",
      fileSize: file.size,
      lastModified: 1234,
      longJobUuid: "migration-long-job-uuid",
      artifactUuid: "migration-package-uuid",
      uploadUrl: "http://example.com/migration-upload",
      offset: 0,
      status: "UPLOADING",
      jobName: "APIUploadSoftwarePackageToBackupStorageMsg",
      actionName: "Upload migration package",
      resourceType: "MigrationService",
    });
    expect(hookMocks.FileUpload).toHaveBeenCalledWith(
      file,
      "http://example.com/migration-upload",
      "migration-long-job-uuid",
      "migration-package-uuid",
      0,
      "migrationServicePackage",
      undefined,
      expect.objectContaining({ targetUploadTime: 60 }),
    );
    expect(hookMocks.fileUploadInstances[0].launch).toHaveBeenCalledTimes(1);
    expect(hookMocks.platformState.migrationServicePackageResume).toEqual({
      "migration-long-job-uuid": hookMocks.fileUploadInstances[0],
      "package-hash": hookMocks.fileUploadInstances[0],
    });
  });

  it("accepts the legacy inventory upload target for a local migration package", async () => {
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => "session-1"),
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: vi.fn(async () => ({})),
      })),
    );
    hookMocks.doAction.mockResolvedValueOnce({
      data: {
        addPackage: {
          jobResult: JSON.stringify({
            inventory: {
              uuid: "legacy-package-uuid",
              uploadFileUrl: "http://example.com/legacy-upload",
            },
            realUuid: "legacy-long-job-uuid",
          }),
        },
      },
    });
    const { result } = renderHook(() =>
      useUploadPackage({
        actionName: "Upload migration package",
        buildPayload: (_formData, fileName) => ({
          name: fileName,
          type: "ZMigrate",
          url: `upload://${fileName}`,
        }),
        jobName: "APIUploadSoftwarePackageToBackupStorageMsg",
        mutation: {} as never,
        mutationResponseKey: "addPackage",
        recovery: {
          mode: "session",
          hashCheckEndpoint: "/api/uploadMigrationServicePackagehashcheck",
        },
        resourceType: "MigrationService",
        uploadType: "migrationServicePackage",
      }),
    );
    const file = new File(["migration-package"], "zmigrate.tar.gz");

    await result.current.submitHandle({ uploadMethod: "local" }, file);

    expect(hookMocks.FileUpload).toHaveBeenCalledWith(
      file,
      "http://example.com/legacy-upload",
      "legacy-long-job-uuid",
      "legacy-package-uuid",
      0,
      "migrationServicePackage",
      undefined,
      expect.objectContaining({ targetUploadTime: 60 }),
    );
    expect(hookMocks.fileUploadInstances[0].launch).toHaveBeenCalledTimes(1);
  });

  it("tracks a VDDK upload in memory without hashcheck or session registration", async () => {
    hookMocks.doAction.mockResolvedValueOnce({
      data: {
        addPackage: {
          jobResult: JSON.stringify({
            artifactUuid: "vddk-upload-task",
            realUuid: "vddk-long-job",
            uploadUrl: "http://example.com/vddk-upload",
          }),
        },
      },
    });
    const { result } = renderHook(() =>
      useUploadPackage({
        actionName: "Upload VDDK",
        buildPayload: (_formData, fileName) => ({
          url: `upload://${fileName}`,
        }),
        jobName: "APIUploadSoftwarePackageToVmMsg",
        mutation: {} as never,
        mutationResponseKey: "addPackage",
        recovery: { mode: "memory" },
        resourceType: "MigrationService",
        uploadType: "migrationServicePackage",
      }),
    );
    const file = new File(["vddk"], "VMware-vix-disklib.tar.gz");

    await result.current.submitHandle({ uploadMethod: "local" }, file);

    expect(hookMocks.simpleHash).not.toHaveBeenCalled();
    expect(hookMocks.alovaInstance.Get).not.toHaveBeenCalled();
    expect(hookMocks.doAction).toHaveBeenCalledWith(
      expect.objectContaining({ type: "MigrationService" }),
    );
    expect(hookMocks.FileUpload).toHaveBeenCalledWith(
      file,
      "http://example.com/vddk-upload",
      "vddk-long-job",
      "vddk-upload-task",
      0,
      "migrationServicePackage",
      undefined,
      expect.objectContaining({ targetUploadTime: 60 }),
    );
    expect(hookMocks.fileUploadInstances[0].launch).toHaveBeenCalledTimes(1);
    expect(hookMocks.platformState.migrationServicePackageResume).toEqual({
      "vddk-long-job": hookMocks.fileUploadInstances[0],
    });
  });

  it("rejects a malformed upload target before launching the file upload", async () => {
    hookMocks.doAction.mockResolvedValueOnce({
      data: {
        addPackage: {
          jobResult: JSON.stringify({
            artifactUuid: "vddk-upload-task",
            realUuid: "vddk-long-job",
          }),
        },
      },
    });
    const { result } = renderHook(() =>
      useUploadPackage({
        actionName: "Upload VDDK",
        buildPayload: (_formData, fileName) => ({
          url: `upload://${fileName}`,
        }),
        jobName: "APIUploadSoftwarePackageToVmMsg",
        mutation: {} as never,
        mutationResponseKey: "addPackage",
        recovery: { mode: "memory" },
        uploadType: "migrationServicePackage",
      }),
    );
    const file = new File(["vddk"], "VMware-vix-disklib.tar.gz");

    await expect(
      result.current.submitHandle({ uploadMethod: "local" }, file),
    ).rejects.toMatchObject({
      name: "UploadPackageTargetError",
      context: expect.objectContaining({
        uploadType: "migrationServicePackage",
        hasUploadUrl: false,
        hasPackageUuid: true,
      }),
    });

    expect(hookMocks.FileUpload).not.toHaveBeenCalled();
    expect(
      hookMocks.platformState.setMigrationServicePackageResume,
    ).not.toHaveBeenCalled();
  });
});
