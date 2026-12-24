import { Button, Input, RadioGroup, Slider, Tooltip } from "@zstack/design";
import { IconInfo } from "@zstack/icon";
import {
  APPEARANCE_ADJUSTMENT_LIMITS,
  APPEARANCE_PRESETS as PRESETS,
  type AppearancePreset,
  DEFAULT_APPEARANCE_PREFERENCES,
  type AppearancePreferences,
} from "@zstack/zsphere-appearance";
import { useEffect, useId, useState } from "react";
import { useIntl } from "react-intl";

const ADJUSTMENT_KEYS = ["brightness", "contrast", "grayscale"] as const;
type AdjustmentKey = (typeof ADJUSTMENT_KEYS)[number];

const clampControl = (value: number) =>
  Math.min(100, Math.max(0, Math.round(value)));

export function toAppearanceControl(key: AdjustmentKey, value: number): number {
  const { min, max } = APPEARANCE_ADJUSTMENT_LIMITS[key];
  if (key === "grayscale") {
    return clampControl(((value - min) / (max - min)) * 100);
  }
  const standard = DEFAULT_APPEARANCE_PREFERENCES[key];
  const span = value <= standard ? standard - min : max - standard;
  return clampControl(50 + ((value - standard) / span) * 50);
}

export function fromAppearanceControl(
  key: AdjustmentKey,
  value: number,
): number {
  const position = clampControl(value);
  const { min, max } = APPEARANCE_ADJUSTMENT_LIMITS[key];
  if (key === "grayscale") {
    return Math.round(min + (position / 100) * (max - min));
  }
  const standard = DEFAULT_APPEARANCE_PREFERENCES[key];
  const span = position <= 50 ? standard - min : max - standard;
  return Math.round(standard + ((position - 50) / 50) * span);
}

const controlValues = (value: Pick<AppearancePreferences, AdjustmentKey>) => ({
  brightness: toAppearanceControl("brightness", value.brightness),
  contrast: toAppearanceControl("contrast", value.contrast),
  grayscale: toAppearanceControl("grayscale", value.grayscale),
});

interface AppearanceControlsProps {
  value: AppearancePreferences;
  onChange: (value: AppearancePreferences) => void;
  onReset?: () => void;
  onValidityChange?: (valid: boolean) => void;
}

