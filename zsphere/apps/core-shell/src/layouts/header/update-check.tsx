import { gql, useLazyQuery } from "@apollo/client";
import { Alert, Button, Markdown } from "@zstack/design";
import { Icon } from "@zstack/icon";
import { DialogBase, Spinner } from "@zstack/zsphere-design-biz";
import {
  type ComponentProps,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";

import { useUserIdentity } from "./hooks/use-user-identity";

import style from "./update-check.module.less";

const CHECK_TELEMETRY_UPDATE = gql`
  query CheckTelemetryUpdateForUpdateCheck {
    checkTelemetryUpdate {
      version
      currentVersion
      releaseNotesZh
      releaseNotesEn
    }
  }
`;

const UNKNOWN_VERSION = "--";

type DialogPhase = "confirm" | "checking" | "result";

interface TelemetryUpdateInventory {
  version?: string | null;
  currentVersion?: string | null;
  releaseNotesZh?: string | null;
  releaseNotesEn?: string | null;
}

interface TelemetryUpdateQueryData {
  checkTelemetryUpdate?: TelemetryUpdateInventory | null;
}

const AUTO_CHECKED_SESSION_ID_KEY =
  "zsphere.telemetry.update.autoCheckedSessionId";

const isAutoCheckedSession = (sessionId: string) => {
  try {
    return (
      window.sessionStorage.getItem(AUTO_CHECKED_SESSION_ID_KEY) === sessionId
    );
  } catch {
    return false;
  }
};

const markAutoCheckedSession = (sessionId: string) => {
  try {
    window.sessionStorage.setItem(AUTO_CHECKED_SESSION_ID_KEY, sessionId);
  } catch {
    // Ignore unavailable sessionStorage; the in-memory guard still prevents duplicate checks.
  }
};

const getUpdateInfoFromResult = (result?: {
  data?: TelemetryUpdateQueryData | null;
  error?: Error;
  errors?: readonly { message: string }[];
}) => {
  if (result?.error) {
    throw result.error;
  }
  if (result?.errors?.length) {
    throw new Error(result.errors.map(({ message }) => message).join("; "));
  }

  const inventory = result?.data?.checkTelemetryUpdate;
  if (!inventory?.version?.trim()) {
    throw new Error("Telemetry update response is missing its version");
  }

  return inventory;
};

const normalizeVersion = (version?: string | null) => {
  const trimmed = version?.trim();

  if (!trimmed) {
    return UNKNOWN_VERSION;
  }

  return trimmed.startsWith("v") ? trimmed : `v${trimmed}`;
};

const getVersionParts = (version?: string | null) =>
  version
    ?.replace(/^v/i, "")
    .split(".")
    .map((part) => Number.parseInt(part, 10))
    .filter((part) => Number.isFinite(part)) ?? [];

const isNewerVersion = (
  latestVersion?: string | null,
  currentVersion?: string | null,
) => {
  const latestParts = getVersionParts(latestVersion);
  const currentParts = getVersionParts(currentVersion);

  if (!latestParts.length || !currentParts.length) {
    return true;
  }

  const length = Math.max(latestParts.length, currentParts.length);

  for (let index = 0; index < length; index += 1) {
    const latestPart = latestParts[index] ?? 0;
    const currentPart = currentParts[index] ?? 0;

    if (latestPart > currentPart) {
      return true;
    }

    if (latestPart < currentPart) {
      return false;
    }
  }

  return false;
};

const ALLOWED_LINK_PROTOCOLS: Record<string, true> = {
  "http:": true,
  "https:": true,
  "mailto:": true,
};
const ALLOWED_MEDIA_PROTOCOLS: Record<string, true> = {
  "http:": true,
  "https:": true,
};

const FENCE_OPEN_RE = /^[ \t]{0,3}(`{3,}|~{3,})/;
const LIST_ITEM_LINE_RE = /^[ \t]*(?:[-*+]|\d+[.)])\s+/;
const CN_SECTION_HEADING_RE = /^[一二三四五六七八九十百]+[、.]\s*\S/;

const normalizeReleaseNotes = (releaseNotes?: string | null) => {
  if (!releaseNotes?.trim()) {
    return "";
  }

  const lines = releaseNotes
    .replace(/\r\n?/g, "\n")
    .replace(/^(?:[ \t]*\n)+|(?:\n[ \t]*)+$/g, "")
    .split("\n");
  const normalized: string[] = [];
  let activeFence: { char: string; length: number } | null = null;
  let inList = false;

  for (const line of lines) {
    const fenceMatch = FENCE_OPEN_RE.exec(line);
    if (!activeFence && fenceMatch) {
      const marker = fenceMatch[1];
      activeFence = { char: marker[0], length: marker.length };
      inList = false;
      normalized.push(line);
      continue;
    }

    if (activeFence) {
      const closeMatch = FENCE_OPEN_RE.exec(line);
      if (
        closeMatch &&
        closeMatch[1][0] === activeFence.char &&
        closeMatch[1].length >= activeFence.length &&
        line.slice(closeMatch[0].length).trim() === ""
      ) {
        activeFence = null;
      }
      normalized.push(line);
      continue;
    }

    if (!line.trim()) {
      inList = false;
      normalized.push(line);
      continue;
    }

    if (inList && CN_SECTION_HEADING_RE.test(line)) {
      normalized.push("");
      inList = false;
    } else if (LIST_ITEM_LINE_RE.test(line)) {
      inList = true;
    }

    normalized.push(line);
  }

  return normalized.join("\n");
};

const sanitizeReleaseNoteUrl = (url: string, key: string) => {
  const trimmed = url.trim();
  if (!trimmed) {
    return "";
  }

  try {
    const parsed = new URL(trimmed);
    const allowedProtocols =
      key === "href" ? ALLOWED_LINK_PROTOCOLS : ALLOWED_MEDIA_PROTOCOLS;
    return Object.prototype.hasOwnProperty.call(
      allowedProtocols,
      parsed.protocol,
    )
      ? parsed.href
      : "";
  } catch {
    return "";
  }
};

type ReleaseNotesMarkdownComponents = NonNullable<
  ComponentProps<typeof Markdown>["components"]
>;

const releaseNotesMarkdownComponents: ReleaseNotesMarkdownComponents = {
  a: ({ children, href, title }) => {
    if (!href) {
      return <span>{children}</span>;
    }

    const isExternalHttp =
      href.startsWith("http://") || href.startsWith("https://");

    return (
      <a
        href={href}
        title={title}
        target={isExternalHttp ? "_blank" : undefined}
        rel={isExternalHttp ? "noopener noreferrer" : undefined}
      >
        {children}
      </a>
    );
  },
  img: ({ alt, src, title }) => {
    if (!src) {
      return alt ? <span>{alt}</span> : null;
    }

    return <img src={src} alt={alt ?? ""} title={title} loading="lazy" />;
  },
  table: ({ children }) => (
    <div className={style.releaseNotesTableWrapper}>
      <table>{children}</table>
    </div>
  ),
};

const UpdateCheck = () => {
  const intl = useIntl();
  const { isSystemAdmin, sessionId } = useUserIdentity();
  const [visible, setVisible] = useState(false);
  const [dialogPhase, setDialogPhase] = useState<DialogPhase>("confirm");
  const [checkFailed, setCheckFailed] = useState(false);
  const [checkedUpdateInfo, setCheckedUpdateInfo] =
    useState<TelemetryUpdateInventory>();
  const autoCheckedSessionRef = useRef<string | null>(null);
  const checkInFlightRef = useRef<{
    sessionId: string | undefined;
    promise: Promise<TelemetryUpdateInventory>;
  } | null>(null);
  const [checkUpdate, updateQuery] = useLazyQuery<{
    checkTelemetryUpdate: TelemetryUpdateInventory;
  }>(CHECK_TELEMETRY_UPDATE, {
    fetchPolicy: "network-only",
  });
  const updateInfo =
    checkedUpdateInfo ?? updateQuery.data?.checkTelemetryUpdate;
  const currentVersion = updateInfo?.currentVersion;
  const latestVersion = updateInfo?.version;
  const releaseNotes = intl.locale.toLowerCase().startsWith("zh")
    ? updateInfo?.releaseNotesZh
    : updateInfo?.releaseNotesEn;
  const releaseNotesContent = useMemo(
    () => normalizeReleaseNotes(releaseNotes),
    [releaseNotes],
  );
  const currentVersionLabel = normalizeVersion(currentVersion);
  const latestVersionLabel = normalizeVersion(latestVersion);
  const isChecking = dialogPhase === "checking";
  const showResult = dialogPhase === "result";
  const hasNewVersion = useMemo(
    () => isNewerVersion(latestVersion, currentVersion),
    [currentVersion, latestVersion],
  );
  const hasUpdateInfo = Boolean(updateInfo);
  const hasCheckError =
    showResult &&
    !isChecking &&
    (checkFailed || (Boolean(updateQuery.called) && !hasUpdateInfo));
  const widthClassName =
    showResult && hasUpdateInfo && hasNewVersion ? "w-150" : "w-[520px]";

  const checkOnce = useCallback(
    (retry = false) => {
      const activeCheck = checkInFlightRef.current;
      if (activeCheck && activeCheck.sessionId === sessionId) {
        return activeCheck.promise;
      }

      const promise = (async () => {
        try {
          return getUpdateInfoFromResult(await checkUpdate());
        } catch (error) {
          if (!retry) {
            throw error;
          }
          return getUpdateInfoFromResult(await checkUpdate());
        }
      })().finally(() => {
        if (checkInFlightRef.current?.promise === promise) {
          checkInFlightRef.current = null;
        }
      });
      checkInFlightRef.current = { sessionId, promise };

      return promise;
    },
    [checkUpdate, sessionId],
  );

  useEffect(() => {
    if (!sessionId) {
      return;
    }

    if (
      autoCheckedSessionRef.current === sessionId ||
      isAutoCheckedSession(sessionId)
    ) {
      return;
    }

    autoCheckedSessionRef.current = sessionId;
    markAutoCheckedSession(sessionId);
    let canceled = false;

    void checkOnce(true)
      .then((nextUpdateInfo) => {
        if (canceled) {
          return;
        }

        setCheckedUpdateInfo(nextUpdateInfo);
        setCheckFailed(false);

        if (
          isNewerVersion(nextUpdateInfo.version, nextUpdateInfo.currentVersion)
        ) {
          setDialogPhase("result");
          setVisible(true);
        }
      })
      .catch(() => {
        // Auto check is intentionally silent after one retry.
      });

    return () => {
      canceled = true;
    };
  }, [checkOnce, sessionId]);

  if (!isSystemAdmin && !visible) {
    return null;
  }

  const queryVersion = () => {
    setCheckFailed(false);
    setDialogPhase("checking");
    void checkOnce()
      .then((nextUpdateInfo) => {
        setCheckedUpdateInfo(nextUpdateInfo);
      })
      .catch(() => {
        setCheckFailed(true);
      })
      .finally(() => {
        setDialogPhase("result");
      });
  };

  const openDialog = () => {
    if (isChecking) {
      return;
    }

    setVisible(true);
    setDialogPhase("confirm");
  };

  const closeDialog = () => {
    if (isChecking) {
      return;
    }

    setVisible(false);
    setDialogPhase("confirm");
  };

  const footer =
    dialogPhase === "confirm" ? (
      <div className={style.footer}>
        <Button variant="subtle" onClick={closeDialog}>
          {intl.formatMessage({
            id: "cancel",
            defaultMessage: "Cancel",
          })}
        </Button>
        <Button variant="primary" onClick={queryVersion}>
          {intl.formatMessage({
            id: "telemetry.version.confirm.action",
            defaultMessage: "Confirm and Check for Updates",
          })}
        </Button>
      </div>
    ) : isChecking ? null : hasCheckError ? (
      <div className={style.footer}>
        <Button variant="subtle" onClick={closeDialog}>
          {intl.formatMessage({
            id: "telemetry.version.dialog.close",
            defaultMessage: "Close",
          })}
        </Button>
        <Button variant="primary" onClick={queryVersion}>
          {intl.formatMessage({
            id: "telemetry.action.retry",
            defaultMessage: "Try Again",
          })}
        </Button>
      </div>
    ) : (
      <div className={style.footer}>
        <Button variant="primary" onClick={closeDialog}>
          {intl.formatMessage({
            id: "telemetry.version.dialog.close",
            defaultMessage: "Close",
          })}
        </Button>
      </div>
    );

  return (
    <>
      {isSystemAdmin && (
        <button
          className={style.trigger}
          type="button"
          disabled={isChecking}
          onClick={openDialog}
        >
          <Icon className={style.triggerIcon} type="refresh" />
          <span>
            {intl.formatMessage({
              id: "telemetry.version.action.check",
              defaultMessage: "Check for Updates",
            })}
          </span>
        </button>
      )}

      <DialogBase
        title={intl.formatMessage({
          id: "telemetry.version.dialog.title",
          defaultMessage: "Check for Updates",
        })}
        visible={visible}
        setVisible={(nextVisible) => {
          if (!nextVisible) {
            closeDialog();
          }
        }}
        widthClassName={widthClassName}
        bodyClassName={style.body}
        footer={footer}
      >
        <div className={style.content}>
          {dialogPhase === "confirm" && (
            <div className={style.confirmContent}>
              <p className={style.confirmVersion}>
                <span className={style.confirmVersionLabel}>
                  {intl.formatMessage({
                    id: "telemetry.version.confirm.currentVersion",
                    defaultMessage: "Current Version:",
                  })}
                </span>
                <span>{currentVersionLabel}</span>
              </p>
              <p className={style.confirmDescription}>
                {intl.formatMessage({
                  id: "telemetry.version.confirm.description",
                  defaultMessage:
                    "The system will compare the current cluster version with the official latest version. Update checks only report anonymized version and device identifiers processed locally, and do not include hostnames, IP addresses, or business data.",
                })}
              </p>
            </div>
          )}

          {isChecking && (
            <div className={style.loading} aria-live="polite" aria-busy="true">
              <Spinner spinning />
              <span>
                {intl.formatMessage({
                  id: "telemetry.version.loading",
                  defaultMessage: "Checking for updates...",
                })}
              </span>
            </div>
          )}

          {hasCheckError && (
            <div className={style.errorContent}>
              <p className={style.resultCurrentVersion}>
                <span className={style.resultCurrentVersionLabel}>
                  {intl.formatMessage({
                    id: "telemetry.version.confirm.currentVersion",
                    defaultMessage: "Current Version:",
                  })}
                </span>
                <span className={style.resultCurrentVersionValue}>
                  {currentVersionLabel}
                </span>
              </p>

              <div className={style.errorAlert} role="alert">
                <Icon
                  className={style.errorIcon}
                  type="alert-triangle-fill"
                  aria-hidden
                />
                <div className={style.error}>
                  {intl.formatMessage({
                    id: "telemetry.version.query.error",
                    defaultMessage: "Update check failed. Try again later.",
                  })}
                </div>
              </div>
              <p className={style.errorDescription}>
                {intl.formatMessage({
                  id: "telemetry.version.query.error.description",
                  defaultMessage:
                    "Unable to connect to the update server. Check the network and try again.",
                })}
              </p>
            </div>
          )}

          {!hasCheckError &&
            showResult &&
            !isChecking &&
            hasUpdateInfo &&
            (hasNewVersion ? (
              <>
                <Alert className={style.status} variant="info">
                  {intl.formatMessage({
                    id: "telemetry.version.newVersion",
                    defaultMessage:
                      "New version available. Upgrade is recommended.",
                  })}
                </Alert>

                <div className={style.versionPanel}>
                  <div className={style.versionItem}>
                    <span className={style.versionLabel}>
                      {intl.formatMessage({
                        id: "telemetry.version.current",
                        defaultMessage: "Current Version",
                      })}
                    </span>
                    <span className={style.versionValue}>
                      {currentVersionLabel}
                    </span>
                  </div>
                  <div className={style.arrow} aria-hidden>
                    &gt;
                  </div>
                  <div className={style.versionItem}>
                    <span className={style.versionLabel}>
                      {intl.formatMessage({
                        id: "telemetry.version.latest",
                        defaultMessage: "Latest Version",
                      })}
                    </span>
                    <span className={`${style.versionValue} ${style.latest}`}>
                      {latestVersionLabel}
                    </span>
                  </div>
                </div>

                {releaseNotesContent && (
                  <section className={style.releaseNotes}>
                    <h3 className={style.releaseNotesTitle}>
                      {intl.formatMessage({
                        id: "telemetry.version.releaseNotes",
                        defaultMessage: "Release Notes",
                      })}
                    </h3>
                    <div className={style.releaseNotesBody}>
                      <Markdown
                        className={style.releaseNotesMarkdown}
                        urlTransform={sanitizeReleaseNoteUrl}
                        components={releaseNotesMarkdownComponents}
                      >
                        {releaseNotesContent}
                      </Markdown>
                    </div>
                  </section>
                )}
              </>
            ) : (
              <>
                <p className={style.resultCurrentVersion}>
                  <span className={style.resultCurrentVersionLabel}>
                    {intl.formatMessage({
                      id: "telemetry.version.confirm.currentVersion",
                      defaultMessage: "Current Version:",
                    })}
                  </span>
                  <span className={style.resultCurrentVersionValue}>
                    {currentVersionLabel}
                  </span>
                </p>

                <Alert className={style.status} variant="positive">
                  {intl.formatMessage({
                    id: "telemetry.version.currentLatestSimple",
                    defaultMessage:
                      "The current version is already the latest version.",
                  })}
                </Alert>
              </>
            ))}
        </div>
      </DialogBase>
    </>
  );
};

export default UpdateCheck;
