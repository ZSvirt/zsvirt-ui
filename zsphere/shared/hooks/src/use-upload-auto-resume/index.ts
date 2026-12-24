import type {
  UploadError,
  UploadRecoverableErrorContext,
  UploadWorkerConfig,
} from "@zstack/zsphere-utils";
import { bus } from "@zstack/zsphere-utils";
import { useCallback } from "react";

import { removeUploadFileHandle } from "../use-upload-file-handle";
import {
  UPLOAD_OPERATION_LOG_REFETCH_EVENT,
  getResumableUploadSessions,
  getUploadSessionOffset,
  type UploadSession,
  updateUploadFileAvailability,
  updateUploadSession,
} from "../use-upload-session";
import useUploadTargetTime, {
  type UploadTargetTimeType,
} from "../use-upload-target-time";

type UploadHashCheckPath = string | ((hash: string) => string);

interface UploadAutoResumeOptions {
  uploadType: UploadTargetTimeType;
  hash: string;
  hashCheckPath: UploadHashCheckPath;
  jobId?: string;
}

interface UploadHashCheckResponse {
  actionId?: string | null;
  actionName?: string | null;
  artifactUuid?: string | null;
  hash?: string | null;
  imageUploadUrl?: string | null;
  imageUuid?: string | null;
  offset?: string | number | null;
  longJobUuid?: string | null;
  nextRetryAt?: string | Date | null;
  previousLongJobUuid?: string | null;
  replacedFromLongJobUuid?: string | null;
  rootSessionId?: string | null;
  jobName?: string | null;
  softwarePackageUploadUrl?: string | null;
  softwarePackageUuid?: string | null;
  status?: string | null;
  uploadUrl?: string | null;
}

interface UploadAutoResumeEntry extends UploadAutoResumeOptions {
  key: string;
  attempt: number;
  upload: UploadRecoverableErrorContext["upload"];
  getUploadTargetTime: (uploadType: UploadTargetTimeType) => Promise<number>;
  timer?: ReturnType<typeof setTimeout>;
  fileAvailabilityTimer?: ReturnType<typeof setInterval>;
}

interface UploadFileAvailabilityEntry {
  heartbeatCount: number;
  key: string;
  timer?: ReturnType<typeof setInterval>;
  upload: UploadRecoverableErrorContext["upload"];
  options: UploadAutoResumeOptions;
}

type UploadAutoResumeRuntimeOptions = UploadAutoResumeOptions & {
  getUploadTargetTime: (uploadType: UploadTargetTimeType) => Promise<number>;
};

const UPLOAD_AUTO_RESUME_DELAYS = [
  30 * 1000,
  2 * 60 * 1000,
  5 * 60 * 1000,
  15 * 60 * 1000,
  30 * 60 * 1000,
];
const FILE_AVAILABILITY_HEARTBEAT_INTERVAL = 60 * 1000;
const ACTIVE_FILE_AVAILABILITY_REFRESH_EVERY = 2;
const LOCAL_FILE_UNAVAILABLE_ERROR_REASON = "LOCAL_FILE_UNAVAILABLE";
const BFF_RETRY_PENDING_STATUSES = new Set([
  "WAITING_FOR_FILE",
  "WAITING_FOR_FILE_CHECK",
  "RETRY_WAITING",
  "RETRYING",
]);
const BFF_WAITING_FOR_FILE_STATUS = "WAITING_FOR_FILE";
const BFF_RECREATED_RUNNING_STATUSES = new Set(["RETRY_READY"]);
const BFF_RECREATED_RESUMABLE_STATUSES = new Set([
  ...BFF_RECREATED_RUNNING_STATUSES,
  ...BFF_RETRY_PENDING_STATUSES,
]);
const DEFAULT_FETCH_TIMEOUT = 15 * 1000;
const ACTIVE_UPLOAD_RESUME_COOLDOWN = 30 * 1000;
const UPLOAD_LONG_JOB_REPLACED_CODE = "UPLOAD_LONG_JOB_REPLACED";
export const UPLOAD_OPERATION_LOG_RESUME_REFRESH_DELAY = 1500;
export { UPLOAD_OPERATION_LOG_REFETCH_EVENT };

const uploadAutoResumeEntries = new Map<string, UploadAutoResumeEntry>();
const uploadFileAvailabilityEntries = new Map<
  string,
  UploadFileAvailabilityEntry