export function AppearanceControls({
  value,
  onChange,
  onReset,
  onValidityChange,
}: AppearanceControlsProps) {
  const intl = useIntl();
  const id = useId();
  const { brightness, contrast, grayscale } = value;
  const [positions, setPositions] = useState(() => controlValues(value));
  const [inputDrafts, setInputDrafts] = useState<
    Partial<Record<AdjustmentKey, string>>
  >({});
  const invalidKey = ADJUSTMENT_KEYS.find((key) => {
    const text = inputDrafts[key];
    if (text === undefined) {
      return false;
    }
    const number = Number(text);
    return (
      !text.trim() ||
      !Number.isFinite(number) ||
      !Number.isInteger(number) ||
      number < 0 ||
      number > 100
    );
  });

  useEffect(() => {
    onValidityChange?.(invalidKey === undefined);
  }, [invalidKey, onValidityChange]);

  useEffect(() => {
    const adjustments = { brightness, contrast, grayscale };
    setPositions((current) =>
      ADJUSTMENT_KEYS.every(
        (key) => fromAppearanceControl(key, current[key]) === adjustments[key],
      )
        ? current
        : controlValues(adjustments),
    );
    setInputDrafts({});
  }, [brightness, contrast, grayscale]);

  const labels = {
    brightness: intl.formatMessage({
      id: "appearance.brightness",
      defaultMessage: "亮度",
    }),
    contrast: intl.formatMessage({
      id: "appearance.contrast",
      defaultMessage: "对比度",
    }),
    grayscale: intl.formatMessage({
      id: "appearance.grayscale",
      defaultMessage: "灰度",
    }),
  };
  const effectsHelp = intl.formatMessage({
    id: "appearance.darkModeEffects.help",
    defaultMessage: "调整深色模式下的显示效果，浅色模式下不生效。",
  });
  const presetTitle = intl.formatMessage({
    id: "appearance.preset",
    defaultMessage: "效果预设",
  });
  const selectedPreset = value.preset;

  const updatePosition = (key: AdjustmentKey, position: number) => {
    const normalized = clampControl(position);
    setPositions((current) => ({ ...current, [key]: normalized }));
    const next = { ...value, [key]: fromAppearanceControl(key, normalized) };
    onChange(next);
  };

  const commitInput = (key: AdjustmentKey) => {
    const text = inputDrafts[key];
    if (text === undefined) {
      return;
    }
    const number = Number(text);
    if (
      !text.trim() ||
      !Number.isFinite(number) ||
      !Number.isInteger(number) ||
      number < 0 ||
      number > 100
    ) {
      return;
    }
    setInputDrafts((current) => ({ ...current, [key]: undefined }));
    updatePosition(key, number);
  };

  return (
    <div className="flex flex-col gap-2">
      <section
        className="flex flex-col gap-3"
        aria-labelledby={`${id}-presets`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <h3
              id={`${id}-presets`}
              className="before:bg-theme-400 m-0 flex items-center gap-2 text-sm font-normal text-neutral-700 before:h-3 before:w-1 before:content-['']"
            >
              {intl.formatMessage({
                id: "appearance.darkModeEffects",
                defaultMessage: "深色模式显示效果",
              })}
            </h3>
            <Tooltip title={effectsHelp}>
              <button
                type="button"
                aria-label={effectsHelp}
                className="hover:text-theme-600 flex h-4 w-4 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-neutral-400"
              >
                <IconInfo className="h-3 w-3" aria-hidden="true" />
              </button>
            </Tooltip>
          </div>
          {onReset && (
            <Tooltip
              title={
                selectedPreset === "standard"
                  ? intl.formatMessage({
                      id: "appearance.resetEffects.alreadyDefault",
                      defaultMessage: "当前已为标准模式，无需恢复默认。",
                    })
                  : undefined
              }
            >
              <span
                className="inline-flex shrink-0 cursor-pointer has-[:disabled]:cursor-not-allowed"
                tabIndex={selectedPreset === "standard" ? 0 : undefined}
              >
                <Button
                  type="button"
                  variant="link"
                  className="disabled:text-theme-600 h-auto px-0 py-0 disabled:opacity-50"
                  disabled={selectedPreset === "standard"}
                  onClick={() => {
                    setInputDrafts({});
                    onReset();
                  }}
                >
                  {intl.formatMessage({
                    id: "appearance.resetEffects",
                    defaultMessage: "恢复默认",
                  })}
                </Button>
              </span>
            </Tooltip>
          )}
        </div>
        <RadioGroup<AppearancePreset>
          variant="button"
          className="grid grid-cols-4 gap-1 [&>button]:min-w-0 [&>button]:justify-center [&>button]:rounded-sm [&>button]:px-2"
          aria-label={presetTitle}
          value={selectedPreset}
          onValueChange={(preset) => {
            setInputDrafts({});
            if (preset === "custom") {
              onChange({ ...value, preset });
              return;
            }
            const next = {
              ...value,
              ...PRESETS[preset],
              preset,
            };
            setPositions(controlValues(next));
            onChange(next);
          }}
          options={[
            {
              value: "soft",
              label: intl.formatMessage({
                id: "appearance.preset.soft",
                defaultMessage: "柔和",
              }),
            },
            {
              value: "standard",
              label: intl.formatMessage({
                id: "appearance.preset.standard",
                defaultMessage: "标准",
              }),
            },
            {
              value: "clear",
              label: intl.formatMessage({
                id: "appearance.preset.clear",
                defaultMessage: "清晰",
              }),
            },
            {
              value: "custom",
              label: intl.formatMessage({
                id: "appearance.preset.custom",
                defaultMessage: "自定义",
              }),
            },
          ]}
        />
      </section>
      {selectedPreset === "custom" && (
        <section className="flex flex-col gap-3 rounded-sm border border-solid border-neutral-300 p-4">
          {ADJUSTMENT_KEYS.map((key) => (
            <div
              key={key}
              className="grid grid-cols-[116px_minmax(0,1fr)_80px] items-center gap-3 max-sm:grid-cols-[56px_minmax(0,1fr)_64px] max-sm:gap-2"
            >
              <label
                htmlFor={`${id}-${key}`}
                className="text-sm text-neutral-700"
              >
                {labels[key]}
              </label>
              <Slider
                aria-label={labels[key]}
                min={0}
                max={100}
                step={1}
                value={[positions[key]]}
                onValueChange={([position]) => updatePosition(key, position)}
              />
              <Input
                id={`${id}-${key}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
                value={inputDrafts[key] ?? positions[key]}
                aria-invalid={invalidKey === key}
                aria-describedby={
                  invalidKey === key ? `${id}-invalid` : undefined
                }
                onChange={(event) =>
                  setInputDrafts((current) => ({
                    ...current,
                    [key]: event.target.value,
                  }))
                }
                onBlur={() => commitInput(key)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    commitInput(key);
                  }
                }}
              />
            </div>
          ))}
          {invalidKey && (
            <p
              id={`${id}-invalid`}
              role="alert"
              className="text-danger-600 m-0 text-sm"
            >
              {intl.formatMessage({
                id: "appearance.invalidAdjustment",
                defaultMessage: "请输入 0 到 100 之间的整数。",
              })}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
