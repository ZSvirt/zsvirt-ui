import { UploadConfirmDialog } from "@zstack/zsphere-design-biz/upload-confirm-dialog";
import { usePlatformStore } from "@zstack/zsphere-platform-store";
import type {
  OperationLog,
  OperationLongjob,
} from "@zstack/zsphere-types/graphql";
import { FileUpload, simpleHash } from "@zstack/zsphere-utils";
import React, { useCallback, useMemo, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { RawIntlProvider, useIntl, type IntlShape } from "react-intl";

import useUploadAutoResume, {
  UPLOAD_OPERATION_LOG_RESUME_REFRESH_DELAY,
  notifyUploadOperationLogRefresh,
} from "../use-upload-auto-resume";
import {
  getUploadFileHandle,
  removeUploadFileHandle,
  requestUploadFileReadPermission,
} from "../use-upload-file-handle";
import {
  getUploadSessionOffset,
  getUploadFileMetadata,
  getResumableUploadSessions,
  registerUploadSession,
  type UploadSession,
  updateUploadSession,
} from "../use-upload-session";
import useUploadTargetTime from "../use-upload-target-time";

type UploadType =
  | "image"
  | "storagePackage"
  | "migrationServicePackage"
  | "platformServicePackage";

export interface UploadConfirmModalHandle {
  destroy: () => void;
}

export interface UploadConfirmModalOptions {
  intl: IntlShape;
  title: React.ReactNode;
  content: React.ReactNode;
  onOk?: () => void;
  onCancel?: () => void;
  cancelable?: boolean;
  zIndex?: number;
}

export type OpenUploadConfirmModal = (
  options: UploadConfirmModalOptions,
) => UploadConfirmModalHandle | null;

export interface UseResumeOptions {
  openConfirmModal?: OpenUploadConfirmModal;
}

const UPLOAD_CONFIRM_MODAL_Z_INDEX = 1110;

type UploadSessionSnapshot = Pick<
  UploadSession,
  | "artifactUuid"
  | "fileName"
  | "fileSize"
  | "hash"
  | "lastModified"
  | "longJobUuid"
  | "offset"
  | "uploadUrl"
  | "status"
  | "jobName"
  | "jobData"
  | "actionName"
  | "resourceType"
>;

type OperationLogWithUploadSession = OperationLog & {
  uploadSession?: UploadSessionSnapshot;
};

interface UploadHashCheckResponse {
  longJobUuid?: string;
  offset?: number;
  imageUploadUrl?: string;
  softwarePackageUploadUrl?: string;
  imageUuid?: string;
  softwarePackageUuid?: string;
}

interface UploadResumeCheckResult {
  hash: string;
  next: number;
  uploadUrl?: string;
  uuid?: string;
}

interface ResumeSelectedFileOptions {
  silentMismatch?: boolean;
}

interface ResumeActionOptions {
  onResumeStarted?: () => void;
}

interface PauseActionOptions {
  onPaused?: () => void;
}

const FILE_AVAILABLE_HEARTBEAT_TTL = 2 * 60 * 1000;
const FILE_READ_CHECK_BYTES = 1;

const readBlobAsArrayBuffer = (blob: Blob) =>
  new Promise<ArrayBuffer>((resolve, reject) => {
    const fileReader = new FileReader();
    fileReader.onload = () => {
      resolve(fileReader.result as ArrayBuffer);
    };
    fileReader.onerror = () => {
      reject(fileReader.error ?? new Error("Failed to read local file"));
    };
    fileReader.onabort = () => {
      reject(new Error("Local file read was aborted"));
    };
    fileReader.readAsArrayBuffer(blob);
  });

const getFileFromUpload = (fileUpload: FileUpload) =>
  (fileUpload as unknown as { file?: File }).file;

const assertUploadFileReadable = async (
  fileUpload: FileUpload,
  offset?: number,
) => {
  const file = getFileFromUpload(fileUpload);
  if (!file) {
    await fileUpload.getFileHash();
    return;
  }
  if (file.size <= 0) {
    return;
  }
  const start = Math.min(
    Math.max(offset ?? 0, 0),
    Math.max(file.size - FILE_READ_CHECK_BYTES, 0),
  );
  await readBlobAsArrayBuffer(file.slice(start, start + FILE_READ_CHECK_BYTES));
};

export function openUploadConfirmModal({
  intl,
  title,
  content,
  onOk,
  onCancel,
  cancelable = true,
  zIndex = UPLOAD_CONFIRM_MODAL_Z_INDEX,
}: UploadConfirmModalOptions): UploadConfirmModalHandle | null {
  if (typeof document === "undefined") {
    return null;
  }

  const container = document.createElement("div");
  document.body.appendChild(container);

  const root: Root = createRoot(container);
  let destroyed = false;

  const destroy = () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    root.unmount();
    if (container.isConnected) {
      container.remove();
    }
  };

  root.render(
    React.createElement(
      RawIntlProvider,
      { value: intl },
      React.createElement(UploadConfirmDialog, {
        cancelable,
        content,
        destroy,
        onCancel,
        onOk,
        title,
        zIndex,
      }),
    ),
  );

  return { destroy };
}

