import type { NormalizedCacheObject } from "@apollo/client";
import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  Observable,
} from "@apollo/client";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type * as ZsphereComponents from "@zstack/zsphere-components";
import React, { useRef, useState } from "react";
import { IntlProvider } from "react-intl";
import { Subject } from "rxjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TAB_KEYS } from "../constants";
import { useFooterLogic } from "../hooks/use-footer-logic";
import type { TabControllerRefs } from "../types";
import MessageTabs from "./message-tabs";

import "antd/es/tabs/style/index.css";

const permissions = vi.hoisted(() => ({ task: true, alarm: true }));

vi.mock("@zstack/zsphere-components", async (importOriginal) => {
  const actual = await importOriginal<typeof ZsphereComponents>();
  return {
    ...actual,
    useAuth: () => ({
      hasAuth: ({ resource }: { resource: string }) => {
        if (resource === "virtualization.task") {
          return permissions.task;
        }
        if (resource === "virtualization.alarm.message") {
          return permissions.alarm;
        }
        throw new Error(`Unexpected footer authorization: ${resource}`);
      },
    }),
  };
});

let client: ApolloClient<NormalizedCacheObject>;
let actionEvents: Subject<unknown>;
const onTabChange = vi.fn();

beforeEach(() => {
  permissions.task = true;
  permissions.alarm = true;
  onTabChange.mockClear();
  actionEvents = new Subject();
  vi.stubGlobal("g_action_subscribe", actionEvents);
  vi.stubGlobal(
    "matchMedia",
    (media: string): MediaQueryList => ({
      matches: false,
      media,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: () => true,
    }),
  );
  client = new ApolloClient({
    cache: new InMemoryCache(),
    link: new ApolloLink((operation) => {
      if (operation.operationName === "listenZWatch") {
        return new Observable(vi.fn());
      }
      if (operation.operationName !== "getAlarmSummary") {
        throw new Error(`Unexpected footer query: ${operation.operationName}`);
      }
      return Observable.of({
        data: { getAlarmSummary: { emergent: 0, important: 0, normal: 0 } },
      });
    }),
  });
});

afterEach(() => {
  cleanup();
  client.stop();
  actionEvents.complete();
  vi.unstubAllGlobals();
});

interface HarnessProps {
  initialTab?: string;
  initiallyVisible?: boolean;
}

function Harness({
  initialTab = TAB_KEYS.OPERATION_LOG,
  initiallyVisible = true,
}: HarnessProps) {
  const [currentTab, setCurrentTab] = useState(initialTab);
  const [lastCurrentTab, setLastCurrentTab] = useState(initialTab);
  const [visible, setVisible] = useState(initiallyVisible);
  const [, setSize] = useState<unknown>();
  const alarmListControllerRef =
    useRef<TabControllerRefs["alarmListControllerRef"]["current"]>();
  const thirdPartyListControllerRef =
    useRef<TabControllerRefs["thirdPartyListControllerRef"]["current"]>();
  const { setCurrentTabAndFilter, updateResizable } = useFooterLogic({
    currentUser: {},
    currentTab,
    setCurrentTab,
    lastCurrentTab,
    setLastCurrentTab,
    visible,
    setVisible,
    setSize,
    alarmListControllerRef,
  });

  return (
    <ApolloProvider client={client}>
      <IntlProvider locale="en" defaultLocale="en">
        <output data-testid="cached-tab">{currentTab}</output>
        <MessageTabs
          currentTab={currentTab}
          visible={visible}
          operationNum={null}
          platformAlarmMessageDefaultQuery={{ start: 0, limit: 50 }}
          controllerRefs={{
            alarmListControllerRef,
            thirdPartyListControllerRef,
          }}
          tabBarLeftExtraContent={
            <button
              type="button"
              onClick={() => updateResizable(visible ? "down" : "up")}
            >
              {visible ? "Collapse" : "Expand"}
            </button>
          }
          tabBarRightExtraContent={null}
          onTabChange={(key) => {
            onTabChange(key);
            setCurrentTabAndFilter(key);
          }}
          onExpand={(targetTab) => updateResizable("up", targetTab)}
        />
      </IntlProvider>
    </ApolloProvider>
  );
}

async function expectActivePanel(tabName: string, listName: string) {
  await waitFor(() => {
    const tab = screen.getByRole("tab", { name: tabName, selected: true });
    const panel = screen.getByRole("tabpanel", { name: tabName });
    expect(screen.getAllByRole("tab", { selected: true })).toHaveLength(1);
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    expect(tab.getAttribute("aria-controls")).toBe(panel.id);
    expect(panel.getAttribute("aria-hidden")).toBe("false");
    expect(window.getComputedStyle(panel).display).not.toBe("none");
    expect(within(panel).getByText(listName)).toBeTruthy();
  });
}

async function expectNoActivePanel() {
  await waitFor(() => {
    expect(screen.queryAllByRole("tab", { selected: true })).toHaveLength(0);
    expect(screen.queryAllByRole("tabpanel")).toHaveLength(0);
    for (const panel of screen.queryAllByRole("tabpanel", { hidden: true })) {
      expect(panel.getAttribute("aria-hidden")).toBe("true");
      expect(window.getComputedStyle(panel).display).toBe("none");
    }
  });
}

