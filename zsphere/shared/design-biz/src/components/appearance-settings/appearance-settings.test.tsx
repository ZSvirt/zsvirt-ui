import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { OverlayProvider } from "@zstack/design";
import type {
  AppearancePreferences,
  AppearanceSnapshot,
} from "@zstack/zsphere-appearance";
import type * as AppearanceModule from "@zstack/zsphere-appearance";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  fromAppearanceControl,
  toAppearanceControl,
} from "./appearance-controls";
import {
  AppearanceSettingsProvider,
  useAppearanceSettings,
} from "./appearance-settings";

const appearanceMock = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const preferences: AppearancePreferences = {
    mode: "dark",
    preset: "standard",
    brightness: 100,
    contrast: 100,
    grayscale: 0,
    sepia: 0,
  };
  const initial: AppearanceSnapshot = {
    preferences,
    effective: { ...preferences, mode: "dark" },
    status: "active",
    theme: "blue",
  };
  return {
    initial,
    snapshot: initial,
    committed: initial,
    systemMode: "dark" as "light" | "dark",
    listeners,
    appearance: {
      getSnapshot: vi.fn<() => AppearanceSnapshot>(),
      subscribe: vi.fn((listener: () => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      }),
      previewPreferences: vi.fn<(preferences: AppearancePreferences) => void>(),
      clearPreview: vi.fn(),
      savePreferences: vi.fn<(preferences: AppearancePreferences) => void>(),
    },
    defaults: {
      mode: "system" as const,
      preset: "standard" as const,
      brightness: 100,
      contrast: 100,
      grayscale: 0,
      sepia: 0,
    },
  };
});

vi.mock("@zstack/zsphere-appearance", async (importOriginal) => ({
  ...(await importOriginal<typeof AppearanceModule>()),
  appearance: appearanceMock.appearance,
  DEFAULT_APPEARANCE_PREFERENCES: appearanceMock.defaults,
}));

function publish(snapshot: AppearanceSnapshot) {
  appearanceMock.snapshot = snapshot;
  appearanceMock.listeners.forEach((listener) => listener());
}

function setInitialMode(
  mode: AppearancePreferences["mode"],
  effectiveMode: "light" | "dark",
) {
  appearanceMock.systemMode = effectiveMode;
  appearanceMock.snapshot = {
    ...appearanceMock.initial,
    preferences: { ...appearanceMock.initial.preferences, mode },
    effective: { ...appearanceMock.initial.effective, mode: effectiveMode },
  };
  appearanceMock.committed = appearanceMock.snapshot;
}

function changeSystemMode(mode: "light" | "dark") {
  appearanceMock.systemMode = mode;
  publish({
    ...appearanceMock.snapshot,
    effective: { ...appearanceMock.snapshot.effective, mode },
  });
}

function TestEntries() {
  const { open } = useAppearanceSettings();
  return (
    <>
      <button type="button" data-testid="page-action">
        Page action
      </button>
      <button
        type="button"
        data-testid="entry-a"
        onClick={(event) => open(event.currentTarget)}
      >
        Open A
      </button>
      <button
        type="button"
        data-testid="entry-b"
        onClick={(event) => open(event.currentTarget)}
      >
        Open B
      </button>
    </>
  );
}

function renderProvider() {
  return render(
    <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
      <OverlayProvider>
        <AppearanceSettingsProvider>
          <TestEntries />
        </AppearanceSettingsProvider>
      </OverlayProvider>
    </IntlProvider>,
  );
}

async function openPanel() {
  renderProvider();
  fireEvent.click(screen.getByTestId("entry-a"));
  return screen.findByRole("dialog", { name: "设置主题模式" });
}

