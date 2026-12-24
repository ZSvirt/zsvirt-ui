import { Button, InfoPopover } from "@zstack/design";
import { Icon } from "@zstack/icon";
import { cn } from "@zstack/utils";
import { openZsvUploadConfirmModal } from "@zstack/zsphere-components";
import {
  cleanupExpiredUploadFileHandles,
  getUploadFileHandle,
  notifyUploadOperationLogRefresh,
  queryUploadFileReadPermission,
  removeUploadFileHandle,
  requestUploadFileReadPermission,
  type StoredUploadFileHandle,
  useResume,
  useResumableUploadSessions,
} from "@zstack/zsphere-hooks";
import type {
  UploadSession,
  UploadSessionStatus,
  UploadSessionType,
} from "@zstack/zsphere-hooks";
import { formatBytesToSize } from "@zstack/zsphere-utils";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { type IntlShape, useIntl } from "react-intl";
import { useNavigate } from "react-router";

import {
  buildUploadResumeOperationLog,
  getHeaderResumableUploadSessions,
  getUploadSessionDisplayName,
  getUploadSessionProgressLabel,
  getUploadSessionProgressPercent,
  isAutoContinuableUploadSession,
} from "./upload-resume-entry-utils";

import style from "./style.module.less";

const MAX_VISIBLE_SESSIONS = 3;
const AUTO_CONTINUE_IDLE_TIMEOUT = 5 * 1000;
const IDLE_FALLBACK_DELAY_MS = 250;

const getUploadSessionKey = (session: UploadSession) =>
  `${session.longJobUuid}:${session.hash}`;

const scheduleIdleTask = (task: () => void) => {
  if (typeof window !== "undefined" && "requestIdleCallback" in window) {
    window.requestIdleCallback(task, {
      timeout: AUTO_CONTINUE_IDLE_TIMEOUT,
    });
    return;
  }

  window.setTimeout(task, IDLE_FALLBACK_DELAY_MS);
};

const isStoredHandleFileMatched = (session: UploadSession, file: File) => {
  if (session.fileName && session.fileName !== file.name) {
    return false;
  }
  if (typeof session.fileSize === "number" && session.fileSize !== file.size) {
    return false;
  }
  if (
    typeof session.lastModified === "number" &&
    typeof file.lastModified === "number" &&
    session.lastModified !== file.lastModified
  ) {
    return false;
  }
  return true;
};

const getUploadTypeMessage = (
  intl: IntlShape,
  uploadType: UploadSessionType,
) => {
  switch (uploadType) {
    case "image":
      return intl.formatMessage({
        id: "header.uploadResume.type.image",
        defaultMessage: "镜像",
      });
    case "storagePackage":
      return intl.formatMessage({
        id: "header.uploadResume.type.storagePackage",
        defaultMessage: "软件包",
      });
    case "migrationServicePackage":
      return intl.formatMessage({
        id: "header.uploadResume.type.migrationServicePackage",
        defaultMessage: "迁移服务包",
      });
    case "platformServicePackage":
      return intl.formatMessage({
        id: "header.uploadResume.type.platformServicePackage",
        defaultMessage: "平台服务包",
      });
  }
};

const getUploadStatusMessage = (
  intl: IntlShape,
  status: UploadSessionStatus,
) => {
  switch (status) {
    case "WAITING_FOR_FILE":
      return intl.formatMessage({
        id: "header.uploadResume.status.waitingForFile",
        defaultMessage: "待继续",
      });
    case "PAUSED":
      return intl.formatMessage({
        id: "header.uploadResume.status.paused",
        defaultMessage: "已暂停",
      });
    default:
      return null;
  }
};

