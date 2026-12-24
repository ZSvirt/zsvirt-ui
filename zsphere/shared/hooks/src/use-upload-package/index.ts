import type { DocumentNode } from "@apollo/client";
import alovaInstance from "@zstack/alova-instance";
import { usePlatformStore } from "@zstack/zsphere-platform-store";
import {
  FileUpload,
  simpleHash,
  type UploadError,
  type UploadRecoverableErrorContext,
} from "@zstack/zsphere-utils";
import { useCallback } from "react";

import useAction from "../use-action";
import type { IActionResult } from "../use-action/type";
import useUploadAutoResume, {
  UPLOAD_OPERATION_LOG_RESUME_REFRESH_DELAY,
  notifyUploadOperationLogRefresh,
} from "../use-upload-auto-resume";
import {
  getUploadFileMetadata,
  registerUploadSession,
  updateUploadSession,
} from "../use-upload-session";
import useUploadTargetTime from "../use-upload-target-time";

interface HashCheckResponse {
  offset?: number;
  longJobUuid?: string;
  artifactUuid?: string;
  uploadFileUrl?: string;
  uploadUrl?: string;
  softwarePackageUploadUrl?: string;
  softwarePackageUuid?: string;
  longJobState?: string;
  status?: string;
  shouldResumeLongJob?: boolean;
}

type SoftwarePackageTargetSource = Partial<HashCheckResponse> & {
  uuid?: unknown;
};

type HashCheckEndpoint =
  | string
  | ((hash: string, formData: Record<string, unknown>) => string);

export type UploadRecovery =
  | { mode: "session"; hashCheckEndpoint: HashCheckEndpoint }
  | { mode: "memory" };

class UploadPackageTargetError extends Error {
  readonly context?: Record<string, unknown>;

  constructor(message: string, context?: Record<string, unknown>) {
    super(message);
    this.name = "UploadPackageTargetError";
    this.context = context;
  }
}


export interface UseUploadPackageConfig {
  uploadType:
    | "storagePackage"
    | "migrationServicePackage"
    | "platformServicePackage";
  hashCheckEndpoint?: HashCheckEndpoint;
  recovery?: UploadRecovery;
  mutation: DocumentNode;
  mutationResponseKey: string;
  actionName: string;
  jobName: string;
  resourceType?: string;
  buildPayload: (
    formData: Record<string, unknown>,
    fileName: string,
    file?: File,
  ) => Record<string, unknown>;
  buildResumeJobData?: (
    payload: Record<string, unknown>,
  ) => Record<string, unknown>;
  registerSession?: boolean;
  resumeEnabled?: boolean;
  onStart?: (context: UploadPackageLifecycleContext) => void;
  onUploadError?: (
    context: UploadPackageLifecycleContext & { error: UploadError },
  ) => void;
  /** Backend completion may outlive the picker; the owner must guard its lifetime. */
  onActionFinish?: (
    result: IActionResult,
    file: File,
    formData: Record<string, unknown>,
  ) => void;
  onComplete?: (context: UploadPackageLifecycleContext) => void | Promise<void>;
  completeUpload?: (
    context: UploadPackageLifecycleContext,
  ) => void | Promise<void>;
}

export interface UploadPackageLifecycleContext {
  actionId?: string;
  artifactUuid: string;
  file: File;
  hash: string;
  longJobUuid: string;
}

export interface UseUploadPackageReturn {
  submitHandle: (
    formData: Record<string, unknown>,
    file: File | null | undefined,
  ) => Promise<null | void>;
}

type UploadPackageType = UseUploadPackageConfig["uploadType"];
type UploadResumeStore = Record<string, FileUpload | undefined>;
type UploadResumeSetter = (
  value:
    | UploadResumeStore
    | ((previous: UploadResumeStore) => UploadResumeStore),
) => void;
type UploadResumeStoreKey =
  | "migrationServicePackageResume"
  | "platformServicePackageResume"
  | "storagePackageResume";
type UploadResumeSetterKey =
  | "setMigrationServicePackageResume"
  | "setPlatformServicePackageResume"
  | "setStoragePackageResume";

