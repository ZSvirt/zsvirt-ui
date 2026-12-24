import { render, renderHook, screen } from "@testing-library/react";
import { OperationStatus as IStatus } from "@zstack/zsphere-types";
import type {
  OperationApi,
  OperationLog,
  OperationTask,
} from "@zstack/zsphere-types/graphql";
import React from "react";
import { IntlProvider } from "react-intl";
import { describe, expect, it, vi } from "vitest";

vi.mock("@zstack/design", () => ({
  Text: ({ children }: { children: React.ReactNode }) => children,
  Tooltip: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock("@zstack/hooks", () => ({
  useTime: () => ({ getServerTime: vi.fn() }),
}));

vi.mock("@zstack/zsphere-components", () => ({
  Progress: {
    Bar: ({ percent }: { percent: number }) => (
      <span data-testid="operation-progress">{percent}</span>
    ),
  },
  State: ({ name }: { name: string }) => (
    <span data-testid="operation-state">{name}</span>
  ),
}));

vi.mock("@zstack/zsphere-engine/src/operation-log/useColumnConfig", () => ({
  default: (columns: unknown[]) => ({ list: columns, viewMap: {} }),
}));

vi.mock("@zstack/zsphere-utils", () => ({
  formatSecToPeriodMaxUnitHour: vi.fn(),
}));

vi.mock("ahooks", () => ({
  useSize: () => ({ width: 100 }),
}));

vi.mock("../detail/hooks", () => ({
  default: () => ({ getActionFailedReason: vi.fn() }),
}));

vi.mock("../use-zsv-resume", () => ({
  useZsvResume: () => vi.fn(),
}));

import useOperationLogColumnConfig from "../config/useColumnConfig";
import OperationProgress from "../detail/components/operation-progress";
import OperationStatus from "./operation-status";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <IntlProvider
    locale="zh-CN"
    onError={vi.fn()}
    messages={{
      exception: "异常",
      failed: "失败",
      ongoing: "进行中",
      success: "成功",
    }}
  >
    {children}
  </IntlProvider>
);

const createApi = (status: "Failed" | "Success") =>
  ({ status }) as unknown as OperationApi;

type NullableOperationApis = OperationTask["operationApis"] | null;
type NullableOperationTasks = OperationLog["operationTasks"] | null;

const createTask = (operationApis?: NullableOperationApis): OperationTask =>
  ({
    actionId: "task-action",
    operationApis,
    status: IStatus.Success,
    taskId: "task-1",
  }) as unknown as OperationTask;

const createOperationLog = (
  operationTasks: NullableOperationTasks,
  status = IStatus.Success,
): OperationLog =>
  ({
    actionId: "action-1",
    operationTasks,
    status,
    userId: "user-1",
  }) as unknown as OperationLog;

const expectRenderedStatus = (status: IStatus) => {
  const statusText = {
    [IStatus.Exception]: "异常",
    [IStatus.Failed]: "失败",
    [IStatus.Running]: "进行中",
    [IStatus.Success]: "成功",
  } as const;

  expect(screen.getByTestId("operation-state").textContent).toBe(
    statusText[status as keyof typeof statusText],
  );
};

const emptyAggregateCases: Array<[string, NullableOperationTasks]> = [
  ["null tasks", null],
  ["undefined tasks", undefined],
  ["empty tasks", []],
  ["null APIs", [createTask(null)]],
  ["undefined APIs", [createTask()]],
  ["empty APIs", [createTask([])]],
];

const aggregateCases: Array<[string, OperationTask[], IStatus]> = [
  [
    "all successful APIs",
    [createTask([createApi("Success"), createApi("Success")])],
    IStatus.Success,
  ],
  [
    "all failed APIs",
    [createTask([createApi("Failed"), createApi("Failed")])],
    IStatus.Failed,
  ],
  [
    "mixed API statuses",
    [createTask([createApi("Success"), createApi("Failed")])],
    IStatus.Exception,
  ],
];

describe("OperationStatus detail path", () => {
  it.each(emptyAggregateCases)(
    "keeps a successful empty aggregate for %s",
    (_name, tasks) => {
      render(<OperationStatus operationLog={createOperationLog(tasks)} />, {
        wrapper,
      });

      expectRenderedStatus(IStatus.Success);
    },
  );

  it.each(aggregateCases)(
    "preserves aggregation for %s",
    (_name, tasks, expected) => {
      render(<OperationStatus operationLog={createOperationLog(tasks)} />, {
        wrapper,
      });

      expectRenderedStatus(expected);
    },
  );

  it.each([
    ["running", IStatus.Running],
    ["failed", IStatus.Failed],
  ] as const)("keeps the parent %s status", (_name, status) => {
    const mixedTasks = [
      createTask([createApi("Success"), createApi("Failed")]),
    ];

    render(
      <OperationStatus operationLog={createOperationLog(mixedTasks, status)} />,
      { wrapper },
    );

    expectRenderedStatus(status);
  });
});

describe("operation log list status column", () => {
  const listCases: Array<[string, NullableOperationTasks]> = [
    ["null tasks", null],
    ["null APIs", [createTask(null)]],
  ];

  it.each(listCases)("renders successful status for %s", (_name, tasks) => {
    const { result } = renderHook(
      () =>
        useOperationLogColumnConfig({
          setActionId: vi.fn(),
          setVisible: vi.fn(),
        }),
      { wrapper },
    );
    const statusColumn = result.current.list.find(
      (column) => column.key === "status",
    );

    if (!statusColumn?.render) {
      throw new Error(
        "operation log status column is missing its render function",
      );
    }

    const operationLog = createOperationLog(tasks);
    render(statusColumn.render(operationLog, operationLog, 0), { wrapper });

    expectRenderedStatus(IStatus.Success);
  });
});

describe("operation log aggregate progress", () => {
  const createRunningOperationLog = (): OperationLog =>
    ({
      ...createOperationLog([], IStatus.Running),
      progress: 45,
      longjobs: [
        {
          longJobUuid: "finished-api-job",
          clientJobUuid: "finished-api",
          jobName: "APIAddImageMsg",
          state: "SUCCESS",
          progress: 100,
        },
        {
          longJobUuid: "running-api-job",
          clientJobUuid: "running-api",
          jobName: "APIAddImageMsg",
          state: "RUNNING",
          progress: 20,
        },
      ],
    }) as OperationLog;

  it("uses whole-operation progress in detail instead of the first child job", () => {
    render(<OperationProgress log={createRunningOperationLog()} />);

    expect(screen.getByTestId("operation-progress").textContent).toBe("45");
  });

  it("does not replace missing aggregate progress with a finished child job", () => {
    render(
      <OperationProgress
        log={{ ...createRunningOperationLog(), progress: undefined }}
      />,
    );

    expect(screen.getByTestId("operation-progress").textContent).toBe("0");
  });

  it("renders terminal aggregate progress without clipping it", () => {
    render(
      <OperationProgress
        log={{
          ...createRunningOperationLog(),
          status: IStatus.Success,
          progress: 100,
        }}
      />,
    );

    expect(screen.getByTestId("operation-progress").textContent).toBe("100");
  });

  it.each([
    [0.9, "0"],
    [45.9, "45"],
    [99.999, "99"],
  ] as const)(
    "does not round measured progress %s up in detail",
    (progress, expected) => {
      render(
        <OperationProgress
          log={{ ...createRunningOperationLog(), progress }}
        />,
      );

      expect(screen.getByTestId("operation-progress").textContent).toBe(
        expected,
      );
    },
  );

  it.each([
    ["cached", 60],
    ["initial cached", 0],
    ["queried", undefined],
    ["fractional", 45.9],
    ["almost complete", 99.999],
  ] as const)(
    "uses %s whole-operation progress and status in the task panel",
    (_source, cachedProgress) => {
      window.g_main = {
        ...window.g_main,
        apolloClient: {
          cache: { identify: vi.fn(() => "OperationLog:action-1") },
          readFragment: vi.fn(() =>
            cachedProgress === undefined ? null : { progress: cachedProgress },
          ),
        },
      } as typeof window.g_main;
      const { result } = renderHook(
        () =>
          useOperationLogColumnConfig({
            setActionId: vi.fn(),
            setVisible: vi.fn(),
            view: "main.global",
          }),
        { wrapper },
      );
      const statusColumn = result.current.list.find(
        (column) => column.key === "status",
      );
      if (!statusColumn?.render) {
        throw new Error("operation log status column is missing");
      }

      const operationLog = createRunningOperationLog();
      render(statusColumn.render(operationLog, operationLog, 0), { wrapper });

      expect(
        screen
          .getAllByTestId("operation-progress")
          .map((node) => node.textContent),
      ).toEqual(Array(2).fill(String(Math.floor(cachedProgress ?? 45))));
      expect(
        screen
          .getAllByTestId("operation-state")
          .map((node) => node.textContent),
      ).toEqual(["进行中", "进行中"]);
    },
  );
});
