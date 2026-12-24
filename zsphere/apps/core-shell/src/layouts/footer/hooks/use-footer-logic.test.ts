import { act, renderHook } from "@testing-library/react";
import { useRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { COLLAPSED_HEIGHT, TAB_KEYS } from "../constants";
import { useFooterLogic } from "./use-footer-logic";

vi.mock("@zstack/zsphere-types", () => ({
  Identity: { IAM1SystemAdmin: "system", IAM1AuditAdmin: "audit" },
}));
vi.mock("../../../layouts/constant", () => ({
  PREDEFINED_OTHER_UUID: "other",
  SodRoleMap: {},
}));

function useTestFooter() {
  const [currentTab, setCurrentTab] = useState<string>(TAB_KEYS.OPERATION_LOG);
  const [lastCurrentTab, setLastCurrentTab] = useState<string>(
    TAB_KEYS.OPERATION_LOG,
  );
  const [visible, setVisible] = useState(false);
  const alarmListControllerRef = useRef({ filter: vi.fn() });
  const logic = useFooterLogic({
    currentUser: {},
    currentTab,
    setCurrentTab,
    lastCurrentTab,
    setLastCurrentTab,
    visible,
    setVisible,
    setSize: vi.fn(),
    alarmListControllerRef,
  });
  return { ...logic, currentTab, lastCurrentTab, visible };
}

describe("footer panel selection", () => {
  it("opens the clicked tab and restores it after arrow collapse/expand", () => {
    const { result } = renderHook(useTestFooter);
    act(() => result.current.updateResizable("up", TAB_KEYS.ALARM_MESSAGE));
    expect(result.current.visible).toBe(true);
    expect(result.current.currentTab).toBe(TAB_KEYS.ALARM_MESSAGE);

    act(() => result.current.updateResizable("down"));
    expect(result.current.visible).toBe(false);
    expect(result.current.currentTab).toBe(TAB_KEYS.UNEXISTED_TAB);
    act(() => result.current.updateResizable("up"));
    expect(result.current.currentTab).toBe(TAB_KEYS.ALARM_MESSAGE);
  });

  it("keeps the remembered tab across repeated collapsed resize events", () => {
    const { result } = renderHook(useTestFooter);
    act(() => result.current.updateResizable("up", TAB_KEYS.ALARM_MESSAGE));
    const resize = (height: number) => {
      const element = document.createElement("div");
      Object.defineProperty(element, "clientHeight", { value: height });
      act(() =>
        result.current.onResizeStop(new MouseEvent("mouseup"), "top", element),
      );
    };
    resize(COLLAPSED_HEIGHT);
    resize(COLLAPSED_HEIGHT);
    expect(result.current.visible).toBe(false);
    expect(result.current.lastCurrentTab).toBe(TAB_KEYS.ALARM_MESSAGE);
    resize(COLLAPSED_HEIGHT + 100);
    expect(result.current.visible).toBe(true);
    expect(result.current.currentTab).toBe(TAB_KEYS.ALARM_MESSAGE);
    expect(result.current.lastCurrentTab).toBe(TAB_KEYS.ALARM_MESSAGE);
  });
});