>();
const activeUploadResumeRequests = new Map<string, Promise<void>>();
const activeUploadResumeLastAt = new Map<string, number>();
let onlineListenerRegistered = false;
let pageLifecycleListenerRegistered = false;
let uploadOperationLogRefreshTimer: ReturnType<typeof setTimeout> | undefined;

export const getUploadAutoResumeDelay = (attempt: number) =>
  UPLOAD_AUTO_RESUME_DELAYS[
    Math.min(Math.max(attempt, 0), UPLOAD_AUTO_RESUME_DELAYS.length - 1)
  ];

export const isUploadAutoResumeError = (
  error?: Pick<UploadError, "retryable" | "status">,
) => Boolean(error?.retryable);

export const resolveUploadHashCheckOffset = (
  response?: Pick<UploadHashCheckResponse, "offset">,
) => {
  const offset = Number(response?.offset);
  if (!Number.isFinite(offset) || offset < 0) {
    return 0;
  }
  return offset;
};

const resolveHashCheckPath = (
  hashCheckPath: UploadHashCheckPath,
  hash: string,
) =>
  typeof hashCheckPath === "function" ? hashCheckPath(hash) : hashCheckPath;

const getSessionId = () => {
  if (typeof localStorage === "undefined") {
    return "";
  }
  return localStorage.getItem("sessionId") || "";
};

const getCurrentUploadJobId = (
  upload?: UploadRecoverableErrorContext["upload"],
  fallbackJobId?: string,
) => upload?.getRealUuid?.() ?? fallbackJobId;

const getReplacedUploadJobId = (
  error?: Pick<UploadError, "code" | "longJobUuid">,
) =>
  error?.code === UPLOAD_LONG_JOB_REPLACED_CODE &&
  typeof error.longJobUuid === "string" &&
  error.longJobUuid
    ? error.longJobUuid
    : undefined;

const getUploadUrlFromResponse = (response: UploadHashCheckResponse) =>
  response.uploadUrl ??
  response.imageUploadUrl ??
  response.softwarePackageUploadUrl ??
  undefined;

const getArtifactUuidFromResponse = (response: UploadHashCheckResponse) =>
  response.artifactUuid ??
  response.imageUuid ??
  response.softwarePackageUuid ??
  undefined;

const matchesExpectedLongJob = (
  response: Pick<
    UploadHashCheckResponse,
    "longJobUuid" | "previousLongJobUuid" | "replacedFromLongJobUuid"
  >,
  expectedJobId?: string,
) => {
  if (!response.longJobUuid || !expectedJobId) {
    return true;
  }

  return (
    response.longJobUuid === expectedJobId ||
    response.previousLongJobUuid === expectedJobId ||
    response.replacedFromLongJobUuid === expectedJobId
  );
};