interface CurrentUploadProcessParams {
  hashKey: string;
  longJobUuid: string;
  resumeStore: UploadResumeStore;
}

const uploadResumeStoreKeys = {
  migrationServicePackage: "migrationServicePackageResume",
  platformServicePackage: "platformServicePackageResume",
  storagePackage: "storagePackageResume",
} as const satisfies Record<UploadPackageType, UploadResumeStoreKey>;

const uploadResumeSetterKeys = {
  migrationServicePackage: "setMigrationServicePackageResume",
  platformServicePackage: "setPlatformServicePackageResume",
  storagePackage: "setStoragePackageResume",
} as const satisfies Record<UploadPackageType, UploadResumeSetterKey>;

const currentUploadProcessResolvers: Record<
  UploadPackageType,
  (params: CurrentUploadProcessParams) => FileUpload | undefined
> = {
  migrationServicePackage: ({ hashKey, longJobUuid, resumeStore }) =>
    resumeStore[longJobUuid] ?? resumeStore[hashKey],
  platformServicePackage: ({ hashKey, longJobUuid, resumeStore }) =>
    resumeStore[longJobUuid] ?? resumeStore[hashKey],
  storagePackage: ({ longJobUuid, resumeStore }) => resumeStore[longJobUuid],
};

const getSessionId = () => {
  if (typeof localStorage === "undefined") {
    return "";
  }
  return localStorage.getItem("sessionId") || "";
};

const resolveOffset = (offset?: number) => {
  const value = Number(offset);
  return Number.isFinite(value) && value > 0 ? value : 0;
};

const resolveSoftwarePackageUploadUrl = (
  response?: SoftwarePackageTargetSource,
) =>
  (response?.softwarePackageUploadUrl as string | undefined) ??
  (response?.uploadFileUrl as string | undefined) ??
  (response?.uploadUrl as string | undefined);

const resolveSoftwarePackageUuid = (response?: SoftwarePackageTargetSource) =>
  (response?.softwarePackageUuid as string | undefined) ??
  (response?.artifactUuid as string | undefined) ??
  (response?.uuid as string | undefined);

const shouldResumeSuspendedLongJob = (response: HashCheckResponse) =>
  response.shouldResumeLongJob ||
  response.longJobState?.toUpperCase() === "SUSPENDED" ||
  response.status?.toUpperCase() === "SUSPENDED";

const resumeLongJobIfNeeded = async (
  longJobUuid: string | undefined,
  response: HashCheckResponse,
) => {
  if (!longJobUuid || !shouldResumeSuspendedLongJob(response)) {
    return;
  }
  await fetch(`/api/resumelongjob/${longJobUuid}`, {
    headers: {
      "x-session-id": getSessionId(),
    },
  }).catch(() => null);
};

const resolveHashCheckPath = (
  endpoint: NonNullable<UseUploadPackageConfig["hashCheckEndpoint"]>,
  hash: string,
  formData: Record<string, unknown>,
) =>
  typeof endpoint === "function"
    ? endpoint(hash, formData)
    : `${endpoint}/${hash}`;

const createMissingUploadTargetError = (
  message: string,
  context: Record<string, unknown>,
) => new UploadPackageTargetError(message, context);