export const isSameUploadSessionFile = (
  uploadSession: UploadSessionSnapshot | undefined,
  file: File,
) => {
  if (!uploadSession) {
    return false;
  }

  const nameMatches =
    !uploadSession.fileName || uploadSession.fileName === file.name;
  const sizeMatches =
    typeof uploadSession.fileSize !== "number" ||
    uploadSession.fileSize === file.size;
  const lastModifiedMatches =
    typeof uploadSession.lastModified !== "number" ||
    typeof file.lastModified !== "number" ||
    uploadSession.lastModified === file.lastModified;

  return nameMatches && sizeMatches && lastModifiedMatches;
};

export const getUploadResumeHashCandidates = (
  selectedHash: string,
  uploadSession: UploadSessionSnapshot | undefined,
  file: File,
) => {
  if (
    uploadSession?.hash &&
    uploadSession.hash !== selectedHash &&
    isSameUploadSessionFile(uploadSession, file)
  ) {
    return [uploadSession.hash, selectedHash];
  }

  return [selectedHash];
};

// Upload type configuration mapping
const UPLOAD_TYPE_CONFIG = {
  image: {
    hashCheckPath: (hash: string) => `/api/uploadhashcheck/${hash}`,
    resumeStateKey: "fileResume" as const,
    uploadUrlKey: "imageUploadUrl" as const,
    uuidKey: "imageUuid" as const,
  },
  storagePackage: {
    hashCheckPath: (hash: string) =>
      `/api/uploadStoragePackagehashcheck/${hash}`,
    resumeStateKey: "storagePackageResume" as const,
    uploadUrlKey: "softwarePackageUploadUrl" as const,
    uuidKey: "softwarePackageUuid" as const,
  },
  migrationServicePackage: {
    hashCheckPath: (hash: string) =>
      `/api/uploadMigrationServicePackagehashcheck/${hash}`,
    resumeStateKey: "migrationServicePackageResume" as const,
    uploadUrlKey: "softwarePackageUploadUrl" as const,
    uuidKey: "softwarePackageUuid" as const,
  },
  platformServicePackage: {
    hashCheckPath: (hash: string) =>
      `/api/uploadPlatformServicePackagehashcheck/${hash}`,
    resumeStateKey: "platformServicePackageResume" as const,
    uploadUrlKey: "softwarePackageUploadUrl" as const,
    uuidKey: "softwarePackageUuid" as const,
  },
} as const;

// Job name to upload type mapping
const JOB_NAME_TYPE_MAP: Record<string, UploadType> = {
  APIAddImageMsg: "image",
  APIUploadSoftwarePackageMsg: "storagePackage",
  APIUploadSoftwarePackageToBackupStorageMsg: "migrationServicePackage",
  APIUploadAndExecuteSoftwareUpgradePackageMsg: "migrationServicePackage",
  APIUploadSoftwarePackageToVmMsg: "migrationServicePackage",
  APIUploadPlatformServicePackageMsg: "platformServicePackage",
};

