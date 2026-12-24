import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { OverlayProvider } from "@zstack/design";
import {
  DEFAULT_APPEARANCE_PREFERENCES,
  type AppearancePreferences,
} from "@zstack/zsphere-appearance";
import { useState, type ComponentProps } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AppearanceControls,
  fromAppearanceControl,
  toAppearanceControl,
} from "./appearance-controls";

const initial: AppearancePreferences = {
  ...DEFAULT_APPEARANCE_PREFERENCES,
  mode: "dark",
};

function renderControls(
  props: Partial<Omit<ComponentProps<typeof AppearanceControls>, "value">> = {},
  initialValue = initial,
) {
  const onChange = vi.fn();
  const onValidityChange = vi.fn();
  function Controls() {
    const [value, setValue] = useState(initialValue);
    return (
      <AppearanceControls
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
        onValidityChange={onValidityChange}
        {...props}
      />
    );
  }
  render(
    <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
      <OverlayProvider>
        <Controls />
      </OverlayProvider>
    </IntlProvider>,
  );
  return { onChange, onValidityChange };
}

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("appearance adjustment scales", () => {
  it.each([
    ["brightness", 85, 100, 115],
    ["contrast", 85, 100, 120],
    ["grayscale", 0, 15, 30],
  ] as const)("maps %s endpoints and midpoint", (key, min, middle, max) => {
    expect(
      [0, 50, 100].map((position) => fromAppearanceControl(key, position)),
    ).toEqual([min, middle, max]);
    expect(
      [min, middle, max].map((value) => toAppearanceControl(key, value)),
    ).toEqual([0, 50, 100]);
    for (let value = min; value <= max; value++) {
      expect(fromAppearanceControl(key, toAppearanceControl(key, value))).toBe(
        value,
      );
    }
  });
});

describe("AppearanceControls", () => {
  it("disables reset for standard and explains why on focus", async () => {
    const onReset = vi.fn();
    renderControls({ onReset });
    const reset = screen.getByRole("button", { name: "恢复默认" });
    expect(reset).toBeDisabled();
    fireEvent.click(reset);
    expect(onReset).not.toHaveBeenCalled();
    fireEvent.focus(reset.parentElement!);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "当前已为标准模式，无需恢复默认。",
    );
  });

  it.each(["柔和", "清晰", "自定义"])(
    "enables reset after selecting %s and disables it again for standard",
    (name) => {
      const onReset = vi.fn();
      renderControls({ onReset });
      fireEvent.click(screen.getByRole("radio", { name }));
      expect(screen.getByRole("button", { name: "恢复默认" })).toBeEnabled();
      fireEvent.click(screen.getByRole("radio", { name: "标准" }));
      expect(screen.getByRole("button", { name: "恢复默认" })).toBeDisabled();
      expect(onReset).not.toHaveBeenCalled();
    },
  );

  it("keeps custom selected even when all values match the standard preset", () => {
    const { onChange } = renderControls();
    expect(screen.getAllByRole("radio")).toHaveLength(4);
    expect(screen.getByRole("radio", { name: "标准" })).toBeChecked();
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "自定义" }));
    expect(screen.getByRole("radio", { name: "自定义" })).toBeChecked();
    expect(screen.getByRole("spinbutton", { name: "亮度" })).toHaveValue(50);
    expect(screen.getByRole("spinbutton", { name: "对比度" })).toHaveValue(50);
    expect(screen.getByRole("spinbutton", { name: "灰度" })).toHaveValue(0);
    expect(onChange).toHaveBeenLastCalledWith({ ...initial, preset: "custom" });

    const input = screen.getByRole("spinbutton", { name: "亮度" });
    fireEvent.change(input, { target: { value: "0" } });
    fireEvent.blur(input);
    fireEvent.change(input, { target: { value: "50" } });
    fireEvent.blur(input);
    expect(screen.getByRole("radio", { name: "自定义" })).toBeChecked();
    expect(onChange).toHaveBeenLastCalledWith({ ...initial, preset: "custom" });
  });

  it("applies a preset, hides custom inputs and preserves theme mode", () => {
    const { onChange } = renderControls();
    fireEvent.click(screen.getByRole("radio", { name: "自定义" }));
    fireEvent.click(screen.getByRole("radio", { name: "清晰" }));
    const expected = {
      ...initial,
      preset: "clear",
      brightness: 102,
      contrast: 112,
      grayscale: 0,
      sepia: 0,
    };
    expect(onChange).toHaveBeenLastCalledWith(expected);
    expect(screen.getByRole("radio", { name: "清晰" })).toBeChecked();
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
  });

  it.each(["101", "-1", "50.5", ""])(
    "rejects an invalid draft %s until a valid preset replaces it",
    (draft) => {
      const { onChange, onValidityChange } = renderControls();
      fireEvent.click(screen.getByRole("radio", { name: "自定义" }));
      onChange.mockClear();
      const input = screen.getByRole("spinbutton", { name: "亮度" });
      fireEvent.change(input, { target: { value: draft } });
      fireEvent.blur(input);
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(screen.getByRole("alert")).toHaveTextContent("0 到 100");
      expect(onValidityChange).toHaveBeenLastCalledWith(false);
      expect(onChange).not.toHaveBeenCalled();
  
      fireEvent.click(screen.getByRole("radio", { name: "柔和" }));
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(onValidityChange).toHaveBeenLastCalledWith(true);
      expect(onChange).toHaveBeenCalledOnce();
    },
  );

  it("commits valid input on Enter through the existing numerical mapping", () => {
    const { onChange } = renderControls();
    fireEvent.click(screen.getByRole("radio", { name: "自定义" }));
    const input = screen.getByRole("spinbutton", { name: "灰度" });
    fireEvent.change(input, { target: { value: "50" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith({ ...initial, preset: "custom", grayscale: 15 });
    expect(input).toHaveValue(50);
    expect(screen.getByRole("radio", { name: "自定义" })).toBeChecked();
  });

  it("shows custom inputs immediately for non-preset values", () => {
    renderControls({}, { ...initial, preset: "custom", brightness: 92 });
    expect(screen.getByRole("radio", { name: "自定义" })).toBeChecked();
    expect(screen.getAllByRole("spinbutton")).toHaveLength(3);
  });

  it("previews and commits a keyboard slider adjustment without leaving custom", () => {
    const { onChange } = renderControls();
    fireEvent.click(screen.getByRole("radio", { name: "自定义" }));
    fireEvent.keyDown(screen.getByRole("slider", { name: "亮度" }), {
      key: "End",
    });
    expect(onChange).toHaveBeenLastCalledWith({ ...initial, preset: "custom", brightness: 115 });
    expect(screen.getByRole("spinbutton", { name: "亮度" })).toHaveValue(100);
    expect(screen.getByRole("radio", { name: "自定义" })).toBeChecked();
  });

});