const singlePermissionCases = [
  {
    description: "alarm only with a cached task tab",
    task: false,
    alarm: true,
    initialTab: TAB_KEYS.OPERATION_LOG,
    selectedKey: TAB_KEYS.ALARM_MESSAGE,
    tabName: "Platform Alarms",
    listName: "Alarm list",
    absentTab: "Task",
    absentList: "Operation list",
  },
  {
    description: "task only with a cached alarm tab",
    task: true,
    alarm: false,
    initialTab: TAB_KEYS.ALARM_MESSAGE,
    selectedKey: TAB_KEYS.OPERATION_LOG,
    tabName: "Task",
    listName: "Operation list",
    absentTab: "Platform Alarms",
    absentList: "Alarm list",
  },
];

describe("MessageTabs with real Ant Design Tabs", () => {
  it.each(singlePermissionCases)(
    "shows the authorized panel: $description",
    async (scenario) => {
      Object.assign(permissions, {
        task: scenario.task,
        alarm: scenario.alarm,
      });
      render(<Harness initialTab={scenario.initialTab} />);

      await expectActivePanel(scenario.tabName, scenario.listName);
      expect(
        screen.queryByRole("tab", { name: scenario.absentTab }),
      ).toBeNull();
      expect(screen.queryByText(scenario.absentList)).toBeNull();
      expect(screen.getByTestId("cached-tab").textContent).toBe(
        scenario.initialTab,
      );
      expect(onTabChange).not.toHaveBeenCalled();
    },
  );

  it.each(singlePermissionCases)(
    "selects the remaining panel when the cached tab loses permission: $description",
    async (scenario) => {
      const view = render(<Harness initialTab={scenario.initialTab} />);
      await expectActivePanel(scenario.absentTab, scenario.absentList);

      Object.assign(permissions, {
        task: scenario.task,
        alarm: scenario.alarm,
      });
      view.rerender(<Harness initialTab={scenario.initialTab} />);

      await expectActivePanel(scenario.tabName, scenario.listName);
      expect(
        screen.queryByRole("tab", { name: scenario.absentTab }),
      ).toBeNull();
      expect(screen.queryByText(scenario.absentList)).toBeNull();
      expect(screen.getByTestId("cached-tab").textContent).toBe(
        scenario.initialTab,
      );
      expect(onTabChange).not.toHaveBeenCalled();
    },
  );

  it.each([false, true])(
    "renders no panels without either permission (visible=%s)",
    async (initiallyVisible) => {
      permissions.task = false;
      permissions.alarm = false;
      render(<Harness initiallyVisible={initiallyVisible} />);

      await expectNoActivePanel();
      expect(screen.queryAllByRole("tab")).toHaveLength(0);
      expect(screen.queryByText("Alarm list")).toBeNull();
      expect(screen.queryByText("Operation list")).toBeNull();
      expect(onTabChange).not.toHaveBeenCalled();
    },
  );

  it.each(singlePermissionCases)(
    "hides all panels on collapse and restores an authorized panel on arrow expansion: $description",
    async (scenario) => {
      Object.assign(permissions, {
        task: scenario.task,
        alarm: scenario.alarm,
      });
      render(<Harness initialTab={scenario.initialTab} />);
      await expectActivePanel(scenario.tabName, scenario.listName);

      fireEvent.click(screen.getByRole("button", { name: "Collapse" }));
      await expectNoActivePanel();
      fireEvent.click(screen.getByRole("button", { name: "Expand" }));

      await expectActivePanel(scenario.tabName, scenario.listName);
      expect(screen.getByTestId("cached-tab").textContent).toBe(
        scenario.initialTab,
      );
      expect(onTabChange).not.toHaveBeenCalled();
    },
  );

  it.each(singlePermissionCases)(
    "opens and selects the clicked authorized tab from a collapsed footer: $description",
    async (scenario) => {
      Object.assign(permissions, {
        task: scenario.task,
        alarm: scenario.alarm,
      });
      render(
        <Harness initialTab={scenario.initialTab} initiallyVisible={false} />,
      );
      await expectNoActivePanel();

      fireEvent.click(screen.getByRole("tab", { name: scenario.tabName }));

      await expectActivePanel(scenario.tabName, scenario.listName);
      expect(screen.getByTestId("cached-tab").textContent).toBe(
        scenario.selectedKey,
      );
      expect(onTabChange).toHaveBeenCalledExactlyOnceWith(scenario.selectedKey);
    },
  );

  it("preserves valid cached selection and normal tab changes across collapse/expand", async () => {
    render(<Harness initialTab={TAB_KEYS.ALARM_MESSAGE} />);
    await expectActivePanel("Platform Alarms", "Alarm list");
    expect(onTabChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("tab", { name: "Task" }));
    await expectActivePanel("Task", "Operation list");
    expect(onTabChange).toHaveBeenCalledExactlyOnceWith(TAB_KEYS.OPERATION_LOG);
    fireEvent.click(screen.getByRole("button", { name: "Collapse" }));
    await expectNoActivePanel();
    fireEvent.click(screen.getByRole("button", { name: "Expand" }));
    await expectActivePanel("Task", "Operation list");
    expect(onTabChange).toHaveBeenCalledTimes(1);
  });
});