export const isUploadResumeSupported = (jobName?: string) =>
  jobName !== "APIUploadPlatformServicePackageMsg";
const isMemoryOnlyUploadJob = (jobName?: string) =>
  jobName === "APIUploadSoftwarePackageToVmMsg";

export function getUploadTypeFromJobName(jobName?: string): UploadType {
  if (jobName && JOB_NAME_TYPE_MAP[jobName]) {
    return JOB_NAME_TYPE_MAP[jobName];
  }
  return "image";
}

const getUploadTypeTitle = (intl: IntlShape, type: UploadType) => {
  if (type === "storagePackage") {
    return intl.formatMessage({
      id: "storage.package.upload",
      defaultMessage: "软件包上传",
    });
  }
  if (type === "migrationServicePackage") {
    return intl.formatMessage({
      id: "migration.service.package.upload",
      defaultMessage: "迁移服务包上传",
    });
  }
  if (type === "platformServicePackage") {
    return intl.formatMessage({
      id: "platform.service.package.upload",
      defaultMessage: "平台服务包上传",
    });
  }
  return intl.formatMessage({
    id: "image.upload",
    defaultMessage: "Upload Image",
  });
};

const getUploadHashMismatchMessage = (intl: IntlShape, type: UploadType) => {
  if (type === "storagePackage") {
    return intl.formatMessage({
      id: "storage.package.upload.hash.description",
      defaultMessage: "续传文件与已上传软件包不一致，请重新选择文件",
    });
  }
  if (type === "migrationServicePackage") {
    return intl.formatMessage({
      id: "migration.service.package.upload.hash.description",
      defaultMessage: "续传文件与已上传迁移服务包不一致，请重新选择文件",
    });
  }
  if (type === "platformServicePackage") {
    return intl.formatMessage({
      id: "platform.service.package.upload.hash.description",
      defaultMessage: "续传文件与已上传平台服务包不一致，请重新选择文件",
    });
  }
  return intl.formatMessage({
    id: "image.upload.hash.description",
    defaultMessage: "The file to be uploaded is inconsistent with the one you uploaded before. Please select a new one.",
  });
};

const getUploadReselectFileMessage = (intl: IntlShape, type: UploadType) => {
  if (type === "storagePackage") {
    return intl.formatMessage({
      id: "storage.package.upload.reselect.file",
      defaultMessage: "请重新选择软件包",
    });
  }
  if (type === "migrationServicePackage") {
    return intl.formatMessage({
      id: "migration.service.package.upload.reselect.file",
      defaultMessage: "请重新选择迁移服务包",
    });
  }
  if (type === "platformServicePackage") {
    return intl.formatMessage({
      id: "platform.service.package.upload.reselect.file",
      defaultMessage: "请重新选择平台服务包",
    });
  }
  return intl.formatMessage({
    id: "image.upload.reselect.file",
    defaultMessage: "Select a file again.",
  });
};

const getUploadLocalFileUnavailableMessage = (
  intl: IntlShape,
  type: UploadType,
) => {
  if (type === "storagePackage") {
    return intl.formatMessage({
      id: "storage.package.upload.local.file.unavailable",
      defaultMessage: "本地软件包不可用，请重新选择文件后继续上传",
    });
  }
  if (type === "migrationServicePackage") {
    return intl.formatMessage({
      id: "migration.service.package.upload.local.file.unavailable",
      defaultMessage: "本地迁移服务包不可用，请重新选择文件后继续上传",
    });
  }
  if (type === "platformServicePackage") {
    return intl.formatMessage({
      id: "platform.service.package.upload.local.file.unavailable",
      defaultMessage: "本地平台服务包不可用，请重新选择文件后继续上传",
    });
  }
  return intl.formatMessage({
    id: "image.upload.local.file.unavailable",
    defaultMessage: "本地文件不可用，请重新选择文件后继续上传",
  });
};

function getPrimaryLongjob(ele: OperationLog): OperationLongjob | undefined {
  return (
    ele?.longjobs?.[0] ??
    ele?.operationTasks
      ?.flatMap((task) => task?.operationApis ?? [])
      ?.map((api) => api?.longjob)
      ?.find((job): job is OperationLongjob => !!job)
  );
}