async function fetchJson<T>(url: string): Promise<T> {
  const controller =
    typeof AbortController === "undefined" ? undefined : new AbortController();
  const timeout = controller
    ? setTimeout(() => controller.abort(), DEFAULT_FETCH_TIMEOUT)
    : undefined;
  try {
    const response = await fetch(url, {
      headers: { "x-session-id": getSessionId() },
      signal: controller?.signal,
    });

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    return response.json();
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
}

async function resolveRecreatedUploadSession({
  hash,
  jobId,
}: Pick<UploadAutoResumeOptions, "hash" | "jobId">): Promise<
  UploadHashCheckResponse | undefined
> {
  if (!jobId) {
    return undefined;
  }

  try {
    const sessions = await getResumableUploadSessions();
    if (!Array.isArray(sessions)) {
      return undefined;
    }
    const recreatedSession = sessions.find(
      (session) =>
        session.hash === hash &&
        BFF_RECREATED_RESUMABLE_STATUSES.has(session.status) &&
        (session.longJobUuid === jobId ||
          session.previousLongJobUuid === jobId ||
          session.replacedFromLongJobUuid === jobId),
    );

    if (!recreatedSession?.longJobUuid) {
      return undefined;
    }

    try {
      const resolvedSession = await getUploadSessionOffset(
        recreatedSession.longJobUuid,
      );
      return {
        ...recreatedSession,
        ...resolvedSession,
        longJobUuid:
          resolvedSession?.longJobUuid ?? recreatedSession.longJobUuid,
        previousLongJobUuid: recreatedSession.previousLongJobUuid,
        replacedFromLongJobUuid: recreatedSession.replacedFromLongJobUuid,
      };
    } catch {
      return recreatedSession;
    }
  } catch {
    return undefined;
  }
}

export async function resolveUploadAutoResumeCheck({
  hash,
  hashCheckPath,
  jobId,
}: Pick<
  UploadAutoResumeOptions,
  "hash" | "hashCheckPath" | "jobId"
>): Promise<UploadHashCheckResponse> {
  if (jobId) {
    try {
      const session = await getUploadSessionOffset(jobId);
      if (session) {
        return session;
      }
    } catch {
      // Fall through to the legacy hashcheck endpoint.
    }

    const recreatedSession = await resolveRecreatedUploadSession({
      hash,
      jobId,
    });
    if (recreatedSession) {
      return recreatedSession;
    }
  }

  return fetchJson<UploadHashCheckResponse>(
    resolveHashCheckPath(hashCheckPath, hash),
  );
}

export const assertUploadLongJobMatches = (
  response: Pick<
    UploadHashCheckResponse,
    "longJobUuid" | "previousLongJobUuid" | "replacedFromLongJobUuid"
  >,
  expectedJobId?: string,
) => {
  if (!matchesExpectedLongJob(response, expectedJobId)) {
    throw new Error("Upload hash belongs to another long job");
  }
};

const isBrowserOffline = () =>
  typeof navigator !== "undefined" && navigator.onLine === false;

const resolveBffRetryPendingDelay = (
  response: Pick<UploadHashCheckResponse, "nextRetryAt">,
) => {
  if (!response.nextRetryAt) {
    return undefined;
  }
  const nextRetryAt = new Date(response.nextRetryAt).getTime();
  if (!Number.isFinite(nextRetryAt)) {
    return undefined;
  }
  return Math.max(5 * 1000, nextRetryAt - Date.now() + 1000);
};

const clearEntryTimer = (entry: UploadAutoResumeEntry) => {
  if (entry.timer) {
    clearTimeout(entry.timer);
    entry.timer = undefined;
  }
};

const clearEntryFileAvailabilityTimer = (entry: UploadAutoResumeEntry) => {
  if (entry.fileAvailabilityTimer) {
    clearInterval(entry.fileAvailabilityTimer);
    entry.fileAvailabilityTimer = undefined;
  }
};

const isUploadAutoResumeEntryCurrent = (entry: UploadAutoResumeEntry) =>
  uploadAutoResumeEntries.get(entry.key) === entry;

const isPageVisibleForUploadRefresh = () =>
  typeof document === "undefined" || document.visibilityState !== "hidden";

const shouldRefreshOperationLogByHeartbeat = (
  entry: UploadFileAvailabilityEntry,
) =>
  entry.heartbeatCount > 0 &&
  entry.heartbeatCount % ACTIVE_FILE_AVAILABILITY_REFRESH_EVERY === 0 &&
  isPageVisibleForUploadRefresh();

const reportUploadFileAvailability = (
  longJobUuid: string | undefined,
  fileAvailable: boolean,
) => {
  if (!longJobUuid) {
    return Promise.resolve(null);
  }
  return updateUploadFileAvailability(longJobUuid, fileAvailable).catch(
    () => null,
  );
};

export const notifyUploadOperationLogRefresh = (delay = 0) => {
  if (uploadOperationLogRefreshTimer) {
    clearTimeout(uploadOperationLogRefreshTimer);
    uploadOperationLogRefreshTimer = undefined;
  }

  const refresh = () => {
    uploadOperationLogRefreshTimer = undefined;
    bus.emit("action:refetch:running");
    bus.emit(UPLOAD_OPERATION_LOG_REFETCH_EVENT);
  };

  if (delay <= 0) {
    refresh();
    return;
  }

  uploadOperationLogRefreshTimer = setTimeout(refresh, delay);
};

const registerRecreatedUploadActionPolling = (
  response: Pick<
    UploadHashCheckResponse,
    "actionId" | "actionName" | "jobName"
  >,
) => {
  const actionId =
    typeof response.actionId === "string" && response.actionId
      ? response.actionId
      : undefined;
  if (!actionId) {
    return;
  }

  bus.emit(
    "addAction",
    actionId,
    response.actionName || response.jobName || actionId,
    1,
    undefined,
    true,
  );
};

const markUploadWaitingForFile = (jobId: string | undefined) => {
  if (!jobId || typeof fetch === "undefined") {
    return;
  }
  void fetch(`/api/upload-sessions/${jobId}`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
      "x-session-id": getSessionId(),
    },
    body: JSON.stringify({
      status: "WAITING_FOR_FILE",
      retryStatus: "WAITING_FOR_FILE",
      fileAvailable: false,
      fileAvailableUntil: null,
    }),
    keepalive: true,
  }).catch(() => null);
};

