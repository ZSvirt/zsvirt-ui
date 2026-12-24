import { renderHook } from "@testing-library/react";
import { OperationApiStatus, OperationStatus } from "@zstack/zsphere-types";
import type {
  OperationApi,
  OperationLog,
  OperationTask,
} from "@zstack/zsphere-types/graphql";
import type { PropsWithChildren } from "react";
import { IntlProvider } from "react-intl";
import { describe, expect, it } from "vitest";

import useOperation from "./hooks";

const jobName = "APIBatchCreateBaremetalChassisMsg";

function setup(response?: object, succeeded = false, request?: object) {
  const api: OperationApi = {
    apiId: "api",
    taskId: "task",
    status: succeeded ? OperationApiStatus.Success : OperationApiStatus.Failed,
    req: request && JSON.stringify(request),
    resp: response && JSON.stringify(response),
  };
  const status = succeeded ? OperationStatus.Success : OperationStatus.Failed;
  const task: OperationTask = {
    actionId: "action",
    taskId: "task",
    status,
    operationApis: [api],
  };
  const action: OperationLog = {
    actionId: "action",
    userId: "user",
    status,
    operationTasks: [task],
  };
  const { result } = renderHook(useOperation, {
    wrapper: ({ children }: PropsWithChildren) => (
      <IntlProvider locale="zh-CN">{children}</IntlProvider>
    ),
  });
  return [
    result.current.getActionFailedReason(action),
    result.current.getTaskFailedReason(task),
  ];
}

describe("bare metal chassis import task failures", () => {
  it("exposes every failed row in the task list and task detail", () => {
    const detail = "第 2 行：缺少 ipmiAddress\n第 3 行：缺少 clusterUuid";
    expect(
      setup({
        jobName,
        error: { details: "Template import failed" },
        jobResult: JSON.stringify([
          { success: false, error: { details: "第 2 行：缺少 ipmiAddress" } },
          { success: false, error: { details: "第 3 行：缺少 clusterUuid" } },
        ]),
      }),
    ).toEqual([detail, detail]);
  });

  it("shows only failed row details for a partially failed import", () => {
    const detail = "第 3 行：缺少 ipmiAddress";
    expect(
      setup(
        {
          jobResult: JSON.stringify([
            { success: true, error: { details: "Successful row" } },
            {
              success: false,
              error: { code: "SYS.1007", details: detail },
              inventory: { ipmiPassword: "test-placeholder" },
            },
          ]),
        },
        false,
        { jobName },
      ),
    ).toEqual([detail, detail]);
  });

  it("keeps the existing detail for a legacy object result", () => {
    const detail = "Import failed";
    expect(setup({ jobName, jobResult: JSON.stringify({ detail }) })).toEqual([
      detail,
      detail,
    ]);
  });

  it("keeps the existing fallback for empty chassis details", () => {
    const detail = "导入失败";
    expect(
      setup({
        jobName,
        error: { messages: { message_cn: detail } },
        jobResult: JSON.stringify([
          { success: false, error: { details: " " } },
          { success: false, error: { code: "SYS.1007" } },
          null,
        ]),
      }),
    ).toEqual([detail, detail]);
    expect(setup({ jobName, jobResult: JSON.stringify([]) })).toEqual([
      "",
      undefined,
    ]);
    expect(setup()).toEqual(["", ""]);
  });

  it("keeps generic failures and successful imports on their existing paths", () => {
    const detail = "Generic failure";
    expect(
      setup({
        error: { details: detail },
        jobResult: JSON.stringify([{ error: { details: "irrelevant" } }]),
      }),
    ).toEqual([detail, detail]);
    expect(
      setup({ jobName, jobResult: JSON.stringify({ detail }) }, true),
    ).toEqual(["", ""]);
  });
});