export default function useUploadPackage(
  config: UseUploadPackageConfig,
): UseUploadPackageReturn {
  const {
    uploadType,
    hashCheckEndpoint,
    mutation,
    mutationResponseKey,
    actionName,
    jobName,
    resourceType,
    buildPayload,
    buildResumeJobData,
    registerSession = true,
    resumeEnabled = true,
    onStart,
    onUploadError,
    onActionFinish,
    onComplete,
    completeUpload,
    recovery,
  } = config;

  const memoryRecoveryEnabled = recovery?.mode === "memory";
  const sessionRecoveryEnabled = memoryRecoveryEnabled ? false : resumeEnabled;
  const effectiveHashCheckEndpoint =
    recovery?.mode === "session"
      ? recovery.hashCheckEndpoint
      : hashCheckEndpoint;
  const keepUploadProcessInMemory =
    sessionRecoveryEnabled || memoryRecoveryEnabled;

  const doAction = useAction();
  const {
    storagePackageResume,
    setStoragePackageResume,
    migrationServicePackageResume,
    setMigrationServicePackageResume,
    platformServicePackageResume,
    setPlatformServicePackageResume,
  } = usePlatformStore();
  const getUploadTargetTime = useUploadTargetTime();
  const getUploadAutoResumeConfig = useUploadAutoResume();

  const resumeStores: Record<UploadResumeStoreKey, UploadResumeStore> = {
    migrationServicePackageResume,
    platformServicePackageResume,
    storagePackageResume,
  };
  const resumeSetters: Record<UploadResumeSetterKey, UploadResumeSetter> = {
    setMigrationServicePackageResume,
    setPlatformServicePackageResume,
    setStoragePackageResume,
  };
  const resumeStore = resumeStores[uploadResumeStoreKeys[uploadType]];
  const setResumeStore = resumeSetters[uploadResumeSetterKeys[uploadType]];
  const resolveCurrentUploadProcess = currentUploadProcessResolvers[uploadType];

  const submitHandle = useCallback(
    async (
      formData: Record<string, unknown>,
      file: File | null | undefined,
    ) => {
      const { uploadMethod, url, dragger } = formData;

      const fileName =
        uploadMethod === "url"
          ? (url as string).split("/").pop()
          : file?.name || (dragger as File)?.name;

      const payload: Record<string, unknown> = buildPayload(
        formData,
        fileName as string,
        file ?? undefined,
      );

      if (uploadMethod === "url") {
        await doAction({
          mutation,
          payload,
          name: actionName,
          total: 1,
          type: resourceType,
        });
        return;
      }

      if (!file) {
        return;
      }

      const hash = memoryRecoveryEnabled ? "" : await simpleHash(file);
      if (hash) {
        payload.hash = hash;
      }
      const resumeJobData = buildResumeJobData?.(payload) ?? payload;

      if (sessionRecoveryEnabled && !effectiveHashCheckEndpoint) {
        throw new Error(
          "Resumable package uploads require a hashcheck endpoint.",
        );
      }
      const hashCheckPath = effectiveHashCheckEndpoint
        ? resolveHashCheckPath(effectiveHashCheckEndpoint, hash, formData)
        : "";

      const _resp = sessionRecoveryEnabled
        ? await alovaInstance.Get<HashCheckResponse>(hashCheckPath).send()
        : {};

      const hashKey = hash as string;
      const next = _resp.offset;
      const offset = resolveOffset(next);
      const longJobUuid = _resp.longJobUuid as string;
      const existingUploadUrl = resolveSoftwarePackageUploadUrl(_resp);
      const existingPackageUuid = resolveSoftwarePackageUuid(_resp);
      const targetUploadTime = await getUploadTargetTime(uploadType);
      const fileMetadata = getUploadFileMetadata(file);
      const registerCurrentUploadSession = (
        uploadJobUuid: string,
        artifactUuid: string,
        uploadUrl: string,
        offset: number,
      ) => {
        if (!registerSession || !sessionRecoveryEnabled) {
          return Promise.resolve();
        }
        return registerUploadSession({
          uploadType,
          hash,
          ...fileMetadata,
          longJobUuid: uploadJobUuid,
          artifactUuid,
          uploadUrl,
          offset,
          status: "UPLOADING",
          jobName,
          jobData: JSON.stringify(resumeJobData),
          actionName,
          resourceType,
        });
      };
      const uploadAutoResumeConfig = sessionRecoveryEnabled
        ? getUploadAutoResumeConfig({
            uploadType,
            hash,
            hashCheckPath,
            jobId: longJobUuid,
          })
        : undefined;
      const createUploadWorkerConfig = (
        uploadJobUuid: string,
        artifactUuid: string,
        autoResumeConfig?: ReturnType<typeof getUploadAutoResumeConfig>,
      ) => {
        const autoResumeOnComplete = autoResumeConfig?.onComplete;
        const autoResumeOnRecoverableUploadError =
          autoResumeConfig?.onRecoverableUploadError;
        const removeCompletedMemoryUpload = (completedUpload: FileUpload) => {
          if (!memoryRecoveryEnabled) {
            return;
          }
          setResumeStore((previous) => {
            const next = { ...previous };
            let changed = false;
            Object.entries(next).forEach(([key, upload]) => {
              if (upload === completedUpload) {
                delete next[key];
                changed = true;
              }
            });
            return changed ? next : previous;
          });
        };
        const reportMemoryUploadError = ({
          upload,
          error,
        }: UploadRecoverableErrorContext) => {
          if (!memoryRecoveryEnabled) {
            return;
          }
          removeCompletedMemoryUpload(upload);
          upload.destroy();
          onUploadError?.({
            artifactUuid,
            error,
            file,
            hash,
            longJobUuid: uploadJobUuid,
          });
        };
        return {
          targetUploadTime,
          ...autoResumeConfig,
          onRecoverableUploadError: (
            context: Parameters<
              NonNullable<typeof autoResumeOnRecoverableUploadError>
            >[0],
          ) => {
            autoResumeOnRecoverableUploadError?.(context);
            reportMemoryUploadError(context);
          },
          onUnrecoverableUploadError: reportMemoryUploadError,
          onComplete: (
            lifecycleContext: Parameters<
              NonNullable<typeof autoResumeOnComplete>
            >[0],
          ) => {
            autoResumeOnComplete?.(lifecycleContext);
            removeCompletedMemoryUpload(lifecycleContext.upload);
            const context: UploadPackageLifecycleContext = {
              artifactUuid,
              file,
              hash,
              longJobUuid: uploadJobUuid,
            };
            void (async () => {
              try {
                await completeUpload?.(context);
              } catch (error) {
                console.error(
                  "[useUploadPackage] failed to complete package upload",
                  error,
                );
              }
              await onComplete?.(context);
            })().catch((error) => {
              console.error(
                "[useUploadPackage] package upload completion callback failed",
                error,
              );
            });
          },
        };
      };

      if (longJobUuid && (!existingUploadUrl || !existingPackageUuid)) {
        throw createMissingUploadTargetError(
          "Upload package hashcheck returned a long job without upload target.",
          {
            uploadType,
            longJobUuid,
            hash,
            hasUploadUrl: Boolean(existingUploadUrl),
            hasPackageUuid: Boolean(existingPackageUuid),
          },
        );
      }

      if (longJobUuid && existingUploadUrl && existingPackageUuid) {
        await resumeLongJobIfNeeded(longJobUuid, _resp);
        const currentProcess = resolveCurrentUploadProcess({
          hashKey,
          longJobUuid,
          resumeStore,
        });

        if (currentProcess) {
          if (
            currentProcess !== resumeStore[longJobUuid] &&
            typeof currentProcess.rebindUploadTarget === "function"
          ) {
            currentProcess.rebindUploadTarget({
              artifactUuid: existingPackageUuid,
              offset,
              realUuid: longJobUuid,
              uploadType,
              uploadUrl: existingUploadUrl,
            });
          }
          currentProcess.setTargetUploadTime(targetUploadTime);
          void updateUploadSession(longJobUuid, {
            status: "UPLOADING",
            retryStatus: "UPLOADING",
            offset,
          }).catch(() => null);
          currentProcess.resume(offset);
          onStart?.({
            artifactUuid: existingPackageUuid,
            file,
            hash,
            longJobUuid,
          });
          notifyUploadOperationLogRefresh(
            UPLOAD_OPERATION_LOG_RESUME_REFRESH_DELAY,
          );
          if (keepUploadProcessInMemory) {
            setResumeStore((previous) => ({
              ...previous,
              [longJobUuid]: currentProcess,
              ...(hashKey ? { [hashKey]: currentProcess } : {}),
            }));
          }
        } else {
          await registerCurrentUploadSession(
            longJobUuid,
            existingPackageUuid,
            existingUploadUrl,
            offset,
          );
          const newUpload = new FileUpload(
            file,
            existingUploadUrl,
            longJobUuid,
            existingPackageUuid,
            offset,
            uploadType,
            undefined,
            createUploadWorkerConfig(
              longJobUuid,
              existingPackageUuid,
              uploadAutoResumeConfig,
            ),
          );
          onStart?.({
            artifactUuid: existingPackageUuid,
            file,
            hash,
            longJobUuid,
          });
          if (keepUploadProcessInMemory) {
            setResumeStore((previous) => ({
              ...previous,
              [longJobUuid]: newUpload,
              ...(hashKey ? { [hashKey]: newUpload } : {}),
            }));
          }
          newUpload.launch();
          notifyUploadOperationLogRefresh(
            UPLOAD_OPERATION_LOG_RESUME_REFRESH_DELAY,
          );
        }
      } else {
        try {
          const resp = await doAction({
            mutation,
            payload,
            name: actionName,
            total: 1,
            type: resourceType,
            ...(onActionFinish
              ? {
                  forceRunCallback: true,
                  onFinish: (result: IActionResult) =>
                    onActionFinish(result, file, formData),
                }
              : {}),
          });

          const mutationResult = resp.data[mutationResponseKey];
          const temp = JSON.parse(mutationResult.jobResult);
          const inventory = temp.inventory ?? {};
          const packageUuid =
            resolveSoftwarePackageUuid(inventory) ??
            resolveSoftwarePackageUuid(temp);
          const uploadFileUrl =
            resolveSoftwarePackageUploadUrl(inventory) ??
            resolveSoftwarePackageUploadUrl(temp);
          const uuid = temp.realUuid;
          if (!uuid || !packageUuid || !uploadFileUrl) {
            throw createMissingUploadTargetError(
              "Created upload package long job did not return upload target.",
              {
                uploadType,
                longJobUuid: uuid,
                hash,
                hasUploadUrl: Boolean(uploadFileUrl),
                hasPackageUuid: Boolean(packageUuid),
              },
            );
          }
          await registerCurrentUploadSession(
            uuid,
            packageUuid,
            uploadFileUrl,
            0,
          );
          const newUploadAutoResumeConfig = sessionRecoveryEnabled
            ? getUploadAutoResumeConfig({
                uploadType,
                hash,
                hashCheckPath,
                jobId: uuid,
              })
            : undefined;

          const newProcess = new FileUpload(
            file,
            uploadFileUrl,
            uuid,
            packageUuid,
            0,
            uploadType,
            undefined,
            createUploadWorkerConfig(
              uuid,
              packageUuid,
              newUploadAutoResumeConfig,
            ),
          );
          onStart?.({
            actionId: mutationResult.actionId,
            artifactUuid: packageUuid,
            file,
            hash,
            longJobUuid: uuid,
          });
          if (keepUploadProcessInMemory) {
            setResumeStore((previous) => ({
              ...previous,
              [uuid as string]: newProcess,
              ...(hashKey ? { [hashKey]: newProcess } : {}),
            }));
          }
          newProcess.launch();
          notifyUploadOperationLogRefresh(
            UPLOAD_OPERATION_LOG_RESUME_REFRESH_DELAY,
          );
        } catch (error) {
          console.error(
            "[useUploadPackage] failed to start package upload",
            error,
          );
          throw error;
        }
      }
      return null;
    },
    [
      doAction,
      mutation,
      mutationResponseKey,
      actionName,
      jobName,
      resourceType,
      uploadType,
      buildPayload,
      buildResumeJobData,
      registerSession,
      onStart,
      onUploadError,
      onActionFinish,
      onComplete,
      completeUpload,
      memoryRecoveryEnabled,
      sessionRecoveryEnabled,
      effectiveHashCheckEndpoint,
      keepUploadProcessInMemory,
      resumeStore,
      setResumeStore,
      resolveCurrentUploadProcess,
      getUploadTargetTime,
      getUploadAutoResumeConfig,
      recovery,
    ],
  );

  return { submitHandle };
}