const markActiveUploadsWaitingForFile = () => {
  uploadFileAvailabilityEntries.forEach((entry) => {
    markUploadWaitingForFile(
      getCurrentUploadJobId(entry.upload, entry.options.jobId),
    );
  });
};

const shouldResumeLongJob = (
  response: Pick<UploadHashCheckResponse, "status">,
) => !(response.status && BFF_RECREATED_RUNNING_STATUSES.has(response.status));

const shouldResumeActiveLongJob = (
  response: Pick<
    UploadSession,
    "longJobState" | "shouldResumeLongJob" | "status"
  > | null,
) => {
  if (!response) {
    return false;
  }
  if (response.shouldResumeLongJob) {
    return true;
  }
  return (
    response.status === "UPLOADING" &&
    response.longJobState?.toUpperCase() === "SUSPENDED"
  );
};

const startFileAvailabilityHeartbeat = (entry: UploadAutoResumeEntry) => {
  clearEntryFileAvailabilityTimer(entry);
  if (!entry.jobId) {
    return;
  }
  void reportUploadFileAvailability(entry.jobId, true);
  entry.fileAvailabilityTimer = setInterval(() => {
    void reportUploadFileAvailability(entry.jobId, true);
  }, FILE_AVAILABILITY_HEARTBEAT_INTERVAL);
};

const clearUploadFileAvailabilityEntry = (
  entry?: UploadFileAvailabilityEntry,
) => {
  if (!entry) {
    return;
  }
  if (entry.timer) {
    clearInterval(entry.timer);
  }
  const jobId = getCurrentUploadJobId(entry.upload, entry.options.jobId);
  if (jobId && !activeUploadResumeRequests.has(jobId)) {
    activeUploadResumeLastAt.delete(jobId);
  }
};

const stopActiveFileAvailabilityHeartbeat = (
  options: UploadAutoResumeOptions,
  upload?: UploadRecoverableErrorContext["upload"],
) => {
  const jobId = getCurrentUploadJobId(upload, options.jobId);
  const keys = new Set([
    getUploadAutoResumeKey(options),
    getUploadAutoResumeKey({ ...options, jobId }),
  ]);

  keys.forEach((key) => {
    const entry = uploadFileAvailabilityEntries.get(key);
    clearUploadFileAvailabilityEntry(entry);
    uploadFileAvailabilityEntries.delete(key);
  });
};

const markUploadLocalFileUnavailable = (
  options: UploadAutoResumeOptions,
  upload: UploadRecoverableErrorContext["upload"],
) => {
  const jobId = getCurrentUploadJobId(upload, options.jobId);
  if (!jobId) {
    return;
  }

  void updateUploadSession(jobId, {
    status: "WAITING_FOR_FILE",
    retryStatus: "WAITING_FOR_FILE",
    fileAvailable: false,
    fileAvailableUntil: null,
    nextRetryAt: null,
    errorReason: LOCAL_FILE_UNAVAILABLE_ERROR_REASON,
  })
    .catch(() => reportUploadFileAvailability(jobId, false))
    .finally(() => {
      notifyUploadOperationLogRefresh();
    });
};