const getUploadSessionFromOperationLog = (
  ele: OperationLog,
): UploadSessionSnapshot | undefined =>
  (ele as OperationLogWithUploadSession).uploadSession;

type UploadResumeState = Record<string, FileUpload | undefined>;

const getUploadFromResumeState = (
  resumeState: UploadResumeState,
  jobId: string,
) => {
  const directUpload = resumeState[jobId];
  if (directUpload) {
    return directUpload;
  }

  return Object.values(resumeState).find(
    (fileUpload) => fileUpload?.getRealUuid?.() === jobId,
  );
};

const removeUploadFromResumeState = (
  resumeState: UploadResumeState,
  file: FileUpload,
  jobId: string,
) => {
  const realUuid = file.getRealUuid?.();

  return Object.entries(resumeState).reduce<UploadResumeState>(
    (nextState, [key, fileUpload]) => {
      const fileUploadRealUuid = fileUpload?.getRealUuid?.();
      if (
        fileUpload === file ||
        fileUploadRealUuid === realUuid ||
        fileUploadRealUuid === jobId
      ) {
        return nextState;
      }

      nextState[key] = fileUpload;
      return nextState;
    },
    {},
  );
};

const shouldResumeLongJob = (uploadSession?: UploadSessionSnapshot) =>
  uploadSession?.status !== "RETRY_READY";

const resumeLongJobIfNeeded = async (
  jobId: string,
  uploadSession?: UploadSessionSnapshot,
) => {
  if (!shouldResumeLongJob(uploadSession)) {
    return;
  }

  await fetch(`/api/resumelongjob/${jobId}`, {
    headers: {
      "x-session-id": localStorage.getItem("sessionId") || "",
    },
  }).then((resp) => resp.json());
};

async function getUploadSessionByLongJobUuid(
  jobId: string,
  uploadSession?: UploadSessionSnapshot,
): Promise<UploadSessionSnapshot | undefined> {
  if (uploadSession?.longJobUuid === jobId) {
    return uploadSession;
  }

  try {
    const sessions = await getResumableUploadSessions();
    return sessions.find((session) => session.longJobUuid === jobId);
  } catch {
    return undefined;
  }
}

export async function resolveUploadResumeCheck({
  config,
  file,
  jobId,
  selectedHash,
  uploadSession,
}: {
  config: (typeof UPLOAD_TYPE_CONFIG)[UploadType];
  file: File;
  jobId: string;
  selectedHash: string;
  uploadSession?: UploadSessionSnapshot;
}): Promise<UploadResumeCheckResult | undefined> {
  if (
    uploadSession?.longJobUuid === jobId &&
    uploadSession.hash === selectedHash
  ) {
    try {
      const sessionOffset = await getUploadSessionOffset(jobId);
      if (sessionOffset?.longJobUuid === jobId) {
        return {
          hash: sessionOffset.hash || selectedHash,
          next: Number(sessionOffset.offset) || 0,
          uploadUrl: sessionOffset.uploadUrl,
          uuid: sessionOffset.artifactUuid,
        };
      }
    } catch {
      // Fall back to backend hashcheck; stored DB offset alone is not a resume point.
    }
  }

  const hashCandidates = getUploadResumeHashCandidates(
    selectedHash,
    uploadSession,
    file,
  );

  for (const hash of new Set(hashCandidates)) {
    try {
      const response = await fetch(config.hashCheckPath(hash), {
        headers: { "x-session-id": localStorage.getItem("sessionId") || "" },
      });
      const responseJson = (await response.json()) as UploadHashCheckResponse;

      if (responseJson.longJobUuid === jobId) {
        return {
          hash,
          next: Number(responseJson.offset) || 0,
          uploadUrl: responseJson[config.uploadUrlKey],
          uuid: responseJson[config.uuidKey],
        };
      }
    } catch {
      // Try the next hash candidate; DB offset is not trusted as a resume point.
    }
  }

  return undefined;
}

