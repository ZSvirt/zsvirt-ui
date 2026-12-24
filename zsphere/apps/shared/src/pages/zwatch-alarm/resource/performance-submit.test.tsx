import { act, cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const harness = vi.hoisted(() => ({
  submit: undefined as
    | undefined
    | ((data: Record<string, unknown>) => Promise<void>),
  doAction: vi.fn(),
  form: { getFieldValue: vi.fn() },
}));

vi.mock("@apollo/client", () => ({ gql: () => ({}) }));
vi.mock("@zstack/zsphere-components", () => ({
  Form: Object.assign(
    ({ children }: { children: React.ReactNode }) => children,
    {
      useForm: () => [harness.form],
    },
  ),
  useMetricNameConfig: () => ({
    formatTime: () => 60,
    translateAlarmNameByLocale: (name: string) => name,
  }),
}));
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: ({
    onOk,
    alertMessage,
  }: {
    onOk: typeof harness.submit;
    alertMessage?: string;
  }) => {
    harness.submit = onOk;
    return <div role="alert">{alertMessage}</div>;
  },
}));
vi.mock("@zstack/zsphere-hooks", () => ({ useAction: () => harness.doAction }));
vi.mock("./create/basic-config", () => ({ default: () => null }));
vi.mock("./modify/basic-config", () => ({ default: () => null }));
vi.mock("./components/alarm-trigger-rule-item", () => ({
  byteUnitList: [{ label: "KB", value: 1024 }],
  byteOpsUnitList: [{ label: "KB/s", value: 1024 }],
}));

import CreateAlarm from "./create";
import ModifyAlarm from "./modify";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <IntlProvider locale="zh-CN" messages={{}}>
    {children}
  </IntlProvider>
);

function mount(kind: "create" | "modify") {
  const props = {
    visible: true,
    setVisible: vi.fn(),
    source: {},
    selectedList:
      kind === "modify"
        ? [
            {
              uuid: "alarm-a",
              name: "CPU alarm",
              namespace: "ZStack/VM",
              metricName: "VCPUReadyTimeMilliseconds",
              labels: [
                { key: "VCPUId", uuid: "device-label" },
                { key: "VMUuid", uuid: "resource-label" },
              ],
            },
          ]
        : [],
  };
  const Component = kind === "create" ? CreateAlarm : ModifyAlarm;
  render(
    <Component
      {...(props as unknown as React.ComponentProps<typeof Component>)}
    />,
    { wrapper },
  );
}

function data(extra: Record<string, unknown> = {}) {
  return {
    name: "CPU alarm",
    namespace: "ZStack/VM",
    metricName: "CPUReadyTimeMilliseconds",
    triggerRule: {
      threshold: { number: 1, unit: "s" },
      comparisonOperator: "GreaterThan",
    },
    labels: [{ VMUuid: ["vm-a"] }],
    actions: [],
    period: { number: 1, unit: "min" },
    repeatInterval: { unit: "once" },
    ...extra,
  };
}

beforeEach(() => {
  harness.doAction
    .mockReset()
    .mockResolvedValue({ data: { actionId: "accepted" } });
  harness.form.getFieldValue.mockReset();
});
afterEach(cleanup);

describe("performance alarm submission", () => {
  it("creates a CPU rule with milliseconds, without leaking stale host type", async () => {
    mount("create");
    await act(async () =>
      harness.submit!(
        data({
          namespace: "ZStack/Host",
          hostType: "KVM",
          labels: [{ HostUuid: ["host-a"] }],
        }),
      ),
    );
    expect(harness.doAction.mock.calls[0][0].payload).toMatchObject({
      namespace: "ZStack/Host",
      metricName: "CPUReadyTimeMilliseconds",
      threshold: 1000,
      period: 60,
      labels: [{ key: "HostUuid", op: "Equal", value: "host-a" }],
    });
  });

  it("updates native thresholds and preserves label identity independent of order", async () => {
    mount("modify");
    await act(async () =>
      harness.submit!(
        data({
          metricName: "VCPUReadyTimeMilliseconds",
          triggerRule: { threshold: 1500, comparisonOperator: "GreaterThan" },
          labels: [{ VMUuid: ["vm-a"], VCPUId: "2" }],
        }),
      ),
    );
    const payload = harness.doAction.mock.calls[0][0].payload;
    expect(payload).toMatchObject({
      uuid: "alarm-a",
      threshold: 1500,
      labels: [
        {
          key: "VMUuid",
          operator: "Equal",
          value: "vm-a",
          uuid: "resource-label",
        },
        { key: "VCPUId", operator: "Equal", value: "2", uuid: "device-label" },
      ],
    });
    expect(payload).not.toHaveProperty("namespace");
    expect(payload).not.toHaveProperty("metricName");
  });

  it("keeps the legacy byte threshold conversion unchanged", async () => {
    mount("create");
    await act(async () =>
      harness.submit!(
        data({
          metricName: "DiskAllUsedCapacityInBytes",
          triggerRule: {
            threshold: { number: 2, unit: "KB" },
            comparisonOperator: "GreaterThan",
          },
        }),
      ),
    );
    expect(harness.doAction.mock.calls[0][0].payload.threshold).toBe(2048);
  });

  it.each(["CPUReadyTimeMilliseconds", "DiskAllUsedCapacityInBytes"])(
    "rejects invalid units for %s instead of sending zero",
    async (metricName) => {
      mount("create");
      await act(async () => {
        await expect(
          harness.submit!(
            data({
              metricName,
              triggerRule: { threshold: { number: 1, unit: "min" } },
            }),
          ),
        ).rejects.toThrow("Invalid performance alarm unit");
      });
      expect(harness.doAction).not.toHaveBeenCalled();
      expect(screen.getByRole("alert").textContent).toContain(
        "请选择有效的阈值单位",
      );
    },
  );

  it.each(["create", "modify"] as const)(
    "surfaces a rejected %s request",
    async (kind) => {
      const failure = new Error("GraphQL rejected");
      harness.doAction.mockRejectedValue(failure);
      mount(kind);
      await act(async () => {
        await expect(harness.submit!(data())).rejects.toBe(failure);
      });
      expect(screen.getByRole("alert").textContent).toContain("报警器提交失败");
    },
  );
});
