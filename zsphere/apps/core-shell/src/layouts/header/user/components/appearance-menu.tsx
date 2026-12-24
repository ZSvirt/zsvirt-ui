import {
  Divider,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@zstack/design";
import { IconColorPalette } from "@zstack/icon";
import {
  appearance,
  type AppearancePreferenceMode,
} from "@zstack/zsphere-appearance";
import { Fragment, useState, useSyncExternalStore } from "react";
import { useIntl } from "react-intl";

interface AppearanceMenuProps {
  onOpenSettings: () => void;
}

export function AppearanceMenu({ onOpenSettings }: AppearanceMenuProps) {
  const intl = useIntl();
  const snapshot = useSyncExternalStore(
    appearance.subscribe,
    appearance.getSnapshot,
  );
  const [saveFailed, setSaveFailed] = useState(false);
  const modeLabel = intl.formatMessage({
    id: "appearance.themeMode",
    defaultMessage: "主题模式",
  });
  const options: { value: AppearancePreferenceMode; label: string }[] = [
    {
      value: "light",
      label: intl.formatMessage({
        id: "appearance.light",
        defaultMessage: "浅色",
      }),
    },
    {
      value: "dark",
      label: intl.formatMessage({
        id: "appearance.dark",
        defaultMessage: "深色",
      }),
    },
    {
      value: "system",
      label: intl.formatMessage({
        id: "appearance.system",
        defaultMessage: "跟随系统",
      }),
    },
  ];

  const selectMode = (mode: AppearancePreferenceMode) => {
    try {
      appearance.savePreferences({ ...snapshot.preferences, mode });
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  };

  return (
    <>
      <div
        data-appearance-menu
        className="flex items-center rounded-xs text-sm focus-within:bg-neutral-100 hover:bg-neutral-100"
      >
        <DropdownMenuItem
          aria-label={modeLabel}
          className="flex-1 self-stretch !bg-transparent whitespace-nowrap"
          onSelect={onOpenSettings}
        >
          <span className="flex shrink-0 items-center gap-2 text-neutral-700">
            <IconColorPalette className="h-4 w-4" aria-hidden="true" />
            {modeLabel}
          </span>
        </DropdownMenuItem>
        <DropdownMenuRadioGroup
          aria-label={modeLabel}
          value={snapshot.preferences.mode}
          className="flex shrink-0 items-center gap-2 pr-3"
        >
          {options.map((option, index) => (
            <Fragment key={option.value}>
              {index > 0 && <Divider type="vertical" aria-hidden="true" />}
              <DropdownMenuRadioItem
                value={option.value}
                className="hover:!text-theme-600 data-[highlighted]:!text-theme-600 flex min-h-8 !cursor-pointer justify-center !rounded-none !p-0 whitespace-nowrap text-neutral-500 focus:!bg-transparent data-[highlighted]:!bg-transparent data-[state=checked]:text-neutral-700 [&>span]:hidden"
                onSelect={(event) => {
                  event.preventDefault();
                  selectMode(option.value);
                }}
              >
                {option.label}
              </DropdownMenuRadioItem>
            </Fragment>
          ))}
        </DropdownMenuRadioGroup>
      </div>
      {saveFailed && (
        <p role="alert" className="text-danger-600 mx-3 my-1 text-xs">
          {intl.formatMessage({
            id: "appearance.modeSaveFailed",
            defaultMessage: "无法保存主题模式，请检查浏览器存储权限后重试。",
          })}
        </p>
      )}
    </>
  );
}
