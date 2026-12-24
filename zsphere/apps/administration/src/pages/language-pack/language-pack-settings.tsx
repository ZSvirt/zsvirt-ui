import {
  Alert,
  Badge,
  Button,
  DialogBanner,
  DialogDescription,
  FileUploadSingle,
  Form,
  FormDescription,
  FormField,
  FormItem,
  FormMessage,
} from "@zstack/design";
import {
  FieldStack,
  InputField,
  SelectField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { IconDownload, IconFileText, IconUpload } from "@zstack/icon";
import { DialogBase, DialogForm } from "@zstack/zsphere-design-biz";
import { getTabSessionId } from "@zstack/zsphere-platform-store";
import {
  deleteLanguagePack,
  downloadLanguagePackTemplate,
  getLanguagePackCatalog,
  getLanguagePackOverrides,
  getLanguagePackTemplate,
  LANGUAGE_PACK_DELETED_EVENT,
  LANGUAGE_PACK_MAX_FILE_BYTES,
  LANGUAGE_PACK_PUBLISHED_EVENT,
  LanguagePackRequestError,
  normalizeLanguagePackLocale,
  publishLanguagePack,
  type LanguagePackCatalog,
  type PublishedLanguagePack,
} from "@zstack/zsphere-utils";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { type IntlShape, useIntl } from "react-intl";

const maxFileMiB = LANGUAGE_PACK_MAX_FILE_BYTES / (1024 * 1024);
const otherLanguage = ":custom";
const templateDownload = ":template";
const uploadFieldRow = "grid grid-cols-[min(120px,40%)_minmax(0,1fr)] gap-2";
const uploadFieldLabel = "w-full min-w-0";

type EnabledCatalog = Extract<LanguagePackCatalog, { enabled: true }>;
type Editor =
  | { mode: "create" }
  | { mode: "replace"; pack: PublishedLanguagePack };

interface UploadFields {
  locale: string;
  localeCode: string;
  file: { file: File; templateRevision: string } | null;
}

function requestErrorText(intl: IntlShape, code: string) {
  switch (code) {
    case "UNAUTHENTICATED":
      return intl.formatMessage({
        id: "appearance.languagePack.error.session",
        defaultMessage:
          "Your session has ended. Sign in again before publishing.",
      });
    case "FORBIDDEN":
      return intl.formatMessage({
        id: "appearance.languagePack.error.forbidden",
        defaultMessage: "You do not have permission to publish language packs.",
      });
    case "FILE_TOO_LARGE":
      return intl.formatMessage(
        {
          id: "appearance.languagePack.error.fileSize",
          defaultMessage: "The file exceeds {size} MiB.",
        },
        { size: maxFileMiB },
      );
    case "INVALID_PACK":
      return intl.formatMessage({
        id: "appearance.languagePack.error.invalidPack",
        defaultMessage:
          "The file could not be validated. Fix the issues and select it again.",
      });
    case "UNSUPPORTED_LOCALE":
      return intl.formatMessage({
        id: "appearance.languagePack.error.unsupportedLocale",
        defaultMessage:
          "This language is not supported for custom language packs.",
      });
    case "TEMPLATE_CHANGED":
      return intl.formatMessage({
        id: "appearance.languagePack.error.templateChanged",
        defaultMessage:
          "The English template has changed. Download it again and apply your translations to the new file.",
      });
    case "PACK_EXISTS":
      return intl.formatMessage({
        id: "appearance.languagePack.error.packExists",
        defaultMessage:
          "A pack already exists for this language. Choose another language, or close this dialog and replace the published pack.",
      });
    case "REVISION_CONFLICT":
      return intl.formatMessage({
        id: "appearance.languagePack.error.revisionConflict",
        defaultMessage:
          "The published pack has changed. Close this dialog and reopen Replace to confirm the new version.",
      });
    case "FEATURE_DISABLED":
      return intl.formatMessage({
        id: "appearance.languagePack.error.disabled",
        defaultMessage: "This edition does not support custom language packs.",
      });
    case "TEMPLATE_UNAVAILABLE":
      return intl.formatMessage({
        id: "appearance.languagePack.error.templateUnavailable",
        defaultMessage: "The English template is unavailable. Try again later.",
      });
    case "PACK_UNAVAILABLE":
      return intl.formatMessage({
        id: "appearance.languagePack.error.packUnavailable",
        defaultMessage:
          "The language pack could not be saved. Try again later.",
      });
    case "INVALID_REQUEST":
      return intl.formatMessage({
        id: "appearance.languagePack.error.invalidRequest",
        defaultMessage:
          "The upload request was invalid. Check the file and try again.",
      });
    default:
      return intl.formatMessage({
        id: "appearance.languagePack.error.publish",
        defaultMessage: "Could not publish the language pack. Try again.",
      });
  }
}

function issueText(intl: IntlShape, code: string) {
  switch (code) {
    case "INVALID_UTF8":
      return intl.formatMessage({
        id: "appearance.languagePack.issue.invalidUtf8",
        defaultMessage: "The file is not valid UTF-8.",
      });
    case "INVALID_JSON":
      return intl.formatMessage({
        id: "appearance.languagePack.issue.invalidJson",
        defaultMessage: "The file is not valid JSON.",
      });
    case "INVALID_SHAPE":
      return intl.formatMessage({
        id: "appearance.languagePack.issue.invalidShape",
        defaultMessage:
          "The file must contain a single JSON object with no nested objects or arrays.",
      });
    case "DUPLICATE_KEY":
      return intl.formatMessage({
        id: "appearance.languagePack.issue.duplicateKey",
        defaultMessage: "A key occurs more than once.",
      });
    case "INVALID_VALUE":
      return intl.formatMessage({
        id: "appearance.languagePack.issue.invalidValue",
        defaultMessage: "The value must be a string.",
      });
    case "VALUE_TOO_LARGE":
      return intl.formatMessage({
        id: "appearance.languagePack.issue.valueTooLarge",
        defaultMessage: "The translation exceeds 32 KiB in UTF-8.",
      });
    case "PACK_TOO_LARGE":
      return intl.formatMessage({
        id: "appearance.languagePack.issue.packTooLarge",
        defaultMessage:
          "The translated entries and their metadata exceed 12 MiB. Shorten the translations.",
      });
    case "INVALID_ICU":
      return intl.formatMessage({
        id: "appearance.languagePack.issue.invalidIcu",
        defaultMessage:
          "The translation contains invalid message formatting for this language.",
      });
    case "UNSAFE_MARKUP":
      return intl.formatMessage({
        id: "appearance.languagePack.issue.unsafeMarkup",
        defaultMessage:
          "The translation adds or changes protected markup or link destinations.",
      });
  }
}

function saveDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}

