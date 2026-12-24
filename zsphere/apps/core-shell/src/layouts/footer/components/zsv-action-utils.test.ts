import type { IActionResult } from "@zstack/zsphere-hooks";
import type { ActionTaskResult } from "@zstack/zsphere-types/graphql";
import { describe, expect, it } from "vitest";

import {
  applyActionTaskState,
  getTerminalOperationLogActionIds,
  isTerminalOperationLogStatus,
  isTerminalActionTaskState,
} from "./zsv-action-utils";

describe("zsv action polling helpers", () => {
  it("marks completed operation log statuses as terminal", () => {
    expect(isTerminalOperationLogStatus("Success")).toBe(true);
    expect(isTerminalOperationLogStatus("Failed")).toBe(true);
    expect(isTerminalOperationLogStatus("Exception")).toBe(true);
    expect(isTerminalOperationLogStatus("Canceled")).toBe(true);
    expect(isTerminalOperationLogStatus("Running")).toBe(false);
    expect(isTerminalOperationLogStatus("Suspended")).toBe(false);
  });

  it("finds polled action ids whose operation log has reached a terminal status", () => {
    expect(
      getTerminalOperationLogActionIds(
        ["old-action", "active-action"],
        [
          { actionId: "old-action", status: "Failed" },
          { actionId: "active-action", status: "Running" },
          { actionId: "other-action", status: "Failed" },
        ],
      ),
    ).toEqual(["old-action"]);
  });

  it("keeps polling a terminal-looking operation log while its long job is still active", () => {
    expect(
      getTerminalOperationLogActionIds(
        ["upload-action"],
        [
          {
            actionId: "upload-action",
            status: "Failed",
            longjobs: [{ state: "SUSPENDED" }],
          },
        ],
      ),
    ).toEqual([]);
  });

  it("keeps polling a terminal-looking operation log while a nested long job is still active", () => {
    expect(
      getTerminalOperationLogActionIds(
        ["upload-action"],
        [
          {
            actionId: "upload-action",
            status: "Exception",
            operationTasks: [
              {
                operationApis: [
                  {
                    longjob: { state: "Running" },
                  },
                ],
              },
            ],
          },
        ],
      ),
    ).toEqual([]);
  });
});

describe("zsv action subscription lifecycle", () => {
  const createAction = (total = 1): IActionResult => ({
    total,
    current: 0,
    success: 0,
    fail: 0,
    exception: 0,
    running: 0,
    suspended: 0,
  });
  const applyState = (action: IActionResult, state: string) =>
    applyActionTaskState(action, state as ActionTaskResult["state"]);

  it.each(["running", "suspended"])(
    "keeps %s events out of the completed task count",
    (state) => {
      const action = createAction();

      expect(applyState(action, state)).toBe(false);
      expect(applyState(action, state)).toBe(false);
      expect(action).toEqual(createAction());
      expect(
        isTerminalActionTaskState(state as ActionTaskResult["state"]),
      ).toBe(false);
    },
  );

  it.each(["success", "fail", "exception"] as const)(
    "finishes a single task only on its %s result",
    (state) => {
      const action = createAction();

      applyState(action, "running");
      applyState(action, "suspended");
      applyState(action, "running");

      expect(applyState(action, state)).toBe(true);
      expect(action.current).toBe(1);
      expect(action[state]).toBe(1);
      expect(
        isTerminalActionTaskState(state as ActionTaskResult["state"]),
      ).toBe(true);
    },
  );

  it("waits for every terminal task result in a mixed batch", () => {
    const action = createAction(3);

    expect(applyState(action, "running")).toBe(false);
    expect(applyState(action, "success")).toBe(false);
    expect(applyState(action, "running")).toBe(false);
    expect(action.current).toBe(1);
    expect(applyState(action, "fail")).toBe(false);
    expect(applyState(action, "exception")).toBe(true);
    expect(action).toEqual({
      ...createAction(3),
      current: 3,
      success: 1,
      fail: 1,
      exception: 1,
    });
  });
});