const UploadResumeEntry: React.FC = () => {
  const intl = useIntl();
  const navigate = useNavigate();
  const resume = useResume({ openConfirmModal: openZsvUploadConfirmModal });
  const { sessions: resumableSessions, refreshUploadSessions } =
    useResumableUploadSessions();
  const [open, setOpen] = useState(false);
  const uploadFileHandleMapRef = useRef<Map<string, StoredUploadFileHandle>>(
    new Map(),
  );
  const readableUploadFileMapRef = useRef<Map<string, File>>(new Map());
  const probingUploadFileHandleHashRef = useRef<Set<string>>(new Set());
  const autoContinuingUploadSessionKeyRef = useRef<Set<string>>(new Set());
  const activeContinuingUploadSessionKeyRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const sessions = useMemo(
    () => getHeaderResumableUploadSessions(resumableSessions),
    [resumableSessions],
  );

  useEffect(() => {
    scheduleIdleTask(() => {
      if (!mountedRef.current) {
        return;
      }
      void cleanupExpiredUploadFileHandles().catch(() => null);
    });

    return () => {
      mountedRef.current = false;
    };
  }, []);

  const continueWithFile = useCallback(
    async (session: UploadSession, file: File) => {
      const sessionKey = getUploadSessionKey(session);
      const activeSessionKey = activeContinuingUploadSessionKeyRef.current;
      if (activeSessionKey && activeSessionKey !== sessionKey) {
        return false;
      }

      activeContinuingUploadSessionKeyRef.current = sessionKey;
      try {
        const uploadControl = resume(buildUploadResumeOperationLog(session));
        const resumed = await uploadControl.goingOnWithFile(file, {
          silentMismatch: false,
        });
        if (resumed) {
          notifyUploadOperationLogRefresh();
          void refreshUploadSessions({ force: true });
        } else if (activeContinuingUploadSessionKeyRef.current === sessionKey) {
          activeContinuingUploadSessionKeyRef.current = null;
        }
        return resumed;
      } catch (error) {
        if (activeContinuingUploadSessionKeyRef.current === sessionKey) {
          activeContinuingUploadSessionKeyRef.current = null;
        }
        throw error;
      }
    },
    [refreshUploadSessions, resume],
  );

  const reserveContinueSlot = useCallback((session: UploadSession) => {
    const sessionKey = getUploadSessionKey(session);
    const activeSessionKey = activeContinuingUploadSessionKeyRef.current;
    if (activeSessionKey && activeSessionKey !== sessionKey) {
      return null;
    }
    activeContinuingUploadSessionKeyRef.current = sessionKey;
    return sessionKey;
  }, []);

  const releaseContinueSlot = useCallback((sessionKey: string) => {
    if (activeContinuingUploadSessionKeyRef.current === sessionKey) {
      activeContinuingUploadSessionKeyRef.current = null;
    }
  }, []);

  useEffect(() => {
    let canceled = false;
    const nextHashes = new Set(sessions.map((session) => session.hash));
    const nextSessionKeys = new Set(
      sessions.map((session) => `${session.longJobUuid}:${session.hash}`),
    );

    for (const hash of uploadFileHandleMapRef.current.keys()) {
      if (!nextHashes.has(hash)) {
        uploadFileHandleMapRef.current.delete(hash);
        readableUploadFileMapRef.current.delete(hash);
      }
    }
    for (const hash of probingUploadFileHandleHashRef.current) {
      if (!nextHashes.has(hash)) {
        probingUploadFileHandleHashRef.current.delete(hash);
      }
    }
    for (const sessionKey of autoContinuingUploadSessionKeyRef.current) {
      if (!nextSessionKeys.has(sessionKey)) {
        autoContinuingUploadSessionKeyRef.current.delete(sessionKey);
      }
    }
    if (
      activeContinuingUploadSessionKeyRef.current &&
      !nextSessionKeys.has(activeContinuingUploadSessionKeyRef.current)
    ) {
      activeContinuingUploadSessionKeyRef.current = null;
    }

    sessions.forEach((session) => {
      if (
        !session.hash ||
        uploadFileHandleMapRef.current.has(session.hash) ||
        probingUploadFileHandleHashRef.current.has(session.hash)
      ) {
        return;
      }

      probingUploadFileHandleHashRef.current.add(session.hash);
      scheduleIdleTask(() => {
        if (canceled) {
          probingUploadFileHandleHashRef.current.delete(session.hash);
          return;
        }

        void getUploadFileHandle(session.hash)
          .then(async (storedHandle) => {
            if (canceled || !storedHandle) {
              console.info("[upload-resume] stored file handle not found", {
                fileName: session.fileName,
                hash: session.hash,
                longJobUuid: session.longJobUuid,
              });
              return;
            }

            uploadFileHandleMapRef.current.set(session.hash, storedHandle);
            readableUploadFileMapRef.current.delete(session.hash);
            const hasReadPermission = await queryUploadFileReadPermission(
              storedHandle.handle,
            );
            if (canceled) {
              return;
            }

            if (!hasReadPermission) {
              console.info(
                "[upload-resume] stored file handle found without permission",
                {
                  fileName: session.fileName,
                  hash: session.hash,
                  longJobUuid: session.longJobUuid,
                  storedFileName: storedHandle.fileName,
                },
              );
              return;
            }

            try {
              const file = await storedHandle.handle.getFile();
              if (canceled) {
                return;
              }

              console.info("[upload-resume] stored file handle is readable", {
                fileName: session.fileName,
                hash: session.hash,
                longJobUuid: session.longJobUuid,
                matched: isStoredHandleFileMatched(session, file),
                readFileName: file.name,
                readFileSize: file.size,
                readLastModified: file.lastModified,
              });
              if (isStoredHandleFileMatched(session, file)) {
                readableUploadFileMapRef.current.set(session.hash, file);
                const autoContinueKey = getUploadSessionKey(session);
                if (
                  isAutoContinuableUploadSession(session) &&
                  !autoContinuingUploadSessionKeyRef.current.has(
                    autoContinueKey,
                  ) &&
                  !activeContinuingUploadSessionKeyRef.current
                ) {
                  console.info(
                    "[upload-resume] auto continue stored file handle",
                    {
                      fileName: session.fileName,
                      hash: session.hash,
                      longJobUuid: session.longJobUuid,
                      storedFileName: storedHandle.fileName,
                    },
                  );
                  const reservedSessionKey = reserveContinueSlot(session);
                  if (!reservedSessionKey) {
                    return;
                  }
                  autoContinuingUploadSessionKeyRef.current.add(
                    autoContinueKey,
                  );
                  scheduleIdleTask(() => {
                    if (
                      !mountedRef.current ||
                      !autoContinuingUploadSessionKeyRef.current.has(
                        autoContinueKey,
                      )
                    ) {
                      releaseContinueSlot(reservedSessionKey);
                      return;
                    }
                    void continueWithFile(session, file)
                      .then((resumed) => {
                        if (!resumed) {
                          autoContinuingUploadSessionKeyRef.current.delete(
                            autoContinueKey,
                          );
                          releaseContinueSlot(reservedSessionKey);
                        }
                      })
                      .catch(() => {
                        autoContinuingUploadSessionKeyRef.current.delete(
                          autoContinueKey,
                        );
                        releaseContinueSlot(reservedSessionKey);
                      });
                  });
                }
              } else {
                uploadFileHandleMapRef.current.delete(session.hash);
                readableUploadFileMapRef.current.delete(session.hash);
                void removeUploadFileHandle(session.hash).catch(() => null);
              }
            } catch {
              console.info("[upload-resume] stored file handle read failed", {
                fileName: session.fileName,
                hash: session.hash,
                longJobUuid: session.longJobUuid,
                storedFileName: storedHandle.fileName,
              });
              // Stored handles can become unreadable without user action.
            }
          })
          .finally(() => {
            probingUploadFileHandleHashRef.current.delete(session.hash);
          });
      });
    });

    return () => {
      canceled = true;
    };
  }, [continueWithFile, releaseContinueSlot, reserveContinueSlot, sessions]);

  const visibleSessions = useMemo(
    () => sessions.slice(0, MAX_VISIBLE_SESSIONS),
    [sessions],
  );
  const hiddenSessionCount = Math.max(
    0,
    sessions.length - visibleSessions.length,
  );

  const tooltipTitle = intl.formatMessage(
    {
      id: "header.uploadResume.tooltip",
      defaultMessage: "There are {count} upload tasks pending",
    },
    { count: sessions.length },
  );

  const continueWithStoredHandle = useCallback(
    async (session: UploadSession) => {
      const fallbackToManualSelect = () => {
        const uploadControl = resume(buildUploadResumeOperationLog(session));
        uploadControl.goingOn({
          onResumeStarted: () => {
            void refreshUploadSessions({ force: true });
          },
        });
        return false;
      };

      const readableFile = readableUploadFileMapRef.current.get(session.hash);
      if (readableFile) {
        if (!reserveContinueSlot(session)) {
          return false;
        }
        try {
          const resumed = await continueWithFile(session, readableFile);
          if (resumed) {
            return true;
          }
        } catch {
          // Cached files can fail to resume if the backend session has changed.
        }
        releaseContinueSlot(getUploadSessionKey(session));
        return fallbackToManualSelect();
      }

      const storedHandle = uploadFileHandleMapRef.current.get(session.hash);
      if (!storedHandle) {
        return fallbackToManualSelect();
      }

      try {
        const permitted = await requestUploadFileReadPermission(
          storedHandle.handle,
        );
        if (!permitted) {
          return fallbackToManualSelect();
        }

        const file = await storedHandle.handle.getFile();
        console.info(
          "[upload-resume] stored file handle checked before resume",
          {
            fileName: session.fileName,
            hash: session.hash,
            longJobUuid: session.longJobUuid,
            matched: isStoredHandleFileMatched(session, file),
            readFileName: file.name,
            readFileSize: file.size,
            readLastModified: file.lastModified,
          },
        );

        if (!isStoredHandleFileMatched(session, file)) {
          uploadFileHandleMapRef.current.delete(session.hash);
          readableUploadFileMapRef.current.delete(session.hash);
          void removeUploadFileHandle(session.hash).catch(() => null);
          return fallbackToManualSelect();
        }

        if (!reserveContinueSlot(session)) {
          return false;
        }
        const resumed = await continueWithFile(session, file);
        if (resumed) {
          return true;
        }
        releaseContinueSlot(getUploadSessionKey(session));
      } catch {
        // Stored handles can expire, lose permission, or point to moved files.
        releaseContinueSlot(getUploadSessionKey(session));
      }

      return fallbackToManualSelect();
    },
    [
      continueWithFile,
      refreshUploadSessions,
      releaseContinueSlot,
      reserveContinueSlot,
      resume,
    ],
  );

  const handleContinue = (session: UploadSession) => {
    void continueWithStoredHandle(session);
    setOpen(false);
  };

  const handleViewAll = () => {
    setOpen(false);
    navigate("/virtualization-monitoring-om/operation-log");
  };

  if (sessions.length === 0) {
    return null;
  }

  const content = (
    <div className={style.uploadResumePopover}>
      <div className={style.uploadResumeSummary}>
        {intl.formatMessage(
          {
            id: "header.uploadResume.summary",
            defaultMessage:
              "{count} tasks need attention. Reselect the local file before resuming upload.",
          },
          { count: sessions.length },
        )}
      </div>
      <div className={style.uploadResumeList}>
        {visibleSessions.map((session) => {
          const progress = getUploadSessionProgressPercent(session);
          const progressLabel = getUploadSessionProgressLabel(session);
          const progressBarPercent =
            progress === undefined
              ? 0
              : progress === 0 && (session.offset || 0) > 0
                ? 1
                : progress;
          const typeMessage = getUploadTypeMessage(intl, session.uploadType);
          const statusMessage = getUploadStatusMessage(intl, session.status);

          return (
            <div className={style.uploadResumeItem} key={session.longJobUuid}>
              <div className={style.uploadResumeItemMain}>
                <div className={style.uploadResumeTitleRow}>
                  {statusMessage ? (
                    <span className={style.uploadResumeStatus}>
                      {statusMessage}
                    </span>
                  ) : null}
                  <div
                    className={style.uploadResumeFileName}
                    title={getUploadSessionDisplayName(session)}
                  >
                    {getUploadSessionDisplayName(session)}
                  </div>
                </div>
                <div className={style.uploadResumeMeta}>
                  <span>{typeMessage}</span>
                  {session.fileSize ? (
                    <>
                      <span className={style.uploadResumeDot} />
                      <span>
                        {intl.formatMessage(
                          {
                            id: "header.uploadResume.size",
                            defaultMessage: "Uploaded {uploaded} / {total}",
                          },
                          {
                            uploaded: formatBytesToSize(session.offset || 0),
                            total: formatBytesToSize(session.fileSize),
                          },
                        )}
                      </span>
                    </>
                  ) : null}
                  {progressLabel ? (
                    <>
                      <span className={style.uploadResumeDot} />
                      <span>{progressLabel}</span>
                    </>
                  ) : null}
                </div>
                {session.fileSize ? (
                  <div aria-hidden className={style.uploadResumeProgressTrack}>
                    <span
                      className={style.uploadResumeProgressBar}
                      style={{ width: `${progressBarPercent}%` }}
                    />
                  </div>
                ) : null}
              </div>
              <Button
                size="sm"
                variant="secondary"
                className={style.uploadResumeAction}
                onClick={() => handleContinue(session)}
              >
                {intl.formatMessage({
                  id: "operationLog.upload.selectFileToContinue",
                  defaultMessage: "Select File to Continue",
                })}
              </Button>
            </div>
          );
        })}
      </div>
      {hiddenSessionCount > 0 ? (
        <div className={style.uploadResumeMore}>
          {intl.formatMessage(
            {
              id: "header.uploadResume.more",
              defaultMessage: "{count} more upload tasks",
            },
            { count: hiddenSessionCount },
          )}
        </div>
      ) : null}
      <Button
        className={style.uploadResumeFooter}
        onClick={handleViewAll}
        type="button"
      >
        {intl.formatMessage({
          id: "header.uploadResume.viewAll",
          defaultMessage: "Go to Task List to View Upload Records",
        })}
      </Button>
    </div>
  );

  const trigger = (
    <Button
      aria-label={tooltipTitle}
      className={cn(
        style.uploadResumeTrigger,
        open && style.uploadResumeTriggerActive,
      )}
      title={tooltipTitle}
      type="button"
    >
      <Icon className={style.uploadResumeIcon} type="cloud-upload" />
      <span>
        {intl.formatMessage({
          id: "header.uploadResume.trigger",
          defaultMessage: "Pending Uploads",
        })}
      </span>
      <span className={style.uploadResumeCount}>{sessions.length}</span>
    </Button>
  );

  return (
    <InfoPopover
      align="end"
      content={content}
      contentClassName={style.uploadResumePopoverContent}
      maxWidth={420}
      open={open}
      onOpenChange={setOpen}
      side="bottom"
      showArrow={false}
      title={intl.formatMessage({
        id: "header.uploadResume.title",
        defaultMessage: "Pending Upload Tasks",
      })}
      trigger={trigger}
      triggerAriaLabel={tooltipTitle}
      triggerMode="click"
    />
  );
};

export default UploadResumeEntry;