const resumeActiveUploadFromServerOffset = (
  options: UploadAutoResumeRuntimeOptions,
  upload: UploadRecoverableErrorContext["upload"],
) => {
  const jobId = getCurrentUploadJobId(upload, options.jobId);
  if (!jobId || typeof fetch === "undefined") {
    return;
  }
  if (activeUploadResumeRequests.has(jobId)) {
    return;
  }

  const now = Date.now();
  const lastResumeAt = activeUploadResumeLastAt.get(jobId) ?? 0;
  if (now - lastResumeAt < ACTIVE_UPLOAD_RESUME_COOLDOWN) {
    return;
  }

  const key = getUploadAutoResumeKey({ ...options, jobId });
  const existingEntry = uploadAutoResumeEntries.get(key);
  const entry: UploadAutoResumeEntry = existingEntry ?? {
    ...options,
    attempt: 0,
    jobId,
    key,
    upload,
  };

  entry.upload = upload;
  entry.jobId = jobId;
  entry.hashCheckPath = options.hashCheckPath;
  entry.getUploadTargetTime = options.getUploadTargetTime;
  uploadAutoResumeEntries.set(key, entry);
  activeUploadResumeLastAt.set(jobId, now);

  const request = resumeUpload(entry).finally(() => {
    activeUploadResumeRequests.delete(jobId);
    if (!uploadFileAvailabilityEntries.has(key)) {
      activeUploadResumeLastAt.delete(jobId);
    }
  });
  activeUploadResumeRequests.set(jobId, request);
};

const startActiveFileAvailabilityHeartbeat = (
  options: UploadAutoResumeRuntimeOptions,
  upload: UploadRecoverableErrorContext["upload"],
) => {
  const jobId = getCurrentUploadJobId(upload, options.jobId);
  if (!jobId) {
    return;
  }

  stopActiveFileAvailabilityHeartbeat(options, upload);
  const key = getUploadAutoResumeKey({ ...options, jobId });
  const entry: UploadFileAvailabilityEntry = {
    heartbeatCount: 0,
    key,
    options: { ...options, jobId },
    upload,
  };
  const handleFileAvailabilityResponse = (
    response: Awaited<ReturnType<typeof reportUploadFileAvailability>>,
  ) => {
    if (response) {
      entry.heartbeatCount += 1;
    }
    if (shouldResumeActiveLongJob(response)) {
      resumeActiveUploadFromServerOffset(options, upload);
    }
    if (
      response?.shouldRefreshOperationLog ||
      shouldRefreshOperationLogByHeartbeat(entry)
    ) {
      notifyUploadOperationLogRefresh();
    }
  };
  ensurePageLifecycleListener();
  void reportUploadFileAvailability(jobId, true).then(
    handleFileAvailabilityResponse,
  );
  entry.timer = setInterval(() => {
    void reportUploadFileAvailability(
      getCurrentUploadJobId(entry.upload, entry.options.jobId),
      true,
    ).then(handleFileAvailabilityResponse);
  }, FILE_AVAILABILITY_HEARTBEAT_INTERVAL);
  uploadFileAvailabilityEntries.set(key, entry);
};

export const cancelUploadAutoResume = (key: string) => {
  const activeEntry = uploadFileAvailabilityEntries.get(key);
  clearUploadFileAvailabilityEntry(activeEntry);
  uploadFileAvailabilityEntries.delete(key);

  const entry = uploadAutoResumeEntries.get(key);
  if (!entry) {
    return;
  }
  clearEntryTimer(entry);
  clearEntryFileAvailabilityTimer(entry);
  uploadAutoResumeEntries.delete(key);
};