interface UploadDialogProps {
  catalog: EnabledCatalog;
  editor: Editor;
  ready: boolean;
  catalogError: boolean;
  downloadError: boolean;
  canDownload: boolean;
  downloading: boolean;
  onDownloadTemplate: () => void;
  onRefresh: () => Promise<void>;
  onClose: () => void;
  onPublished: () => void;
}

function LanguagePackUploadDialog({
  catalog,
  editor,
  ready,
  catalogError,
  downloadError,
  canDownload,
  downloading,
  onDownloadTemplate,
  onRefresh,
  onClose,
  onPublished,
}: UploadDialogProps) {
  const intl = useIntl();
  const formId = useId();
  const localeCodeId = `${formId}-locale-code`;
  const fileId = `${formId}-file`;
  const replacement = editor.mode === "replace" ? editor.pack : undefined;
  const [defaults] = useState<UploadFields>(() => ({
    locale: replacement?.locale ?? "",
    localeCode: "",
    file: null,
  }));
  const form = useForm({ defaultValues: defaults });
  const dialogForm = useDialogHookFormAdapter(form, defaults);
  const selectedLocale = useWatch({ control: form.control, name: "locale" });
  const localeCode = useWatch({ control: form.control, name: "localeCode" });
  const selection = useWatch({ control: form.control, name: "file" });
  const [error, setError] = useState<LanguagePackRequestError>();
  const [errorCode, setErrorCode] = useState<string>();
  const [rejectedTemplateRevision, setRejectedTemplateRevision] =
    useState<string>();
  const [rejectedLocale, setRejectedLocale] = useState<{
    locale: string;
    code: string;
  }>();
  const [replacementRejected, setReplacementRejected] = useState(false);
  const [pending, setPending] = useState(false);
  const publishing = useRef(false);
  const options = replacement
    ? [{ value: replacement.locale, label: replacement.label }]
    : [
        {
          value: otherLanguage,
          label: intl.formatMessage({
            id: "appearance.languagePack.otherLanguage",
            defaultMessage: "Enter a custom language key…",
          }),
        },
        ...catalog.suggestedLocales
          .filter(
            ({ locale }) =>
              !catalog.packs.some((pack) => pack.locale === locale),
          )
          .map(({ locale, label }) => ({ value: locale, label })),
      ];
  const isOtherLanguage = !replacement && selectedLocale === otherLanguage;
  const locale =
    replacement?.locale ??
    (isOtherLanguage
      ? normalizeLanguagePackLocale(localeCode)
      : selectedLocale);
  const localeAlreadyPublished =
    !replacement && catalog.packs.some((pack) => pack.locale === locale);
  let localeCodeError: string | undefined;
  if (isOtherLanguage) {
    if (!locale && localeCode) {
      localeCodeError = intl.formatMessage({
        id: "appearance.languagePack.error.invalidLocale",
        defaultMessage:
          "Use up to 16 letters, digits, hyphens, or underscores. Built-in language codes are reserved.",
      });
    } else if (localeAlreadyPublished) {
      localeCodeError = requestErrorText(intl, "PACK_EXISTS");
    } else if (rejectedLocale && locale === rejectedLocale.locale) {
      localeCodeError = requestErrorText(intl, rejectedLocale.code);
    }
  }
  const canPublishLocale =
    !!locale &&
    !localeAlreadyPublished &&
    !localeCodeError &&
    options.some(({ value }) => value === selectedLocale);
  const staleFile =
    !!selection &&
    (selection.templateRevision !== catalog.templateRevision ||
      selection.templateRevision === rejectedTemplateRevision);
  const staleReplacement =
    !!replacement &&
    (replacementRejected ||
      !catalog.packs.some(
        ({ locale, revision }) =>
          locale === replacement.locale && revision === replacement.revision,
      ));
  const hasNameError = !!selection && !/\.json$/i.test(selection.file.name);
  const hasSizeError =
    !!selection && selection.file.size > LANGUAGE_PACK_MAX_FILE_BYTES;
  const fileResponseError =
    errorCode === "INVALID_PACK" ||
    errorCode === "FILE_TOO_LARGE" ||
    errorCode === "TEMPLATE_CHANGED"
      ? errorCode
      : undefined;
  const formError = staleReplacement
    ? "REVISION_CONFLICT"
    : fileResponseError
      ? undefined
      : errorCode;
  const invalidFile = hasNameError || hasSizeError || staleFile;

  const publish = async ({ file: upload }: UploadFields) => {
    if (
      !ready ||
      publishing.current ||
      !locale ||
      !canPublishLocale ||
      !upload ||
      invalidFile ||
      staleReplacement
    )
      return;

    setError(undefined);
    const sessionId = getTabSessionId();
    if (!sessionId?.trim()) {
      setErrorCode("UNAUTHENTICATED");
      return;
    }

    publishing.current = true;
    setErrorCode(undefined);
    setPending(true);
    try {
      await publishLanguagePack({
        locale,
        file: upload.file,
        sessionId,
        templateRevision: upload.templateRevision,
        expectedRevision: replacement?.revision,
      });
      onPublished();
    } catch (failure) {
      if (failure instanceof LanguagePackRequestError) {
        if (
          isOtherLanguage &&
          (failure.code === "UNSUPPORTED_LOCALE" ||
            failure.code === "PACK_EXISTS")
        ) {
          setRejectedLocale({ locale, code: failure.code });
        } else {
          setError(failure);
          setErrorCode(failure.code);
        }
        if (failure.status === 409) {
          if (failure.code === "TEMPLATE_CHANGED") {
            setRejectedTemplateRevision(upload.templateRevision);
          } else if (failure.code === "REVISION_CONFLICT" && replacement) {
            setReplacementRejected(true);
          }
          await onRefresh();
        }
      } else {
        setErrorCode("UPLOAD_FAILED");
      }
    } finally {
      publishing.current = false;
      setPending(false);
    }
  };

  const downloadTemplateText = intl.formatMessage({
    id: "appearance.languagePack.downloadTemplate",
    defaultMessage: "Download English Template",
  });
  const retryText = intl.formatMessage({
    id: "retry",
    defaultMessage: "Retry",
  });
  const clearUploadError = () => {
    setError(undefined);
    setErrorCode(undefined);
  };
  const fileError = hasNameError
    ? intl.formatMessage({
        id: "appearance.languagePack.error.filename",
        defaultMessage: "Select a .json file.",
      })
    : hasSizeError
      ? requestErrorText(intl, "FILE_TOO_LARGE")
      : staleFile
        ? requestErrorText(intl, "TEMPLATE_CHANGED")
        : fileResponseError
          ? requestErrorText(intl, fileResponseError)
          : undefined;

  return (
    <DialogForm
      visible
      setVisible={(visible) => {
        if (!visible && !publishing.current) onClose();
      }}
      title={
        replacement
          ? intl.formatMessage({
              id: "appearance.languagePack.replaceTitle",
              defaultMessage: "Replace Language Pack",
            })
          : intl.formatMessage({
              id: "appearance.languagePack.upload",
              defaultMessage: "Upload Language Pack",
            })
      }
      form={dialogForm}
      alertType="info"
      alertMessage={
        <DialogDescription className="m-0!">
          {intl.formatMessage({
            id: "appearance.languagePack.publicNotice",
            defaultMessage:
              "Publishing takes effect immediately. These translations can be read before users sign in.",
          })}
        </DialogDescription>
      }
      widthClassName="w-150 max-w-[calc(100%-2rem)]"
      onOk={publish}
      closable={!pending}
      footer={
        <>
          <Button
            type="button"
            variant="subtle"
            disabled={pending}
            onClick={onClose}
          >
            {intl.formatMessage({ id: "cancel", defaultMessage: "Cancel" })}
          </Button>
          <Button
            type="submit"
            form={formId}
            loading={pending}
            disabled={
              !ready ||
              !canPublishLocale ||
              !selection ||
              invalidFile ||
              staleReplacement
            }
          >
            {intl.formatMessage({
              id: "appearance.languagePack.publish",
              defaultMessage: "Publish",
            })}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={form.handleSubmit(publish)}>
          <FieldStack>
            <SelectField
              form={form}
              name="locale"
              label={intl.formatMessage({
                id: "appearance.languagePack.language",
                defaultMessage: "Language",
              })}
              placeholder={intl.formatMessage({
                id: "appearance.languagePack.selectLanguage",
                defaultMessage: "Select a language or enter a custom key",
              })}
              options={options}
              required
              disabled={!!replacement || pending || !ready}
              rowClassName={uploadFieldRow}
              labelClassName={uploadFieldLabel}
              className="w-full"
            />
            {isOtherLanguage && (
              <InputField
                form={form}
                name="localeCode"
                label={intl.formatMessage({
                  id: "appearance.languagePack.languageCode",
                  defaultMessage: "Language Key",
                })}
                hint={
                  <>
                    <span id={`${localeCodeId}-help`}>
                      {intl.formatMessage({
                        id: "appearance.languagePack.languageCodeHelp",
                        defaultMessage:
                          "Use letters and digits, with single hyphens or underscores between segments. Examples: pl-PL, team_ja. Maximum 16 characters.",
                      })}
                    </span>
                    {localeCodeError && (
                      <p
                        id={`${localeCodeId}-error`}
                        role="alert"
                        className="text-danger-600 m-0! mt-1!"
                      >
                        {localeCodeError}
                      </p>
                    )}
                  </>
                }
                rowClassName={uploadFieldRow}
                labelClassName={uploadFieldLabel}
                className="w-full min-w-0"
                autoCapitalize="none"
                spellCheck={false}
                dir="ltr"
                required
                disabled={pending || !ready}
                aria-required="true"
                aria-describedby={`${localeCodeId}-help${localeCodeError ? ` ${localeCodeId}-error` : ""}`}
                aria-invalid={!!localeCodeError}
              />
            )}
            <FormField
              control={form.control}
              name="file"
              render={({ field }) => (
                <FormItem
                  className={`${uploadFieldRow} text-sm`}
                  role="group"
                  aria-labelledby={`${fileId}-label`}
                >
                  <span
                    id={`${fileId}-label`}
                    className="mt-[5px] text-neutral-600"
                  >
                    {intl.formatMessage({
                      id: "appearance.languagePack.file",
                      defaultMessage: "Translation File",
                    })}
                  </span>
                  <div className="min-w-0 space-y-2">
                    <FileUploadSingle
                      file={field.value?.file ?? null}
                      accept=".json,application/json"
                      chooseLabel={intl.formatMessage({
                        id: "upload.file",
                        defaultMessage: "Upload File",
                      })}
                      clearLabel={intl.formatMessage({
                        id: "clear",
                        defaultMessage: "Clear",
                      })}
                      disabled={pending}
                      aria-describedby={`${fileId}-help${fileError ? ` ${fileId}-error` : ""}`}
                      aria-invalid={!!fileError || undefined}
                      onChange={(selected) => {
                        field.onChange(
                          selected
                            ? {
                                file: selected,
                                templateRevision: catalog.templateRevision,
                              }
                            : null,
                        );
                        clearUploadError();
                      }}
                    />
                    <FormDescription
                      id={`${fileId}-help`}
                      className="m-0! text-neutral-600"
                    >
                      {intl.formatMessage(
                        {
                          id: "appearance.languagePack.fileHelp",
                          defaultMessage:
                            "Add, change, or omit entries in the English JSON template. Omitted entries use English. Maximum file size: {size} MiB.",
                        },
                        { size: maxFileMiB },
                      )}
                    </FormDescription>
                    {fileError && (
                      <FormMessage id={`${fileId}-error`} role="alert">
                        {fileError}
                        {fileResponseError && !!error?.issueCount && (
                          <p className="m-0!">
                            {intl.formatMessage(
                              {
                                id: "appearance.languagePack.issueCount",
                                defaultMessage:
                                  "{count, plural, one {# validation issue} other {# validation issues}}",
                              },
                              { count: error.issueCount },
                            )}
                          </p>
                        )}
                        {fileResponseError && !!error?.issues.length && (
                          <ul className="m-0! list-disc space-y-1 ps-5">
                            {error.issues.map(({ code, key }, index) => {
                              const text = issueText(intl, code);
                              return text ? (
                                <li key={index}>
                                  {text}
                                  {key && (
                                    <>
                                      {" "}
                                      <code className="break-all" dir="ltr">
                                        {key}
                                      </code>
                                    </>
                                  )}
                                </li>
                              ) : null;
                            })}
                          </ul>
                        )}
                      </FormMessage>
                    )}
                    <Button
                      type="button"
                      variant="link"
                      className="p-0! text-start whitespace-normal"
                      disabled={!canDownload || pending}
                      loading={downloading}
                      onClick={onDownloadTemplate}
                    >
                      {downloadTemplateText}
                    </Button>
                    {downloadError && (
                      <FormMessage role="alert">
                        {downloadErrorText(intl)}
                      </FormMessage>
                    )}
                  </div>
                </FormItem>
              )}
            />
            {formError && (
              <p className="text-danger-500 m-0! text-xs" role="alert">
                {requestErrorText(intl, formError)}
              </p>
            )}
            {catalogError && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-danger-500" role="alert">
                  {catalogErrorText(intl)}
                </span>
                <Button
                  type="button"
                  variant="link"
                  className="p-0! text-xs"
                  onClick={() => void onRefresh()}
                >
                  {retryText}
                </Button>
              </div>
            )}
          </FieldStack>
        </form>
      </Form>
    </DialogForm>
  );
}

