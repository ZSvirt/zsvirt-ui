import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  OverlayProvider,
} from "@zstack/design";
import type {
  AppearancePreferences,
  AppearanceSnapshot,
} from "@zstack/zsphere-appearance";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppearanceMenu } from "./appearance-menu";

const mock = vi.hoisted(() => {
  const preferences: AppearancePreferences = {
    mode: "light",
    preset: "custom",
    brightness: 95,
    contrast: 95,
    grayscale: 5,
    sepia: 0,
  };
  const initial: AppearanceSnapshot = {
    preferences,
    effective: { ...preferences, mode: "light" },
    status: "active",
    theme: "blue",
  };
  return {
    initial,
    snapshot: initial,
    listeners: new Set<() => void>(),
    save: vi.fn(),
  };
});

vi.mock("@zstack/zsphere-appearance", () => ({
  appearance: {
    getSnapshot: () => mock.snapshot,
    subscribe: (listener: () => void) => {
      mock.listeners.add(listener);
      return () => mock.listeners.delete(listener);
    },
    savePreferences: mock.save,
  },
}));

function publish(snapshot: AppearanceSnapshot) {
  mock.snapshot = snapshot;
  mock.listeners.forEach((listener) => listener());
}

function renderMenu(onOpenSettings = vi.fn()) {
  return render(
    <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
      <OverlayProvider>
        <DropdownMenu defaultOpen>
          <DropdownMenuTrigger>Admin</DropdownMenuTrigger>
          <DropdownMenuContent>
            <AppearanceMenu onOpenSettings={onOpenSettings} />
          </DropdownMenuContent>
        </DropdownMenu>
      </OverlayProvider>
    </IntlProvider>,
  );
}

beforeEach(() => {
  mock.snapshot = mock.initial;
  mock.save.mockImplementation((preferences: AppearancePreferences) => {
    publish({
      ...mock.snapshot,
      preferences,
      effective: {
        ...preferences,
        mode: preferences.mode === "system" ? "light" : preferences.mode,
      },
    });
  });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  mock.listeners.clear();
});