async function resumeUpload(entry: UploadAutoResumeEntry): Promise<void> {
  if (isBrowserOffline()) {
    scheduleUploadAutoResume(entry);
    return;
  }

  try {
    const hashCheckResponse = await resolveUploadAutoResumeCheck(entry);
    if (!isUploadAutoResumeEntryCurrent(entry)) {
      return;
    }
    const jobId = hashCheckResponse.longJobUuid ?? entry.jobId;
    assertUploadLongJobMatches(hashCheckResponse, entry.jobId);
    const offset = resolveUploadHashCheckOffset(hashCheckResponse);

    if (hashCheckResponse.status === BFF_WAITING_FOR_FILE_STATUS && jobId) {
      await updateUploadFileAvailability(jobId, true).catch(() => null);
      if (!isUploadAutoResumeEntryCurrent(entry)) {
        return;
      }
      if (shouldResumeLongJob(hashCheckResponse)) {
        await fetchJson(`/api/resumelongjob/${jobId}`).catch(() => null);
      }
      if (!isUploadAutoResumeEntryCurrent(entry)) {
        return;
      }

      const targetUploadTime = await entry.getUploadTargetTime(
        entry.uploadType,
      );
      if (!isUploadAutoResumeEntryCurrent(entry)) {
        return;
      }
      entry.upload.setTargetUploadTime(targetUploadTime);
      await updateUploadSession(jobId, {
        status: "UPLOADING",
        retryStatus: "UPLOADING",
        offset,
      }).catch(() => null);
      if (!isUploadAutoResumeEntryCurrent(entry)) {
        return;
      }
      cancelUploadAutoResume(entry.key);
      entry.upload.resume(offset);
      notifyUploadOperationLogRefresh(
        UPLOAD_OPERATION_LOG_RESUME_REFRESH_DELAY,
      );
      return;
    }

    if (
      hashCheckResponse.status &&
      BFF_RETRY_PENDING_STATUSES.has(hashCheckResponse.status)
    ) {
      if (jobId) {
        entry.jobId = jobId;
      }
      if (!isUploadAutoResumeEntryCurrent(entry)) {
        return;
      }
      startFileAvailabilityHeartbeat(entry);
      scheduleUploadAutoResume(
        entry,
        resolveBffRetryPendingDelay(hashCheckResponse),
      );
      return;
    }

    if (jobId && jobId !== getCurrentUploadJobId(entry.upload, entry.jobId)) {
      const uploadUrl = getUploadUrlFromResponse(hashCheckResponse);
      const artifactUuid = getArtifactUuidFromResponse(hashCheckResponse);
      if (!uploadUrl || !artifactUuid) {
        throw new Error("Recreated upload job is missing upload target");
      }
      entry.upload.rebindUploadTarget({
        artifactUuid,
        offset,
        realUuid: jobId,
        uploadType: entry.uploadType,
        uploadUrl,
      });
      registerRecreatedUploadActionPolling(hashCheckResponse);
      notifyUploadOperationLogRefresh(
        UPLOAD_OPERATION_LOG_RESUME_REFRESH_DELAY,
      );
      entry.jobId = jobId;
    }

    if (jobId && shouldResumeLongJob(hashCheckResponse)) {
      await fetchJson(`/api/resumelongjob/${jobId}`).catch(() => null);
      if (!isUploadAutoResumeEntryCurrent(entry)) {
        return;
      }
    }

    const targetUploadTime = await entry.getUploadTargetTime(entry.uploadType);
    if (!isUploadAutoResumeEntryCurrent(entry)) {
      return;
    }
    entry.upload.setTargetUploadTime(targetUploadTime);
    if (jobId) {
      void updateUploadSession(jobId, {
        status: "UPLOADING",
        retryStatus: "UPLOADING",
        offset,
      }).catch(() => null);
    }
    cancelUploadAutoResume(entry.key);
    entry.upload.resume(offset);
    notifyUploadOperationLogRefresh(UPLOAD_OPERATION_LOG_RESUME_REFRESH_DELAY);
  } catch {
    if (isUploadAutoResumeEntryCurrent(entry)) {
      scheduleUploadAutoResume(entry);
    }
  }
}

function scheduleUploadAutoResume(
  entry: UploadAutoResumeEntry,
  delayOverride?: number,
) {
  clearEntryTimer(entry);
  const delay = delayOverride ?? getUploadAutoResumeDelay(entry.attempt);
  entry.attempt += 1;
  entry.timer = setTimeout(() => {
    void resumeUpload(entry);
  }, delay);
}

function resumeAllUploadEntries() {
  uploadAutoResumeEntries.forEach((entry) => {
    clearEntryTimer(entry);
    void resumeUpload(entry);
  });
}

function ensureOnlineListener() {
  if (onlineListenerRegistered || typeof window === "undefined") {
    return;
  }
  window.addEventListener("online", resumeAllUploadEntries);
  onlineListenerRegistered = true;
}

function ensurePageLifecycleListener() {
  if (pageLifecycleListenerRegistered || typeof window === "undefined") {
    return;
  }
  window.addEventListener("pagehide", markActiveUploadsWaitingForFile);
  window.addEventListener("beforeunload", markActiveUploadsWaitingForFile);
  pageLifecycleListenerRegistered = true;
}

function getUploadAutoResumeKey(options: UploadAutoResumeOptions) {
  return `${options.uploadType}:${options.jobId ?? ""}:${options.hash}`;
}