function deleteErrorText(intl: IntlShape, code: string) {
  switch (code) {
    case "UNAUTHENTICATED":
      return intl.formatMessage({
        id: "appearance.languagePack.error.deleteSession",
        defaultMessage:
          "Your session has ended. Sign in again before deleting the language pack.",
      });
    case "FORBIDDEN":
      return intl.formatMessage({
        id: "appearance.languagePack.error.deleteForbidden",
        defaultMessage: "You do not have permission to delete language packs.",
      });
    case "FEATURE_DISABLED":
      return requestErrorText(intl, code);
    case "REVISION_CONFLICT":
      return intl.formatMessage({
        id: "appearance.languagePack.error.deleteConflict",
        defaultMessage:
          "The published pack has changed. Close this dialog and reopen Delete from the updated list.",
      });
    default:
      return intl.formatMessage({
        id: "appearance.languagePack.error.deleteFailed",
        defaultMessage: "Could not delete the language pack. Try again later.",
      });
  }
}

const deletePackMessage = {
  id: "appearance.languagePack.deleteNamedPack",
  defaultMessage: "Delete {language} language pack",
};

interface DeleteDialogProps {
  pack: PublishedLanguagePack;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onDeleted: (pack: PublishedLanguagePack) => void;
}

function LanguagePackDeleteDialog({
  pack,
  onClose,
  onRefresh,
  onDeleted,
}: DeleteDialogProps) {
  const intl = useIntl();
  const [pending, setPending] = useState(false);
  const [errorCode, setErrorCode] = useState<string>();
  const deleting = useRef(false);
  const confirmBlocked =
    errorCode === "REVISION_CONFLICT" || errorCode === "FEATURE_DISABLED";

  const close = () => {
    if (!deleting.current) onClose();
  };

  const confirm = async () => {
    if (deleting.current || confirmBlocked) return;
    const sessionId = getTabSessionId();
    if (!sessionId?.trim()) {
      setErrorCode("UNAUTHENTICATED");
      return;
    }

    deleting.current = true;
    setPending(true);
    setErrorCode(undefined);
    try {
      await deleteLanguagePack(pack, sessionId);
    } catch (failure) {
      const code =
        failure instanceof LanguagePackRequestError
          ? failure.code
          : "DELETE_FAILED";
      setErrorCode(code);
      if (code === "REVISION_CONFLICT") await onRefresh();
      return;
    } finally {
      deleting.current = false;
      setPending(false);
    }
    onDeleted(pack);
  };

  return (
    <DialogBase
      visible
      setVisible={(visible) => {
        if (!visible) close();
      }}
      title={intl.formatMessage(deletePackMessage, { language: pack.label })}
      widthClassName="w-150 max-w-[calc(100%-2rem)]"
      footer={
        <>
          <Button
            type="button"
            variant="subtle"
            disabled={pending}
            onClick={close}
          >
            {intl.formatMessage({ id: "cancel", defaultMessage: "Cancel" })}
          </Button>
          <Button
            type="button"
            variant="danger"
            loading={pending}
            disabled={confirmBlocked}
            onClick={() => void confirm()}
          >
            {intl.formatMessage({
              id: "common.delete",
              defaultMessage: "Delete",
            })}
          </Button>
        </>
      }
    >
      <div className="w-full space-y-3">
        <DialogBanner variant="warning">
          <DialogDescription className="m-0!">
            {intl.formatMessage({
              id: "appearance.languagePack.deleteImpact",
              defaultMessage:
                "This language will disappear from the language choices. Users currently using it will switch to English.",
            })}
          </DialogDescription>
        </DialogBanner>
        <span role="status" className="sr-only">
          {pending &&
            intl.formatMessage({
              id: "appearance.languagePack.deleting",
              defaultMessage: "Deleting language pack…",
            })}
        </span>
        {errorCode && (
          <Alert variant="danger" role="alert">
            {deleteErrorText(intl, errorCode)}
          </Alert>
        )}
      </div>
    </DialogBase>
  );
}

