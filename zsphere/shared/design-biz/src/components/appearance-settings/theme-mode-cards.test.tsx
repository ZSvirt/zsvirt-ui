import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { AppearancePreferences } from "@zstack/zsphere-appearance";
import { useState } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ThemeModeCards } from "./theme-mode-cards";

afterEach(cleanup);

describe("ThemeModeCards", () => {
  it("renders three mode options and keeps the choice controlled", () => {
    const onChange = vi.fn();
    render(
      <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
        <ThemeModeCards value="system" onChange={onChange} />
      </IntlProvider>,
    );
    expect(
      screen.getByRole("radiogroup", { name: "主题模式" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(screen.getByRole("radio", { name: "跟随系统" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "深色模式" }));
    expect(onChange).toHaveBeenLastCalledWith("dark");
    expect(screen.getByRole("radio", { name: "跟随系统" })).toBeChecked();
  });

  it("allows keyboard navigation to select a mode and wraps from last to first", async () => {
    function Controlled() {
      const [mode, setMode] = useState<AppearancePreferences["mode"]>("light");
      return <ThemeModeCards value={mode} onChange={setMode} />;
    }
    render(
      <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
        <Controlled />
      </IntlProvider>,
    );
    const light = screen.getByRole("radio", { name: "浅色模式" });
    const dark = screen.getByRole("radio", { name: "深色模式" });
    const system = screen.getByRole("radio", { name: "跟随系统" });
    light.focus();
    fireEvent.keyDown(light, { key: "ArrowRight" });
    await waitFor(() => expect(dark).toBeChecked());
    expect(dark).toHaveFocus();
    fireEvent.keyDown(dark, { key: "ArrowRight" });
    await waitFor(() => expect(system).toBeChecked());
    fireEvent.keyDown(system, { key: "ArrowRight" });
    await waitFor(() => expect(light).toBeChecked());
    expect(light).toHaveFocus();
  });
});