export default function useResume(options: UseResumeOptions = {}) {
  const {
    fileResume,
    setFileResume,
    storagePackageResume,
    setStoragePackageResume,
    migrationServicePackageResume,
    setMigrationServicePackageResume,
    platformServicePackageResume,
    setPlatformServicePackageResume,
  } = usePlatformStore();

  const intl = useIntl();
  const modal = useRef<UploadConfirmModalHandle | null>(null);
  const getUploadTargetTime = useUploadTargetTime();
  const getUploadAutoResumeConfig = useUploadAutoResume();
  const openConfirmModal = options.openConfirmModal ?? openUploadConfirmModal;

  const resumeStateMap = useMemo(
    () => ({
      fileResume,
      storagePackageResume,
      migrationServicePackageResume,
      platformServicePackageResume,
    }),
    [
      fileResume,
      migrationServicePackageResume,
      platformServicePackageResume,
      storagePackageResume,
    ],
  );

  const setResumeStateMap = useMemo(
    () => ({
      fileResume: setFileResume,
      storagePackageResume: setStoragePackageResume,
      migrationServicePackageResume: setMigrationServicePackageResume,
      platformServicePackageResume: setPlatformServicePackageResume,
    }),
    [
      setFileResume,
      setMigrationServicePackageResume,
      setPlatformServicePackageResume,
      setStoragePackageResume,
    ],
  );

  // 获取input
  const getInputDom = useCallback((jobId: string) => {
    let input = document.querySelector(`#jobId-${jobId}`) as HTMLInputElement;
    if (!input) {
      input = document.createElement("input");
      input.id = `jobId-${jobId}`;
      input.type = "file";
      input.style.display = "none";
      document.body.appendChild(input);
    }
    return input;
  }, []);

  const resumeSelectedFile = useCallback(
    async (
      jobId: string,
      type: UploadType,
      uploadSession: UploadSessionSnapshot | undefined,
      file: File,
      options: ResumeSelectedFileOptions = {},
    ) => {
      const selectedHash = await simpleHash(file);
      const config = UPLOAD_TYPE_CONFIG[type];
      const resumeState = resumeStateMap[config.resumeStateKey];
      const setResumeState = setResumeStateMap[config.resumeStateKey];
      const expectedUploadSession = await getUploadSessionByLongJobUuid(
        jobId,
        uploadSession,
      );
      const uploadCheck = await resolveUploadResumeCheck({
        config,
        file,
        jobId,
        selectedHash,
        uploadSession: expectedUploadSession,
      });

      if (!uploadCheck?.uploadUrl || !uploadCheck.uuid) {
        if (!options.silentMismatch) {
          openUploadConfirmModal({
            cancelable: false,
            intl,
            title: getUploadTypeTitle(intl, type),
            content: getUploadHashMismatchMessage(intl, type),
          });
        }
        return false;
      }

      const { hash, next, uploadUrl, uuid } = uploadCheck;
      await resumeLongJobIfNeeded(jobId, expectedUploadSession);
      const targetUploadTime = await getUploadTargetTime(type);
      try {
        await registerUploadSession({
          uploadType: type,
          hash,
          ...getUploadFileMetadata(file),
          longJobUuid: jobId,
          artifactUuid: uuid,
          uploadUrl,
          offset: next,
          status: "UPLOADING",
          retryStatus: "UPLOADING",
          fileAvailable: true,
          fileAvailableUntil: new Date(
            Date.now() + FILE_AVAILABLE_HEARTBEAT_TTL,
          ),
          jobName: expectedUploadSession?.jobName,
          jobData: expectedUploadSession?.jobData,
          actionName: expectedUploadSession?.actionName,
          resourceType: expectedUploadSession?.resourceType,
        });
      } catch {
        return false;
      }

      const uploadAutoResumeConfig = getUploadAutoResumeConfig({
        uploadType: type,
        hash,
        hashCheckPath: config.hashCheckPath(hash),
        jobId,
      });
      const newProcess = new FileUpload(
        file,
        uploadUrl,
        jobId,
        uuid,
        next,
        type,
        undefined,
        { targetUploadTime, ...uploadAutoResumeConfig },
      );
      newProcess.launch();
      notifyUploadOperationLogRefresh(
        UPLOAD_OPERATION_LOG_RESUME_REFRESH_DELAY,
      );
      const obj: { [key: string]: FileUpload } = {};
      obj[jobId] = newProcess;
      obj[hash] = newProcess;
      setResumeState({ ...resumeState, ...obj });
      return true;
    },
    [
      intl,
      resumeStateMap,
      setResumeStateMap,
      getUploadTargetTime,
      getUploadAutoResumeConfig,
    ],
  );

  // 选择并上传文件
  const selectFile = useCallback(
    (
      jobId: string,
      type: UploadType,
      uploadSession?: UploadSessionSnapshot,
      options?: ResumeActionOptions,
    ) => {
      const cur = getInputDom(jobId);
      cur.value = "";
      cur.addEventListener("input", async () => {
        const file: File = cur.files?.[0] as File;
        if (!file) {
          return;
        }
        const resumed = await resumeSelectedFile(
          jobId,
          type,
          uploadSession,
          file,
        );
        if (resumed) {
          options?.onResumeStarted?.();
          // 移除对应的input
          cur.parentNode?.removeChild(cur);
        }
      });
      cur?.click();
    },
    [getInputDom, resumeSelectedFile],
  );

  const continueWithStoredHandleOrSelectFile = useCallback(
    async (
      jobId: string,
      type: UploadType,
      uploadSession?: UploadSessionSnapshot,
      options?: ResumeActionOptions,
    ) => {
      const fallbackToManualSelect = () => {
        selectFile(jobId, type, uploadSession, options);
      };

      const storedHandle = await getUploadFileHandle(uploadSession?.hash);
      if (!storedHandle) {
        fallbackToManualSelect();
        return;
      }

      try {
        const permitted = await requestUploadFileReadPermission(
          storedHandle.handle,
        );
        if (!permitted) {
          fallbackToManualSelect();
          return;
        }

        const file = await storedHandle.handle.getFile();
        if (!isSameUploadSessionFile(uploadSession, file)) {
          void removeUploadFileHandle(uploadSession?.hash).catch(() => null);
          fallbackToManualSelect();
          return;
        }

        const resumed = await resumeSelectedFile(
          jobId,
          type,
          uploadSession,
          file,
          { silentMismatch: true },
        );
        if (!resumed) {
          void removeUploadFileHandle(uploadSession?.hash).catch(() => null);
          fallbackToManualSelect();
          return;
        }
        options?.onResumeStarted?.();
      } catch {
        fallbackToManualSelect();
      }
    },
    [resumeSelectedFile, selectFile],
  );

  const getModal = useCallback(
    (
      jobId: string,
      type: UploadType,
      uploadSession?: UploadSessionSnapshot,
      options?: ResumeActionOptions,
      content?: React.ReactNode,
    ) => {
      return openConfirmModal({
        intl,
        title: getUploadTypeTitle(intl, type),
        content: content ?? getUploadReselectFileMessage(intl, type),
        onOk: () => {
          void continueWithStoredHandleOrSelectFile(
            jobId,
            type,
            uploadSession,
            options,
          );
        },
        onCancel: () => {},
      });
    },
    [continueWithStoredHandleOrSelectFile, intl, openConfirmModal],
  );

  return useCallback(
    (ele: OperationLog) => {
      const longjob = getPrimaryLongjob(ele);
      if (!longjob?.longJobUuid) {
        return {
          pause: () => {},
          goingOn: () => {},
          goingOnWithFile: () => Promise.resolve(false),
          getFile: () => {},
          del: () => {},
        };
      }
      const jobId = longjob.longJobUuid;
      const jobName = longjob?.jobName;
      if (!isUploadResumeSupported(jobName)) {
        return {
          pause: () => {},
          goingOn: () => {},
          goingOnWithFile: () => Promise.resolve(false),
          getFile: () => {},
          del: () => {},
        };
      }
      const actualUploadType = getUploadTypeFromJobName(jobName);
      const memoryOnly = isMemoryOnlyUploadJob(jobName);
      const uploadSession = getUploadSessionFromOperationLog(ele);
      const config = UPLOAD_TYPE_CONFIG[actualUploadType];
      const resumeState = resumeStateMap[config.resumeStateKey];
      const setResumeState = setResumeStateMap[config.resumeStateKey];

      const getFile = () => getUploadFromResumeState(resumeState, jobId);

      const del = () => {
        const file = getFile();
        if (!memoryOnly) {
          void removeUploadFileHandle(uploadSession?.hash).catch(() => null);
          void updateUploadSession(jobId, { status: "CANCELED" }).catch(
            () => null,
          );
        }
        if (file) {
          file.destroy();
          setResumeState(removeUploadFromResumeState(resumeState, file, jobId));
        }
      };

      if (memoryOnly) {
        return {
          pause: () => {},
          goingOn: () => {},
          goingOnWithFile: () => Promise.resolve(false),
          getFile,
          del,
        };
      }

      const pause = (options?: PauseActionOptions) => {
        openConfirmModal({
          intl,
          title: intl.formatMessage({
            id: "image.upload.pause.confirm",
            defaultMessage: "Pause Uploading Image?",
          }),
          content: intl.formatMessage({
            id: "image.upload.pause.description",
            defaultMessage: "The upload job can be paused for up to 72 hours, after which the job will fail.",
          }),
          onOk: () => {
            const fileUpload = getUploadFromResumeState(resumeState, jobId);
            if (fileUpload) {
              fileUpload.pause();
              options?.onPaused?.();
              return Promise.resolve();
            }
            return updateUploadSession(jobId, {
              status: "PAUSED",
            }).then(() => {
              options?.onPaused?.();
            });
          },
          onCancel: () => {},
        });
      };

      const goingOn = (options?: ResumeActionOptions) => {
        const _goingOn = async () => {
          const fileUpload = getUploadFromResumeState(resumeState, jobId);
          if (fileUpload) {
            const hash = await fileUpload.getFileHash();
            let hashCheckResp: Pick<UploadHashCheckResponse, "offset"> | null =
              null;
            try {
              hashCheckResp = await getUploadSessionOffset(jobId);
            } catch {
              hashCheckResp = await fetch(config.hashCheckPath(hash), {
                headers: {
                  "x-session-id": localStorage.getItem("sessionId") || "",
                },
              }).then((resp) => resp.json());
            }
            const next = Number(hashCheckResp?.offset);
            const serverOffset =
              Number.isFinite(next) && next >= 0 ? next : undefined;

            try {
              await assertUploadFileReadable(fileUpload, serverOffset);
            } catch {
              modal.current?.destroy();
              modal.current = getModal(
                jobId,
                actualUploadType,
                uploadSession,
                options,
                getUploadLocalFileUnavailableMessage(intl, actualUploadType),
              );
              return;
            }

            await resumeLongJobIfNeeded(jobId, uploadSession);

            const targetUploadTime =
              await getUploadTargetTime(actualUploadType);
            fileUpload.setTargetUploadTime(targetUploadTime);
            void updateUploadSession(jobId, {
              status: "UPLOADING",
              retryStatus: "UPLOADING",
              offset: serverOffset,
            }).catch(() => null);
            fileUpload.resume(serverOffset);
            notifyUploadOperationLogRefresh(
              UPLOAD_OPERATION_LOG_RESUME_REFRESH_DELAY,
            );
            options?.onResumeStarted?.();
            return;
          }
          modal.current?.destroy();
          modal.current = getModal(
            jobId,
            actualUploadType,
            uploadSession,
            options,
          );
        };
        _goingOn();
      };

      const goingOnWithFile = (
        file: File,
        options?: ResumeSelectedFileOptions,
      ) =>
        resumeSelectedFile(
          jobId,
          actualUploadType,
          uploadSession,
          file,
          options,
        );

      return { pause, goingOn, goingOnWithFile, getFile, del };
    },
    [
      resumeStateMap,
      setResumeStateMap,
      getModal,
      intl,
      getUploadTargetTime,
      openConfirmModal,
      resumeSelectedFile,
    ],
  );
}