function catalogErrorText(intl: IntlShape) {
  return intl.formatMessage({
    id: "appearance.languagePack.error.catalog",
    defaultMessage: "Could not load language packs.",
  });
}

function downloadErrorText(intl: IntlShape) {
  return intl.formatMessage({
    id: "appearance.languagePack.error.download",
    defaultMessage:
      "Could not download the file. Try again with the current list.",
  });
}

export function LanguagePackUnavailable() {
  const intl = useIntl();
  return (
    <Alert variant="warning" role="status">
      {requestErrorText(intl, "FEATURE_DISABLED")}
    </Alert>
  );
}

export default function LanguagePackSettings() {
  const intl = useIntl();
  const [catalog, setCatalog] = useState<LanguagePackCatalog>();
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [editor, setEditor] = useState<Editor>();
  const [deleteTarget, setDeleteTarget] = useState<PublishedLanguagePack>();
  const [downloadTarget, setDownloadTarget] = useState<string>();
  const [downloadError, setDownloadError] = useState(false);
  const latestRequest = useRef(0);

  const refreshCatalog = useCallback(async () => {
    const request = ++latestRequest.current;
    setStatus("loading");
    try {
      const next = await getLanguagePackCatalog();
      if (request !== latestRequest.current) return;
      setCatalog(next);
      setStatus("ready");
    } catch {
      if (request === latestRequest.current) setStatus("error");
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
    return () => {
      latestRequest.current++;
    };
  }, [refreshCatalog]);

  if (catalog && !catalog.enabled) return <LanguagePackUnavailable />;

  const download = async (
    templateRevision: string,
    pack?: PublishedLanguagePack,
  ) => {
    setDownloadError(false);
    setDownloadTarget(pack?.locale ?? templateDownload);
    try {
      let blob: Blob;
      if (pack) {
        const [english, translations] = await Promise.all([
          getLanguagePackTemplate(templateRevision),
          getLanguagePackOverrides(pack, templateRevision),
        ]);
        blob = new Blob([JSON.stringify({ ...english, ...translations })], {
          type: "application/json;charset=utf-8",
        });
      } else {
        blob = await downloadLanguagePackTemplate(templateRevision);
      }
      saveDownload(blob, `${pack?.locale ?? "template"}.json`);
    } catch (failure) {
      setDownloadError(true);
      if (
        failure instanceof LanguagePackRequestError &&
        (failure.status === 409 || failure.status === 404)
      ) {
        await refreshCatalog();
      }
    } finally {
      setDownloadTarget(undefined);
    }
  };

  const openEditor = (next: Editor) => {
    setDownloadError(false);
    setEditor(next);
  };

  const onDeleted = (deleted: PublishedLanguagePack) => {
    setDeleteTarget(undefined);
    setCatalog((current) =>
      current?.enabled
        ? {
            ...current,
            packs: current.packs.filter(
              (pack) =>
                pack.locale !== deleted.locale ||
                pack.revision !== deleted.revision,
            ),
          }
        : current,
    );
    void refreshCatalog();
    window.dispatchEvent(new Event(LANGUAGE_PACK_DELETED_EVENT));
  };
  const ready = status === "ready";
  const canManage = ready && !editor && !deleteTarget;
  const canDownload = ready && !downloadTarget;
  const retryText = intl.formatMessage({
    id: "retry",
    defaultMessage: "Retry",
  });

  return (
    <>
      <div className="rounded-sm border border-solid border-neutral-300 text-sm">
        <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2">
          <div className="flex min-w-0 flex-[1_1_20rem] items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-sm border border-solid border-neutral-300">
              <IconFileText
                className="size-4 text-neutral-600"
                aria-hidden="true"
              />
            </span>
            <p className="m-0! min-w-0 text-neutral-600">
              {intl.formatMessage({
                id: "appearance.languagePack.description",
                defaultMessage:
                  "Publish translations for additional languages. The built-in languages cannot be edited here.",
              })}
            </p>
          </div>
          {catalog && (
            <div className="ms-auto flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                icon={<IconUpload className="size-4" aria-hidden="true" />}
                disabled={!canManage}
                onClick={() => openEditor({ mode: "create" })}
              >
                {intl.formatMessage({
                  id: "appearance.languagePack.upload",
                  defaultMessage: "Upload Language Pack",
                })}
              </Button>
              <Button
                type="button"
                variant="subtle"
                icon={<IconDownload className="size-4" aria-hidden="true" />}
                disabled={!canDownload}
                loading={downloadTarget === templateDownload}
                onClick={() => void download(catalog.templateRevision)}
              >
                {intl.formatMessage({
                  id: "appearance.languagePack.downloadTemplate",
                  defaultMessage: "Download English Template",
                })}
              </Button>
            </div>
          )}
        </div>
        {status === "loading" && (
          <p
            role="status"
            className="m-0! border-0 border-t border-solid border-neutral-300 px-3 py-2.5 text-neutral-600"
          >
            {intl.formatMessage({
              id: "appearance.languagePack.loading",
              defaultMessage: "Loading language packs…",
            })}
          </p>
        )}
        {status === "error" && !editor && (
          <div className="border-0 border-t border-solid border-neutral-300 p-3">
            <Alert variant="danger">
              <div className="flex flex-wrap items-center gap-2">
                <span role="alert">{catalogErrorText(intl)}</span>
                <Button
                  type="button"
                  variant="link"
                  onClick={() => void refreshCatalog()}
                >
                  {retryText}
                </Button>
              </div>
            </Alert>
          </div>
        )}
        {downloadError && !editor && (
          <div className="border-0 border-t border-solid border-neutral-300 p-3">
            <Alert variant="danger" role="alert">
              {downloadErrorText(intl)}
            </Alert>
          </div>
        )}
        {catalog?.packs.length === 0 && (
          <p className="m-0! border-0 border-t border-solid border-neutral-300 px-3 py-2.5 text-neutral-600">
            {intl.formatMessage({
              id: "appearance.languagePack.empty",
              defaultMessage: "No custom language packs have been published.",
            })}
          </p>
        )}
        {!!catalog?.packs.length && (
          <ul className="m-0! list-none p-0!">
            {catalog.packs.map((pack) => (
              <li
                key={pack.locale}
                className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-0 border-t border-solid border-neutral-300 px-3 py-2"
              >
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-neutral-700" lang={pack.locale}>
                    {pack.label}
                  </span>
                  <span className="text-neutral-600">{pack.locale}</span>
                  {pack.sourceTemplateRevision !== catalog.templateRevision && (
                    <Badge variant="outline">
                      {intl.formatMessage({
                        id: "appearance.languagePack.stale",
                        defaultMessage: "Template Updated",
                      })}
                    </Badge>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="link"
                    disabled={!canDownload}
                    loading={downloadTarget === pack.locale}
                    onClick={() =>
                      void download(catalog.templateRevision, pack)
                    }
                    aria-label={intl.formatMessage(
                      {
                        id: "appearance.languagePack.downloadNamedPack",
                        defaultMessage: "Download current pack for {language}",
                      },
                      { language: pack.label },
                    )}
                  >
                    {intl.formatMessage({
                      id: "appearance.languagePack.downloadPack",
                      defaultMessage: "Download Current Pack",
                    })}
                  </Button>
                  <Button
                    type="button"
                    variant="link"
                    disabled={!canManage}
                    onClick={() => openEditor({ mode: "replace", pack })}
                    aria-label={intl.formatMessage(
                      {
                        id: "appearance.languagePack.replaceNamedPack",
                        defaultMessage: "Replace {language} language pack",
                      },
                      { language: pack.label },
                    )}
                  >
                    {intl.formatMessage({
                      id: "appearance.languagePack.replace",
                      defaultMessage: "Replace",
                    })}
                  </Button>
                  <Button
                    type="button"
                    variant="link"
                    className="text-danger-600 hover:text-danger-700"
                    disabled={!canManage}
                    aria-label={intl.formatMessage(deletePackMessage, {
                      language: pack.label,
                    })}
                    onClick={() => setDeleteTarget(pack)}
                  >
                    {intl.formatMessage({
                      id: "common.delete",
                      defaultMessage: "Delete",
                    })}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {catalog && editor && (
        <LanguagePackUploadDialog
          catalog={catalog}
          editor={editor}
          ready={ready}
          catalogError={status === "error"}
          downloadError={downloadError}
          canDownload={canDownload}
          downloading={downloadTarget === templateDownload}
          onDownloadTemplate={() => void download(catalog.templateRevision)}
          onRefresh={refreshCatalog}
          onClose={() => {
            setDownloadError(false);
            setEditor(undefined);
          }}
          onPublished={() => {
            setEditor(undefined);
            void refreshCatalog();
            window.dispatchEvent(new Event(LANGUAGE_PACK_PUBLISHED_EVENT));
          }}
        />
      )}
      {deleteTarget && (
        <LanguagePackDeleteDialog
          pack={deleteTarget}
          onClose={() => setDeleteTarget(undefined)}
          onRefresh={refreshCatalog}
          onDeleted={onDeleted}
        />
      )}
    </>
  );
}