describe("AppearanceMenu", () => {
  it.each([
    ["light", "light", "浅色"],
    ["dark", "dark", "深色"],
    ["system", "light", "跟随系统"],
    ["system", "dark", "跟随系统"],
  ] as const)(
    "shows three personal modes and a settings entry for preference %s with effective mode %s",
    (mode, effectiveMode, selectedLabel) => {
      mock.snapshot = {
        ...mock.initial,
        preferences: { ...mock.initial.preferences, mode },
        effective: { ...mock.initial.effective, mode: effectiveMode },
      };
      renderMenu();
      expect(screen.getAllByRole("menuitemradio")).toHaveLength(3);
      expect(screen.getByRole("menuitem", { name: "主题模式" })).toBeTruthy();
      expect(screen.queryByText("更多设置")).toBeNull();
      expect(
        screen
          .getByRole("menuitemradio", { name: selectedLabel })
          .getAttribute("aria-checked"),
      ).toBe("true");
      expect(screen.queryByRole("menuitem", { name: /显示效果/ })).toBeNull();
      expect(screen.queryByRole("dialog")).toBeNull();
    },
  );

  it.each([
    { brightness: 100, contrast: 100, grayscale: 0, sepia: 0 },
    { brightness: 95, contrast: 110, grayscale: 5, sepia: 10 },
  ])(
    "saves modes immediately, preserves existing adjustments %j and keeps the menu open",
    (adjustments) => {
      const preferences = { ...mock.initial.preferences, ...adjustments };
      mock.snapshot = {
        ...mock.initial,
        preferences,
        effective: { ...mock.initial.effective },
      };
      const open = vi.fn();
      renderMenu(open);
      fireEvent.click(screen.getByRole("menuitemradio", { name: "深色" }));
      expect(mock.save).toHaveBeenLastCalledWith({
        ...preferences,
        mode: "dark",
      });
      expect(
        screen
          .getByRole("menuitemradio", { name: "深色" })
          .getAttribute("aria-checked"),
      ).toBe("true");
      expect(screen.queryByRole("menuitem", { name: /显示效果/ })).toBeNull();
      fireEvent.click(screen.getByRole("menuitemradio", { name: "跟随系统" }));
      expect(mock.save).toHaveBeenLastCalledWith({
        ...preferences,
        mode: "system",
      });
      expect(
        screen
          .getByRole("menuitemradio", { name: "跟随系统" })
          .getAttribute("aria-checked"),
      ).toBe("true");
      expect(screen.getAllByRole("menuitemradio")).toHaveLength(3);
      expect(screen.queryByRole("menuitem", { name: /显示效果/ })).toBeNull();
      for (const [label, mode] of [
        ["浅色", "light"],
        ["深色", "dark"],
      ] as const) {
        fireEvent.click(screen.getByRole("menuitemradio", { name: label }));
        expect(mock.save).toHaveBeenLastCalledWith({ ...preferences, mode });
      }
      expect(open).not.toHaveBeenCalled();
    },
  );

  it("tracks OS changes while retaining system selection", () => {
    mock.snapshot = {
      ...mock.initial,
      preferences: { ...mock.initial.preferences, mode: "system" },
    };
    renderMenu();
    for (const mode of ["dark", "light"] as const) {
      act(() =>
        publish({
          ...mock.snapshot,
          effective: { ...mock.snapshot.effective, mode },
        }),
      );
      expect(
        screen
          .getByRole("menuitemradio", { name: "跟随系统" })
          .getAttribute("aria-checked"),
      ).toBe("true");
      expect(screen.getAllByRole("menuitemradio")).toHaveLength(3);
      expect(screen.queryByRole("menuitem", { name: /显示效果/ })).toBeNull();
    }
    expect(mock.save).not.toHaveBeenCalled();
  });

  it("supports keyboard selection without closing the menu", () => {
    const open = vi.fn();
    renderMenu(open);
    const dark = screen.getByRole("menuitemradio", {
      name: "深色",
    });
    act(() => dark.focus());
    fireEvent.keyDown(dark, { key: "Enter" });
    expect(mock.save).toHaveBeenCalledWith({
      ...mock.initial.preferences,
      mode: "dark",
    });
    expect(
      screen
        .getByRole("menuitemradio", { name: "深色" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    expect(screen.getAllByRole("menuitemradio")).toHaveLength(3);
    expect(screen.queryByRole("menuitem", { name: /显示效果/ })).toBeNull();
    expect(open).not.toHaveBeenCalled();
  });

  it("reports persistence failure without changing the selected mode and clears it after retry", () => {
    mock.save.mockImplementationOnce(() => {
      throw new Error("storage denied");
    });
    renderMenu();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "深色" }));
    expect(screen.getByRole("alert").textContent).toContain("无法保存主题模式");
    expect(
      screen
        .getByRole("menuitemradio", { name: "浅色" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    expect(screen.queryByRole("menuitem", { name: /显示效果/ })).toBeNull();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "深色" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen
        .getByRole("menuitemradio", { name: "深色" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    expect(mock.save).toHaveBeenCalledTimes(2);
  });

  it("removes its appearance subscription on unmount", () => {
    const { unmount } = renderMenu();
    expect(mock.listeners.size).toBe(1);
    unmount();
    expect(mock.listeners.size).toBe(0);
  });

  it.each(["row", "label", "keyboard"])(
    "opens settings through %s and closes the dropdown",
    (method) => {
      const open = vi.fn();
      renderMenu(open);
      const entry = screen.getByRole("menuitem", { name: "主题模式" });
      if (method === "row") {
        fireEvent.click(entry);
      } else if (method === "label") {
        fireEvent.click(screen.getByText("主题模式"));
      } else {
        act(() => entry.focus());
        fireEvent.keyDown(entry, { key: "Enter" });
      }
      expect(open).toHaveBeenCalledTimes(1);
      expect(mock.save).not.toHaveBeenCalled();
      expect(screen.queryByRole("menu")).toBeNull();
    },
  );
});