function registerUploadAutoResume(
  options: UploadAutoResumeOptions & {
    getUploadTargetTime: (uploadType: UploadTargetTimeType) => Promise<number>;
  },
  context: UploadRecoverableErrorContext,
  delayOverride?: number,
) {
  if (!isUploadAutoResumeError(context.error)) {
    return;
  }

  ensureOnlineListener();
  const key = getUploadAutoResumeKey(options);
  const existingEntry = uploadAutoResumeEntries.get(key);

  if (existingEntry) {
    existingEntry.upload = context.upload;
    existingEntry.jobId = options.jobId;
    existingEntry.hashCheckPath = options.hashCheckPath;
    existingEntry.getUploadTargetTime = options.getUploadTargetTime;
    startFileAvailabilityHeartbeat(existingEntry);
    scheduleUploadAutoResume(existingEntry, delayOverride);
    return;
  }

  const entry: UploadAutoResumeEntry = {
    ...options,
    key,
    attempt: 0,
    upload: context.upload,
  };
  uploadAutoResumeEntries.set(key, entry);
  startFileAvailabilityHeartbeat(entry);
  scheduleUploadAutoResume(entry, delayOverride);
}

export default function useUploadAutoResume() {
  const getUploadTargetTime = useUploadTargetTime();

  return useCallback(
    (options: UploadAutoResumeOptions): Partial<UploadWorkerConfig> => {
      const key = getUploadAutoResumeKey(options);

      return {
        fileHash: options.hash,
        onLaunch: (context) => {
          startActiveFileAvailabilityHeartbeat(
            { ...options, getUploadTargetTime },
            context.upload,
          );
        },
        onRecoverableUploadError: (context) => {
          const jobId = getCurrentUploadJobId(context.upload, options.jobId);
          const currentKey = getUploadAutoResumeKey({ ...options, jobId });
          const replacedJobId = getReplacedUploadJobId(context.error);
          stopActiveFileAvailabilityHeartbeat(options, context.upload);
          if (context.error.localFileUnavailable) {
            cancelUploadAutoResume(key);
            if (currentKey !== key) {
              cancelUploadAutoResume(currentKey);
            }
            void removeUploadFileHandle(options.hash).catch(() => null);
            markUploadLocalFileUnavailable(options, context.upload);
            return;
          }

          if (replacedJobId) {
            const replacedKey = getUploadAutoResumeKey({
              ...options,
              jobId: replacedJobId,
            });
            cancelUploadAutoResume(key);
            if (currentKey !== key && currentKey !== replacedKey) {
              cancelUploadAutoResume(currentKey);
            }
            registerUploadAutoResume(
              { ...options, getUploadTargetTime, jobId: replacedJobId },
              context,
              0,
            );
            return;
          }

          registerUploadAutoResume(
            { ...options, getUploadTargetTime, jobId },
            context,
          );
        },
        onManualPause: (context) => {
          const jobId = getCurrentUploadJobId(context.upload, options.jobId);
          const currentKey = getUploadAutoResumeKey({ ...options, jobId });
          stopActiveFileAvailabilityHeartbeat(options, context.upload);
          cancelUploadAutoResume(key);
          if (currentKey !== key) {
            cancelUploadAutoResume(currentKey);
          }
          void updateUploadSession(jobId, {
            status: "PAUSED",
            fileAvailable: false,
            fileAvailableUntil: null,
            nextRetryAt: null,
          }).catch(() => null);
        },
        onDestroy: (context) => {
          const jobId = getCurrentUploadJobId(context.upload, options.jobId);
          const currentKey = getUploadAutoResumeKey({ ...options, jobId });
          stopActiveFileAvailabilityHeartbeat(options, context.upload);
          cancelUploadAutoResume(key);
          if (currentKey !== key) {
            cancelUploadAutoResume(currentKey);
          }
          void reportUploadFileAvailability(jobId, false);
          void removeUploadFileHandle(options.hash).catch(() => null);
        },
        onComplete: (context) => {
          const jobId = getCurrentUploadJobId(context.upload, options.jobId);
          const currentKey = getUploadAutoResumeKey({ ...options, jobId });
          stopActiveFileAvailabilityHeartbeat(options, context.upload);
          cancelUploadAutoResume(key);
          if (currentKey !== key) {
            cancelUploadAutoResume(currentKey);
          }
          void updateUploadSession(jobId, {
            status: "COMPLETED",
          }).catch(() => null);
          void removeUploadFileHandle(options.hash).catch(() => null);
        },
      };
    },
    [getUploadTargetTime],
  );
}