beforeEach(() => {
  vi.clearAllMocks();
  appearanceMock.snapshot = appearanceMock.initial;
  appearanceMock.committed = appearanceMock.initial;
  appearanceMock.systemMode = "dark";
  appearanceMock.appearance.getSnapshot.mockImplementation(
    () => appearanceMock.snapshot,
  );
  appearanceMock.appearance.previewPreferences.mockImplementation(
    (preferences) => {
      publish({
        ...appearanceMock.snapshot,
        preferences,
        effective: {
          ...preferences,
          mode:
            preferences.mode === "system"
              ? appearanceMock.systemMode
              : preferences.mode,
        },
      });
    },
  );
  appearanceMock.appearance.clearPreview.mockImplementation(() => {
    publish(appearanceMock.committed);
  });
  appearanceMock.appearance.savePreferences.mockImplementation(
    (preferences) => {
      appearanceMock.committed = {
        ...appearanceMock.snapshot,
        preferences,
        effective: {
          ...preferences,
          mode:
            preferences.mode === "system"
              ? appearanceMock.systemMode
              : preferences.mode,
        },
        errorCode: undefined,
      };
      publish(appearanceMock.committed);
    },
  );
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
  vi.restoreAllMocks();
  appearanceMock.listeners.clear();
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

describe("AppearanceSettingsProvider", () => {
  it("establishes a preview as soon as the dialog opens, before any edits", async () => {
    renderProvider();
    expect(appearanceMock.appearance.previewPreferences).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("entry-a"));
    await screen.findByRole("dialog", { name: "设置主题模式" });
    expect(
      appearanceMock.appearance.previewPreferences,
    ).toHaveBeenCalledExactlyOnceWith(appearanceMock.initial.preferences);
    expect(appearanceMock.appearance.savePreferences).not.toHaveBeenCalled();
  });

  it.each([
    ["dark", "dark", "深色模式"],
    ["light", "light", "浅色模式"],
    ["system", "dark", "跟随系统"],
    ["system", "light", "跟随系统"],
  ] as const)(
    "shows three mode cards and effects according to %s/%s",
    async (mode, effectiveMode, label) => {
      setInitialMode(mode, effectiveMode);
      const panel = await openPanel();
      const modes = within(panel).getByRole("radiogroup", { name: "主题模式" });
      expect(within(modes).getAllByRole("radio")).toHaveLength(3);
      expect(within(modes).getByRole("radio", { name: label })).toBeChecked();
      const effects = within(panel).getByText("深色模式显示效果");
      expect(effects.closest("[hidden]") !== null).toBe(
        effectiveMode !== "dark",
      );
      expect(
        within(panel).queryByRole("radiogroup", { name: "效果预设" }) !== null,
      ).toBe(effectiveMode === "dark");
      const close = within(panel).getByRole("button", { name: "关闭" });
      expect(close.className).toContain("hover:bg-transparent");
      expect(close.className).not.toContain("hover:bg-neutral-100");
      expect(
        within(panel).getByText("主题模式仅影响当前浏览器的界面外观。"),
      ).toBeInTheDocument();
      expect(appearanceMock.appearance.savePreferences).not.toHaveBeenCalled();
    },
  );

  it("previews mode changes and saves the selected personal mode only on confirm", async () => {
    appearanceMock.systemMode = "light";
    await openPanel();
    fireEvent.click(screen.getByRole("radio", { name: "浅色模式" }));
    expect(screen.getByText("深色模式显示效果")).not.toBeVisible();
    fireEvent.click(screen.getByRole("radio", { name: "跟随系统" }));
    expect(screen.getByRole("radio", { name: "跟随系统" })).toBeChecked();
    expect(screen.getByText("深色模式显示效果")).not.toBeVisible();
    expect(
      appearanceMock.appearance.previewPreferences,
    ).toHaveBeenLastCalledWith({
      ...appearanceMock.initial.preferences,
      mode: "system",
    });
    expect(appearanceMock.appearance.savePreferences).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "确定" }));
    expect(appearanceMock.appearance.savePreferences).toHaveBeenCalledWith({
      ...appearanceMock.initial.preferences,
      mode: "system",
    });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("hides effects on OS changes while preserving the custom draft and its validation", async () => {
    setInitialMode("system", "dark");
    await openPanel();
    fireEvent.click(screen.getByRole("radio", { name: "自定义" }));
    appearanceMock.appearance.previewPreferences.mockClear();
    const input = screen.getByRole("spinbutton", { name: "亮度" });
    fireEvent.change(input, { target: { value: "101" } });
    expect(screen.getByRole("button", { name: "确定" })).toBeDisabled();

    act(() => changeSystemMode("light"));
    expect(input).not.toBeVisible();
    expect(input).toHaveValue(101);
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "确定" })).toBeEnabled();
    expect(screen.getByRole("radio", { name: "跟随系统" })).toBeChecked();

    act(() => changeSystemMode("dark"));
    expect(screen.getByRole("spinbutton", { name: "亮度" })).toBe(input);
    expect(input).toBeVisible();
    expect(input).toHaveValue(101);
    expect(screen.getByRole("radio", { name: "自定义" })).toBeChecked();
    expect(screen.getByRole("button", { name: "确定" })).toBeDisabled();
    expect(appearanceMock.appearance.previewPreferences).not.toHaveBeenCalled();
    expect(appearanceMock.appearance.savePreferences).not.toHaveBeenCalled();
  });

  it("allows light mode to save without persisting a hidden invalid adjustment", async () => {
    await openPanel();
    fireEvent.click(screen.getByRole("radio", { name: "自定义" }));
    fireEvent.change(screen.getByRole("spinbutton", { name: "亮度" }), {
      target: { value: "101" },
    });
    fireEvent.click(screen.getByRole("radio", { name: "浅色模式" }));
    expect(screen.getByRole("button", { name: "确定" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "确定" }));
    expect(appearanceMock.appearance.savePreferences).toHaveBeenCalledWith({
      ...appearanceMock.initial.preferences,
      mode: "light",
      preset: "custom",
    });
  });

  it("offers four presets and exposes numeric controls only for custom", async () => {
    await openPanel();
    const presets = screen.getByRole("radiogroup", { name: "效果预设" });
    expect(within(presets).getAllByRole("radio")).toHaveLength(4);
    expect(screen.getByRole("radio", { name: "标准" })).toBeChecked();
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    const reset = screen.getByRole("button", { name: "恢复默认" });
    expect(reset).toBeDisabled();
    fireEvent.focus(reset.parentElement!);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "当前已为标准模式，无需恢复默认。",
    );

    fireEvent.click(screen.getByRole("radio", { name: "自定义" }));
    expect(screen.getAllByRole("spinbutton")).toHaveLength(3);
    expect(screen.getByRole("spinbutton", { name: "亮度" })).toHaveValue(50);
    expect(screen.getByRole("spinbutton", { name: "对比度" })).toHaveValue(50);
    expect(screen.getByRole("spinbutton", { name: "灰度" })).toHaveValue(0);
    for (const input of screen.getAllByRole("spinbutton")) {
      expect(input).toHaveAttribute("min", "0");
      expect(input).toHaveAttribute("max", "100");
      expect(input).toHaveAttribute("step", "1");
    }
    expect(screen.getByRole("button", { name: "恢复默认" })).toBeEnabled();
    expect(screen.queryByText("暖色")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "高级设置" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("radio", { name: "跟随平台" }),
    ).not.toBeInTheDocument();
    expect(
      appearanceMock.appearance.previewPreferences,
    ).toHaveBeenLastCalledWith({
      ...appearanceMock.initial.preferences,
      preset: "custom",
    });
  });

  it("saves the custom preset with standard values and restores it when reopened", async () => {
    await openPanel();
    fireEvent.click(screen.getByRole("radio", { name: "自定义" }));
    fireEvent.click(screen.getByRole("button", { name: "确定" }));
    expect(
      appearanceMock.appearance.savePreferences,
    ).toHaveBeenCalledExactlyOnceWith({
      ...appearanceMock.initial.preferences,
      preset: "custom",
    });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    fireEvent.click(screen.getByTestId("entry-a"));
    await screen.findByRole("dialog", { name: "设置主题模式" });
    expect(screen.getByRole("radio", { name: "自定义" })).toBeChecked();
    expect(screen.getByRole("spinbutton", { name: "亮度" })).toHaveValue(50);
    expect(screen.getByRole("spinbutton", { name: "对比度" })).toHaveValue(50);
    expect(screen.getByRole("spinbutton", { name: "灰度" })).toHaveValue(0);
    expect(screen.getByRole("button", { name: "恢复默认" })).toBeEnabled();
    expect(
      appearanceMock.appearance.previewPreferences,
    ).toHaveBeenLastCalledWith({
      ...appearanceMock.initial.preferences,
      preset: "custom",
    });
  });

  it.each([
    ["亮度", "brightness", 85, 115],
    ["对比度", "contrast", 85, 120],
    ["灰度", "grayscale", 0, 30],
  ] as const)(
    "previews and saves %s at the supported input boundaries",
    async (label, key, min, max) => {
      await openPanel();
      fireEvent.click(screen.getByRole("radio", { name: "自定义" }));
      fireEvent.keyDown(screen.getByRole("slider", { name: label }), {
        key: "End",
      });
      const input = screen.getByRole("spinbutton", { name: label });
      fireEvent.change(input, { target: { value: "0" } });
      fireEvent.blur(input);
      expect(
        appearanceMock.appearance.previewPreferences,
      ).toHaveBeenLastCalledWith({
        ...appearanceMock.initial.preferences,
        preset: "custom",
        [key]: min,
      });
      fireEvent.change(input, { target: { value: "100" } });
      fireEvent.keyDown(input, { key: "Enter" });
      expect(
        appearanceMock.appearance.previewPreferences,
      ).toHaveBeenLastCalledWith({
        ...appearanceMock.initial.preferences,
        preset: "custom",
        [key]: max,
      });
      expect(screen.getByRole("radio", { name: "自定义" })).toBeChecked();
      fireEvent.click(screen.getByRole("button", { name: "确定" }));
      expect(
        appearanceMock.appearance.savePreferences,
      ).toHaveBeenLastCalledWith({
        ...appearanceMock.initial.preferences,
        preset: "custom",
        [key]: max,
      });
    },
  );

  it.each(["101", "-1", "50.5", ""])(
    "rejects invalid custom input %s until a valid preset replaces it",
    async (value) => {
      await openPanel();
      fireEvent.click(screen.getByRole("radio", { name: "自定义" }));
      appearanceMock.appearance.previewPreferences.mockClear();
      const input = screen.getByRole("spinbutton", { name: "亮度" });
      fireEvent.change(input, { target: { value } });
      fireEvent.blur(input);
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(screen.getByRole("alert")).toHaveTextContent("0 到 100");
      expect(screen.getByRole("button", { name: "确定" })).toBeDisabled();
      fireEvent.click(screen.getByRole("button", { name: "确定" }));
      expect(
        appearanceMock.appearance.previewPreferences,
      ).not.toHaveBeenCalled();
      expect(appearanceMock.appearance.savePreferences).not.toHaveBeenCalled();
      expect(
        screen.getByRole("dialog", { name: "设置主题模式" }),
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole("radio", { name: "柔和" }));
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "确定" })).toBeEnabled();
      expect(
        appearanceMock.appearance.previewPreferences,
      ).toHaveBeenLastCalledWith({
        ...appearanceMock.initial.preferences,
        preset: "soft",
        brightness: 95,
        contrast: 95,
        grayscale: 5,
      });
    },
  );

  it.each(["dark", "system"] as const)(
    "restores standard effects without resetting the %s mode or saving early",
    async (mode) => {
      setInitialMode(mode, "dark");
      await openPanel();
      fireEvent.click(screen.getByRole("radio", { name: "清晰" }));
      expect(
        appearanceMock.appearance.previewPreferences,
      ).toHaveBeenLastCalledWith({
        ...appearanceMock.initial.preferences,
        mode,
        preset: "clear",
        brightness: 102,
        contrast: 112,
      });
      expect(screen.getByRole("button", { name: "恢复默认" })).toBeEnabled();
      fireEvent.click(screen.getByRole("button", { name: "恢复默认" }));
      expect(screen.getByRole("radio", { name: "标准" })).toBeChecked();
      expect(screen.getByRole("button", { name: "恢复默认" })).toBeDisabled();
      expect(
        appearanceMock.appearance.previewPreferences,
      ).toHaveBeenLastCalledWith({
        ...appearanceMock.defaults,
        mode,
      });
      expect(appearanceMock.appearance.savePreferences).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "确定" }));
      expect(
        appearanceMock.appearance.savePreferences,
      ).toHaveBeenLastCalledWith({
        ...appearanceMock.defaults,
        mode,
      });
    },
  );

  it("keeps custom selected when slider values return to standard", async () => {
    await openPanel();
    fireEvent.click(screen.getByRole("radio", { name: "自定义" }));
    const brightness = screen.getByRole("slider", { name: "亮度" });
    fireEvent.keyDown(brightness, { key: "Home" });
    fireEvent.keyDown(brightness, { key: "End" });
    const input = screen.getByRole("spinbutton", { name: "亮度" });
    fireEvent.change(input, { target: { value: "50" } });
    fireEvent.blur(input);
    expect(screen.getByRole("radio", { name: "自定义" })).toBeChecked();
    expect(
      appearanceMock.appearance.previewPreferences,
    ).toHaveBeenLastCalledWith({
      ...appearanceMock.initial.preferences,
      preset: "custom",
    });
  });

  it("keeps slider previews usable while the theme engine is loading", async () => {
    appearanceMock.snapshot = {
      ...appearanceMock.initial,
      status: "loading",
    };
    await openPanel();
    fireEvent.click(screen.getByRole("radio", { name: "自定义" }));
    const input = screen.getByRole("spinbutton", { name: "灰度" });
    fireEvent.change(input, { target: { value: "50" } });
    fireEvent.blur(input);
    expect(
      appearanceMock.appearance.previewPreferences,
    ).toHaveBeenLastCalledWith(expect.objectContaining({ grayscale: 15 }));
    expect(screen.queryByText("正在应用显示效果…")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(input).toBeEnabled();
    expect(screen.getByRole("button", { name: "确定" })).toBeEnabled();
  });

  it("shows an engine failure and retries the existing preview", async () => {
    appearanceMock.snapshot = {
      ...appearanceMock.initial,
      status: "error",
      errorCode: "appearance-engine-enable-failed",
    };
    await openPanel();
    expect(screen.getByRole("alert")).toHaveTextContent("显示效果未能完整应用");
    appearanceMock.appearance.previewPreferences.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    expect(
      appearanceMock.appearance.previewPreferences,
    ).toHaveBeenCalledExactlyOnceWith(appearanceMock.initial.preferences);
    expect(appearanceMock.appearance.savePreferences).not.toHaveBeenCalled();
  });

  it.each(["cancel", "escape", "close"])(
    "clears the preview and restores focus to the opener through %s",
    async (method) => {
      renderProvider();
      const entry = screen.getByTestId("entry-b");
      fireEvent.click(entry);
      const panel = await screen.findByRole("dialog", { name: "设置主题模式" });
      expect(panel).toHaveAttribute("aria-modal", "true");
      expect(document.querySelector("[data-overlay-mask]")).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Page action" }),
      ).not.toBeInTheDocument();
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
      await waitFor(() => expect(panel).toHaveFocus());
      fireEvent.click(screen.getByRole("radio", { name: "柔和" }));
      if (method === "escape") {
        fireEvent.keyDown(panel, { key: "Escape" });
      } else {
        fireEvent.click(
          screen.getByRole("button", {
            name: method === "cancel" ? "取消" : "关闭",
          }),
        );
      }
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(entry).toHaveFocus();
      });
      expect(appearanceMock.appearance.clearPreview).toHaveBeenCalled();
      expect(appearanceMock.appearance.savePreferences).not.toHaveBeenCalled();
      expect(appearanceMock.snapshot.preferences).toEqual(
        appearanceMock.initial.preferences,
      );
    },
  );

  it("clears an outstanding preview and subscriptions when the provider unmounts", async () => {
    const { unmount } = renderProvider();
    fireEvent.click(screen.getByTestId("entry-a"));
    await screen.findByRole("dialog", { name: "设置主题模式" });
    fireEvent.click(screen.getByRole("radio", { name: "清晰" }));
    unmount();
    expect(appearanceMock.appearance.clearPreview).toHaveBeenCalled();
    expect(appearanceMock.listeners.size).toBe(0);
    expect(appearanceMock.appearance.savePreferences).not.toHaveBeenCalled();
  });

  it("retains the draft and focus after storage failure and allows the same draft to be retried", async () => {
    appearanceMock.appearance.savePreferences.mockImplementationOnce(() => {
      throw new Error("storage denied");
    });
    await openPanel();
    fireEvent.click(screen.getByRole("radio", { name: "柔和" }));
    fireEvent.click(screen.getByRole("button", { name: "确定" }));
    expect(screen.getByRole("alert")).toHaveTextContent("预览尚未保存");
    expect(
      screen.getByRole("dialog", { name: "设置主题模式" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "柔和" })).toBeChecked();
    expect(appearanceMock.appearance.clearPreview).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "确定" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "确定" }));
    expect(appearanceMock.appearance.savePreferences).toHaveBeenCalledTimes(2);
    expect(appearanceMock.appearance.savePreferences.mock.calls[1]).toEqual(
      appearanceMock.appearance.savePreferences.mock.calls[0],
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getByTestId("entry-a")).toHaveFocus();
    });
  });

  it("fails explicitly when the hook is used without its provider", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const preventExpectedError = (event: ErrorEvent) => event.preventDefault();
    window.addEventListener("error", preventExpectedError);
    const MissingProvider = () => {
      useAppearanceSettings();
      return null;
    };
    expect(() =>
      render(
        <IntlProvider locale="zh-CN">
          <MissingProvider />
        </IntlProvider>,
      ),
    ).toThrow(
      "useAppearanceSettings must be used within AppearanceSettingsProvider",
    );
    window.removeEventListener("error", preventExpectedError);
    consoleError.mockRestore();
  });
});
