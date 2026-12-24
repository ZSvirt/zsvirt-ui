import type { IActionResult } from "@zstack/zsphere-hooks";
import type { ActionTaskResult } from "@zstack/zsphere-types/graphql";

export const isTerminalActionTaskState = (state: ActionTaskResult["state"]) =>
  state === "success" || state === "fail" || state === "exception";

export const applyActionTaskState = (
  action: IActionResult,
  state: ActionTaskResult["state"],
) => {
  if (!isTerminalActionTaskState(state)) {
    return false;
  }

  action[state] += 1;
  action.current += 1;
  return action.current === action.total;
};

interface OperationLogActionStatus {
  actionId?: string | null;
  status?: string | null;
  longjobs?: OperationLogLongJobStatus[] | null;
  operationTasks?: OperationLogTaskStatus[] | null;
}

interface OperationLogLongJobStatus {
  state?: string | null;
}

interface OperationLogTaskStatus {
  operationApis?: OperationLogApiStatus[] | null;
}

interface OperationLogApiStatus {
  longjob?: OperationLogLongJobStatus | null;
}

const TERMINAL_OPERATION_LOG_STATUSES = new Set([
  "Success",
  "Failed",
  "Exception",
  "Canceled",
  "Cancelled",
]);
const ACTIVE_LONG_JOB_STATUSES = new Set(["RUNNING", "SUSPENDED"]);

export const isTerminalOperationLogStatus = (status?: string | null) => {
  return TERMINAL_OPERATION_LOG_STATUSES.has(String(status ?? "").trim());
};

const isActiveLongJobStatus = (state?: string | null) => {
  return ACTIVE_LONG_JOB_STATUSES.has(
    String(state ?? "")
      .trim()
      .toUpperCase(),
  );
};

const getOperationLogLongJobs = (operationLog: OperationLogActionStatus) => [
  ...(operationLog.longjobs ?? []),
  ...(operationLog.operationTasks
    ?.flatMap((task) => task?.operationApis ?? [])
    ?.map((api) => api?.longjob)
    ?.filter((longjob): longjob is OperationLogLongJobStatus =>
      Boolean(longjob),
    ) ?? []),
];

const hasActiveLongJob = (operationLog: OperationLogActionStatus) =>
  getOperationLogLongJobs(operationLog).some((longjob) =>
    isActiveLongJobStatus(longjob.state),
  );

export const getTerminalOperationLogActionIds = (
  polledActionIds: string[],
  operationLogs?: OperationLogActionStatus[] | null,
) => {
  if (!operationLogs?.length || !polledActionIds.length) {
    return [];
  }

  const polledActionIdSet = new Set(polledActionIds);
  const terminalActionIds = new Set<string>();

  operationLogs.forEach((operationLog) => {
    const actionId = operationLog.actionId;
    if (
      actionId &&
      polledActionIdSet.has(actionId) &&
      isTerminalOperationLogStatus(operationLog.status) &&
      !hasActiveLongJob(operationLog)
    ) {
      terminalActionIds.add(actionId);
    }
  });

  return Array.from(terminalActionIds);
};
