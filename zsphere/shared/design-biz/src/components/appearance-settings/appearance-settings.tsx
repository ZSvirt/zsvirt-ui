import {
  DialogBanner,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
} from "@zstack/design";
import { IconClose } from "@zstack/icon";
import {
  appearance,
  DEFAULT_APPEARANCE_PREFERENCES,
  type AppearancePreferences,
} from "@zstack/zsphere-appearance";
import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useIntl } from "react-intl";

import { AppearanceControls } from "./appearance-controls";
import { ThemeModeCards } from "./theme-mode-cards";

export interface AppearanceSettingsContextValue {
  open: (trigger?: HTMLElement | null) => void;
  isOpen: boolean;
}

const AppearanceSettingsContext = createContext<
  AppearanceSettingsContextValue | undefined
>(undefined);

export interface AppearanceSettingsProviderProps {
  children: ReactNode;
}

export function useAppearanceSettings(): AppearanceSettingsContextValue {
  const context = useContext(AppearanceSettingsContext);
  if (!context) {
    throw new Error(
      "useAppearanceSettings must be used within AppearanceSettingsProvider",
    );
  }
  return context;
}

export function AppearanceSettingsProvider({
  children,
}: AppearanceSettingsProviderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const open = useCallback(
    (trigger?: HTMLElement | null) => {
      const activeElement =
        typeof document !== "undefined" &&
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      returnFocusRef.current = trigger?.isConnected ? trigger : activeElement;
      if (isOpen) {
        panelRef.current?.focus();
        return;
      }
      setIsOpen(true);
    },
    [isOpen],
  );

  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  const value = useMemo(() => ({ open, isOpen }), [isOpen, open]);

  return (
    <AppearanceSettingsContext.Provider value={value}>
      {children}
      {isOpen && (
        <AppearanceSettingsPanel
          close={close}
          panelRef={panelRef}
          returnFocusRef={returnFocusRef}
        />
      )}
    </AppearanceSettingsContext.Provider>
  );
}

interface AppearanceSettingsPanelProps {
  close: () => void;
  panelRef: RefObject<HTMLDivElement>;
  returnFocusRef: RefObject<HTMLElement>;
}

function AppearanceSettingsPanel({
  close,
  panelRef,
  returnFocusRef,
}: AppearanceSettingsPanelProps) {
  const intl = useIntl();
  const snapshot = useSyncExternalStore(
    appearance.subscribe,
    appearance.getSnapshot,
  );
  const [draft, setDraft] = useState<AppearancePreferences>(
    () => snapshot.preferences,
  );
  const [saveFailed, setSaveFailed] = useState(false);
  const [controlsValid, setControlsValid] = useState(true);

  useEffect(() => {
    // Establish ownership immediately, so external tab changes are reported as
    // conflicts throughout the dialog session, even before its first edit.
    appearance.previewPreferences(appearance.getSnapshot().preferences);
    return () => appearance.clearPreview();
  }, []);

  const update = (next: AppearancePreferences) => {
    setDraft(next);
    setSaveFailed(false);
    appearance.previewPreferences(next);
  };

  const cancel = useCallback(() => {
    appearance.clearPreview();
    close();
  }, [close]);

  const save = () => {
    try {
      appearance.savePreferences(draft);
      close();
    } catch {
      setSaveFailed(true);
    }
  };

  const storageUnavailable =
    snapshot.errorCode?.startsWith("appearance-storage-") === true;
  const failed =
    saveFailed || snapshot.status === "error" || snapshot.status === "blocked";

  return (
    <Dialog
      modal
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          cancel();
        }
      }}
    >
      <DialogContent
        ref={panelRef}
        tabIndex={-1}
        aria-modal="true"
        aria-describedby={undefined}
        data-testid="appearance-settings-panel"
        className="flex max-h-[calc(100dvh-2rem)] w-150 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-sm border-x-0 outline-none"
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          panelRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const target = returnFocusRef.current;
          if (target?.isConnected) {
            target.focus();
          }
        }}
      >
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-0 border-b border-solid border-neutral-200 px-6">
          <DialogTitle className="m-0 text-base font-normal text-neutral-800">
            {intl.formatMessage({
              id: "appearance.setThemeMode",
              defaultMessage: "设置主题模式",
            })}
          </DialogTitle>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={intl.formatMessage({
              id: "common.close",
              defaultMessage: "关闭",
            })}
            className="size-5 p-0! hover:bg-transparent"
            onClick={cancel}
          >
            <IconClose className="h-4 w-4" />
          </Button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-6">
          <DialogBanner
            variant="warning"
            className="border-alert-200 min-h-9 rounded-sm border border-solid px-3 py-1.5"
          >
            {intl.formatMessage({
              id: "appearance.browserScope",
              defaultMessage: "主题模式仅影响当前浏览器的界面外观。",
            })}
          </DialogBanner>
          <section className="flex flex-col gap-3">
            <h3 className="before:bg-theme-400 m-0 flex items-center gap-2 text-sm font-normal text-neutral-700 before:h-3 before:w-1 before:content-['']">
              {intl.formatMessage({
                id: "appearance.themeMode",
                defaultMessage: "主题模式",
              })}
            </h3>
            <ThemeModeCards
              value={draft.mode}
              onChange={(mode) => update({ ...draft, mode })}
            />
          </section>
          <div hidden={snapshot.effective.mode !== "dark"}>
            <AppearanceControls
              value={draft}
              onChange={update}
              onReset={() =>
                update({ ...DEFAULT_APPEARANCE_PREFERENCES, mode: draft.mode })
              }
              onValidityChange={setControlsValid}
            />
          </div>
          {failed && (
            <p role="alert" className="text-danger-600 mt-3 mb-0 text-sm">
              {saveFailed
                ? intl.formatMessage({
                    id: "appearance.saveFailed",
                    defaultMessage:
                      "预览尚未保存，请检查浏览器存储权限后重试。",
                  })
                : storageUnavailable
                  ? intl.formatMessage({
                      id: "appearance.storageUnavailable",
                      defaultMessage:
                        "无法读取显示设置，请检查浏览器存储权限，或恢复默认设置。",
                    })
                  : intl.formatMessage({
                      id: "appearance.applyFailed",
                      defaultMessage:
                        "显示效果未能完整应用。请关闭本网站的暗色插件后重试，或恢复默认设置。",
                    })}
            </p>
          )}
          {snapshot.errorCode === "storage-conflict" && (
            <p role="alert" className="text-alert-600 mt-3 mb-0 text-sm">
              {intl.formatMessage({
                id: "appearance.conflict",
                defaultMessage:
                  "其他标签页已更新显示设置。取消将使用最新设置，确定将保存当前预览。",
              })}
            </p>
          )}
        </div>

        <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-0 border-t border-solid border-neutral-200 px-6 py-3.5">
          {failed && !storageUnavailable && !saveFailed && (
            <Button
              variant="secondary"
              onClick={() => appearance.previewPreferences({ ...draft })}
            >
              {intl.formatMessage({
                id: "appearance.retry",
                defaultMessage: "重试",
              })}
            </Button>
          )}
          <Button variant="ghost" onClick={cancel}>
            {intl.formatMessage({
              id: "appearance.cancel",
              defaultMessage: "取消",
            })}
          </Button>
          <Button
            onClick={save}
            disabled={snapshot.effective.mode === "dark" && !controlsValid}
          >
            {intl.formatMessage({
              id: "common.confirm",
              defaultMessage: "确定",
            })}
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
