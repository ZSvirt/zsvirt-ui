// @vitest-environment jsdom

import type * as ApolloClient from "@apollo/client";
import { act, cleanup, render } from "@testing-library/react";
import type { ActionTaskResult } from "@zstack/zsphere-types/graphql";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

interface PolledLog {
  actionId: string;
  status: string;
  longjobs?: { state: string }[];
  operationTasks?: { operationApis: { resp: string }[] }[];
}
interface PolledData {
  operationLogList: { list: PolledLog[]; total: number };
}

const mocks = vi.hoisted(() => ({
  subscription: undefined as { listenActionResp: ActionTaskResult } | undefined,
  onCompleted: undefined as ((data: PolledData) => void) | undefined,
  queryLog: vi.fn(),
  next: vi.fn(),
  mutate: vi.fn(async () => ({})),
  writeFragment: vi.fn(),
  readFragment: vi.fn(() => ({ state: "Stopped" })),
  writeQuery: vi.fn(),
  evict: vi.fn(),
  gc: vi.fn(),
  destroy: vi.fn(),
  uuid: 0,
}));

vi.mock("@apollo/client", async (importOriginal) => ({
  ...(await importOriginal<typeof ApolloClient>()),
  useSubscription: () => ({ data: mocks.subscription }),
  useLazyQuery: (_query: unknown, options: { onCompleted: (data: PolledData) => void }) => {
    mocks.onCompleted = options.onCompleted;
    return [mocks.queryLog];
  },
}));
vi.mock("@zstack/zsphere-utils", async () => ({
  // The hoisted mock factory must load the actual bus before static test imports run.
  ...(await vi.importActual<{ bus: typeof bus }>("../../../../../../shared/utils/src/common/bus")),
  genUuid: () => `action-${++mocks.uuid}`,
}));
vi.mock("@zstack/zsphere-types", () => ({ Op: { in: "in" } }));
vi.mock("@zstack/design", () => ({
  Drawer: () => null,
  DrawerHeader: () => null,
  DrawerBody: () => null,
}));
vi.mock("@zstack/icon", () => ({ Icon: () => null }));
vi.mock("zsv_shared/operation-log/detail", () => ({ default: () => null }));
vi.mock("react-intl", () => ({
  useIntl: () => ({ locale: "en-US", formatMessage: ({ id }: { id: string }) => id }),
}));
vi.mock("antd", () => ({
  message: {
    config: vi.fn(),
    destroy: mocks.destroy,
    loading: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));
vi.mock("../../../utils/apollo", () => ({
  default: {
    writeQuery: mocks.writeQuery,
    writeFragment: mocks.writeFragment,
    cache: { identify: ({ uuid }: { uuid: string }) => uuid, evict: mocks.evict, gc: mocks.gc },
  },
}));

import { bus } from "../../../../../../shared/utils/src/common/bus";
import useAction from "../../../../../../shared/hooks/src/use-action";
import type { IActionParams } from "../../../../../../shared/hooks/src/use-action/type";
import { ZSVAction } from "./zsv-action";

let doAction: (params: IActionParams) => unknown;
const refetch = vi.fn();
function Caller() {
  doAction = useAction();
  return null;
}
const mount = () => {
  const view = render(<><ZSVAction refetch={refetch} /><Caller /></>);
  return {
    push: (event: ActionTaskResult) => {
      mocks.subscription = { listenActionResp: event };
      view.rerender(<><ZSVAction refetch={refetch} /><Caller /></>);
    },
    poll: (list: PolledLog[]) => act(() => mocks.onCompleted!({ operationLogList: { list, total: list.length } })),
  };
};
const start = (params: Partial<IActionParams> = {}) => {
  const onFinish = vi.fn();
  const onProgress = vi.fn();
  act(() => {
    void doAction({ mutation: {} as IActionParams["mutation"], name: "Start VM", total: 1,
      payload: {}, onFinish, onProgress, ...params });
  });
  return { onFinish, onProgress, actionId: `action-${mocks.uuid}` };
};
const result = (actionId: string, extra: Partial<ActionTaskResult> = {}): ActionTaskResult => ({
  actionId,
  sessionId: "session",
  state: "success" as ActionTaskResult["state"],
  type: "VmInstance",
  id: "vm-1",
  inventory: JSON.stringify({ uuid: "vm-1", state: "Running", nested: { value: 42 } }),
  ...extra,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  mocks.uuid = 0;
  mocks.subscription = undefined;
  Object.assign(window, {
    g_action_subscribe: { next: mocks.next },
    g_main: { apolloClient: {
      mutate: mocks.mutate,
      writeFragment: mocks.writeFragment,
      readFragment: mocks.readFragment,
      cache: { identify: ({ uuid }: { uuid: string }) => uuid },
    } },
  });
});
afterEach(() => {
  cleanup();
  act(() => vi.runOnlyPendingTimers());
  for (let i = 1; i <= mocks.uuid; i++) {
    bus.removeListener(`action:progress:action-${i}`);
    bus.removeListener(`action:finish:action-${i}`);
  }
  bus.removeListener("operationLogProgress");
  bus.removeListener("action:refetch:VmInstance");
  vi.useRealTimers();
});

describe("ZSVAction and useAction completion races", () => {
  it("retires a polled terminal action but delivers the late WS inventory exactly once", () => {
    const view = mount();
    const { actionId, onFinish, onProgress } = start();
    act(() => vi.advanceTimersByTime(800));
    view.poll([{ actionId, status: "Success" }]);
    const queries = mocks.queryLog.mock.calls.length;
    act(() => vi.advanceTimersByTime(6000));
    expect(mocks.queryLog).toHaveBeenCalledTimes(queries);
    expect(mocks.destroy).toHaveBeenCalledWith(actionId);
    expect(onFinish).not.toHaveBeenCalled();
    expect(onProgress).not.toHaveBeenCalled();
    expect(mocks.next).not.toHaveBeenCalled();

    const event = result(actionId);
    view.push(event);
    view.push({ ...event });
    act(() => vi.advanceTimersByTime(100));
    expect(onProgress).toHaveBeenCalledTimes(1);
    expect(onProgress).toHaveBeenCalledWith({ id: "vm-1", current: 1,
      inventory: JSON.parse(event.inventory!), error: null });
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({
      actionId, current: 1, total: 1, success: 1, fail: 0,
      inventory: JSON.parse(event.inventory!),
    }));
    expect(mocks.next.mock.calls).toEqual([
      [{ data: event, type: "progress" }], [{ data: event, type: "finish" }],
    ]);
  });

  it("does not finish again when WS wins over a stale terminal poll and repeated WS", () => {
    const view = mount();
    const refreshResource = vi.fn();
    bus.addListener("action:refetch:VmInstance", refreshResource);
    const { actionId, onFinish } = start({ type: "VmInstance" });
    const event = result(actionId);
    view.push(event);
    view.poll([{ actionId, status: "Success" }]);
    view.push({ ...event });
    act(() => vi.advanceTimersByTime(100));
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(refreshResource).toHaveBeenCalledTimes(1);
    expect(mocks.next).toHaveBeenCalledTimes(2);
  });

  it("preserves the real failure error and rolls back optimistic cache after polling finishes", () => {
    const view = mount();
    const { actionId, onProgress, onFinish } = start({
      middleState: { type: "VmInstance", uuids: ["vm-1"], field: "state", data: { state: "Starting" } },
    });
    const error = { code: "VM.START_FAILED", details: "host unavailable", causes: [{ code: "HOST.DOWN" }] };
    view.poll([{ actionId, status: "Failed", operationTasks: [{ operationApis: [{ resp: "different API response" }] }] }]);
    expect(onFinish).not.toHaveBeenCalled();
    view.push(result(actionId, { state: "fail" as ActionTaskResult["state"], inventory: undefined, error: JSON.stringify(error) }));
    expect(onProgress).toHaveBeenCalledWith({ current: 1, id: "vm-1", inventory: null, error });
    expect(mocks.writeFragment).toHaveBeenLastCalledWith(expect.objectContaining({ id: "vm-1", data: { state: "Stopped" } }));
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ fail: 1, success: 0, current: 1, inventory: undefined }));
  });

  it("counts every batch task across polling and ignores replay after action completion", () => {
    const view = mount();
    const { actionId, onProgress, onFinish } = start({ total: 3 });
    const first = result(actionId);
    view.push(first);
    expect(onProgress).toHaveBeenCalledTimes(1);
    view.poll([{ actionId, status: "Exception" }]);
    view.push(result(actionId, { id: "vm-2", state: "fail" as ActionTaskResult["state"], inventory: undefined, error: '{"code":"FAILED"}' }));
    expect(onFinish).not.toHaveBeenCalled();
    const last = result(actionId, { id: "vm-3", state: "exception" as ActionTaskResult["state"], inventory: undefined, error: '{"code":"EXCEPTION"}' });
    view.push(last);
    view.push({ ...last });
    expect(onProgress.mock.calls.map(([event]) => event.current)).toEqual([1, 2, 3]);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ current: 3, total: 3, success: 1, fail: 1, exception: 1 }));
    expect(mocks.next.mock.calls.filter(([event]) => event.type === "finish")).toHaveLength(1);
  });

  it.each(["vm-1", undefined])("counts legitimate identical batch results with resource id %s", (id) => {
    const view = mount();
    const { actionId, onProgress, onFinish } = start({ total: 2 });
    view.poll([{ actionId, status: "Failed" }]);
    const failure = result(actionId, { id, inventory: undefined,
      state: "fail" as ActionTaskResult["state"], error: '{"code":"FAILED"}' });
    view.push(failure);
    expect(onFinish).not.toHaveBeenCalled();
    view.push({ ...failure });
    expect(onProgress).toHaveBeenCalledTimes(2);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ current: 2, fail: 2 }));
    view.push({ ...failure });
    expect(onProgress).toHaveBeenCalledTimes(2);
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("registers hook callbacks before replaying a WS result that arrived before addAction", () => {
    const view = mount();
    const event = result("action-1");
    view.push(event);
    const { onFinish, onProgress } = start();
    expect(onProgress).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ inventory: JSON.parse(event.inventory!) }));
    act(() => vi.advanceTimersByTime(100));
    expect(mocks.next).toHaveBeenCalledTimes(2);
  });

  it("continues polling other active actions without polling retired callback contexts", () => {
    const view = mount();
    const first = start();
    const second = start();
    view.poll([{ actionId: first.actionId, status: "Success" }, { actionId: second.actionId, status: "Running" }]);
    act(() => vi.advanceTimersByTime(800));
    expect(mocks.queryLog).toHaveBeenLastCalledWith({ variables: { conditions: [{ key: "actionId", op: "in", values: [second.actionId] }] } });
    view.push(result(first.actionId));
    expect(first.onFinish).toHaveBeenCalledTimes(1);
    expect(second.onFinish).not.toHaveBeenCalled();
    view.push(result(second.actionId));
    expect(second.onFinish).toHaveBeenCalledTimes(1);
  });

  it("keeps terminal-looking logs with suspended long jobs active", () => {
    const view = mount();
    const { actionId, onFinish } = start();
    view.poll([{ actionId, status: "Failed", longjobs: [{ state: "SUSPENDED" }] }]);
    act(() => vi.advanceTimersByTime(6000));
    expect(mocks.queryLog).toHaveBeenCalled();
    expect(onFinish).not.toHaveBeenCalled();
    view.push(result(actionId));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("preserves old-window synchronization and does not treat running as a finish", () => {
    const view = mount();
    const running = result("old-action", { state: "running" as ActionTaskResult["state"] });
    view.push(running);
    act(() => vi.advanceTimersByTime(100));
    expect(mocks.next.mock.calls).toEqual([[{ data: running, type: "progress", isCurrentWindow: false }]]);
    const finished = result("old-action");
    view.push(finished);
    act(() => vi.advanceTimersByTime(100));
    expect(mocks.next.mock.calls.slice(1)).toEqual([
      [{ data: finished, type: "progress", isCurrentWindow: false }],
      [{ data: finished, type: "finish", isCurrentWindow: false }],
    ]);
  });
});
