import { RadioGroupItem, RadioGroupRoot } from "@zstack/design";
import { cn } from "@zstack/utils";
import type { AppearancePreferences } from "@zstack/zsphere-appearance";
import { useIntl } from "react-intl";

interface ThemeModeCardsProps {
  value: AppearancePreferences["mode"];
  onChange: (mode: AppearancePreferences["mode"]) => void;
}

interface PreviewWindowProps {
  dark?: boolean;
  className?: string;
}

function PreviewWindow({ dark = false, className }: PreviewWindowProps) {
  return (
    <span
      data-preview-palette={dark ? "dark" : "light"}
      className={cn(
        "absolute inset-0 flex flex-col overflow-hidden rounded-sm",
        dark
          ? "bg-neutral-800 text-neutral-700"
          : "bg-neutral-0 text-neutral-200",
        className,
      )}
    >
      <span
        data-preview-part="header"
        className={cn(
          "flex h-5 shrink-0 items-center gap-3 px-1.5",
          dark ? "bg-theme-700" : "bg-theme-600",
        )}
      >
        <span className="bg-theme-300 h-2 w-3 rounded-full" />
        <span className="bg-theme-500 h-2 w-15 rounded-full" />
      </span>
      <span className="flex min-h-0 flex-1">
        <span className="flex w-6 shrink-0 flex-col gap-1 px-1 py-1">
          {[0, 1, 2, 3, 4, 5].map((line) => (
            <span
              key={line}
              className={cn(
                "h-1 shrink-0 rounded-full bg-current",
                line % 2 === 0 ? "w-3.5" : "w-2",
              )}
            />
          ))}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1 p-1 pl-0">
          <span className="flex items-center gap-0.5">
            <span className="bg-theme-300 h-3 w-3 shrink-0 rounded-sm" />
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="h-1 w-8 rounded-full bg-current" />
              <span className="h-1 w-3/5 rounded-full bg-current" />
            </span>
          </span>
          <span className="grid min-h-0 flex-1 grid-cols-2 gap-1">
            {[0, 1].map((card) => (
              <span
                key={card}
                className="flex flex-col gap-1 rounded-xs border border-solid border-current p-1"
              >
                <span className="h-1 w-3/4 rounded-full bg-current" />
                <span className="h-1 w-1/2 rounded-full bg-current" />
                <span className="h-1 w-full rounded-full bg-current" />
              </span>
            ))}
          </span>
        </span>
      </span>
    </span>
  );
}

export function ThemeModeCards({ value, onChange }: ThemeModeCardsProps) {
  const intl = useIntl();
  const options = [
    {
      value: "light",
      label: intl.formatMessage({
        id: "appearance.lightMode",
        defaultMessage: "浅色模式",
      }),
    },
    {
      value: "dark",
      label: intl.formatMessage({
        id: "appearance.darkMode",
        defaultMessage: "深色模式",
      }),
    },
    {
      value: "system",
      label: intl.formatMessage({
        id: "appearance.system",
        defaultMessage: "跟随系统",
      }),
    },
  ] as const;

  return (
    <RadioGroupRoot
      value={value}
      onValueChange={(nextMode) => {
        const option = options.find((item) => item.value === nextMode);
        if (option) {
          onChange(option.value);
        }
      }}
      aria-label={intl.formatMessage({
        id: "appearance.themeMode",
        defaultMessage: "主题模式",
      })}
      orientation="horizontal"
      className="grid grid-cols-3 gap-3"
    >
      {options.map((option) => (
        <RadioGroupItem
          key={option.value}
          value={option.value}
          variant="outline"
          className="group focus-visible:outline-theme-500 m-0! block h-auto min-w-0 cursor-pointer rounded-sm border-0! bg-transparent! p-0 text-left text-neutral-700! focus-visible:outline-2 focus-visible:outline-offset-4 [&>span]:block"
        >
          <span
            aria-hidden="true"
            className="group-data-[state=checked]:border-theme-500 flex h-28.5 items-center rounded-xl border border-solid border-neutral-300 bg-neutral-100 p-4"
          >
            <span
              data-theme-mode-preview={option.value}
              className="relative block h-20 w-full overflow-hidden rounded-sm"
            >
              <PreviewWindow dark={option.value === "dark"} />
              {option.value === "system" && (
                <PreviewWindow dark className="[clip-path:inset(0_0_0_50%)]" />
              )}
            </span>
          </span>
          <span className="mt-2 block text-sm font-normal text-neutral-700">
            {option.label}
          </span>
        </RadioGroupItem>
      ))}
    </RadioGroupRoot>
  );
}
