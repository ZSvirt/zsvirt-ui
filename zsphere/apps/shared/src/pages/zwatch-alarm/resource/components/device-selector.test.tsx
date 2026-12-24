import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const useQueryMock = vi.hoisted(() => vi.fn());

vi.mock("@apollo/client", () => ({
  gql: vi.fn(() => ({})),
  useQuery: useQueryMock,
}));

vi.mock("@zstack/design", () => ({
  Alert: ({ children }: { children: ReactNode }) => (
    <div role="alert">{children}</div>
  ),
  Button: ({
    children,
    onClick,
  }: {
    children: ReactNode;
    onClick?: () => void;
  }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
  Spin: () => <span data-testid="spin" />,
  Select: ({
    options,
    value,
    onValueChange,
  }: {
    options: Array<{ label: string; value: string }>;
    value?: string;
    onValueChange: (value: string) => void;
  }) => (
    <select
      aria-label="device-select"
      value={value ?? ""}
      onChange={(event) => onValueChange(event.target.value)}
    >
      <option value="" />
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));

import DeviceSelector from "./device-selector";

function renderSelector(
  labels: Array<Record<string, string | string[]>> = [{ VMUuid: ["vm-1"] }],
  onChange = vi.fn(),
) {
  render(
    <IntlProvider locale="zh-CN">
      <DeviceSelector
        namespace="ZStack/VM"
        metricName="VCPUReadyTimeMilliseconds"
        resourceKey="VMUuid"
        deviceKey="VCPUId"
        value={labels}
        onChange={onChange}
      />
    </IntlProvider>,
  );
  return onChange;
}

function StatefulSelector({ tick }: { tick: number }) {
  const [labels, setLabels] = useState<
    Array<Record<string, string | string[]>>
  >([{ VMUuid: ["vm-1"], VCPUId: "1" }]);
  void tick;
  return (
    <IntlProvider locale="zh-CN">
      <DeviceSelector
        namespace="ZStack/VM"
        metricName="VCPUReadyTimeMilliseconds"
        resourceKey="VMUuid"
        deviceKey="VCPUId"
        value={labels}
        onChange={setLabels}
      />
      <output data-testid="form-labels">{JSON.stringify(labels)}</output>
    </IntlProvider>
  );
}

describe("DeviceSelector", () => {
  beforeEach(() => {
    useQueryMock.mockReset();
  });

  afterEach(cleanup);

  it("多资源设备规则给出明确错误且跳过查询", () => {
    useQueryMock.mockReturnValue({});
    renderSelector([{ VMUuid: ["vm-1", "vm-2"] }]);

    expect(screen.getByRole("alert").textContent).toContain(
      "该报警条目只能选择一个资源",
    );
    expect(useQueryMock.mock.calls[0][1].skip).toBe(true);
  });

  it("展示加载、查询失败、空数据和非法响应状态", () => {
    useQueryMock.mockReturnValueOnce({ loading: true });
    renderSelector();
    expect(screen.getByRole("status").textContent).toContain("正在加载设备");
    cleanup();

    useQueryMock.mockReturnValueOnce({ error: new Error("failed") });
    renderSelector();
    expect(screen.getByRole("alert").textContent).toContain("加载设备失败");
    cleanup();

    useQueryMock.mockReturnValueOnce({
      data: { metricLabelList: { labels: [] } },
    });
    renderSelector();
    expect(screen.getByRole("alert").textContent).toContain("没有可用设备");
    cleanup();

    useQueryMock.mockReturnValueOnce({
      data: { metricLabelList: { labels: [{ VMUuid: "vm-2", VCPUId: "0" }] } },
    });
    renderSelector();
    expect(screen.getByRole("alert").textContent).toContain("设备标签数据无效");
  });

  it("选择真实标签值时保留资源标签并写入设备标签", () => {
    useQueryMock.mockReturnValue({
      data: {
        metricLabelList: {
          labels: [
            { VMUuid: "vm-1", VCPUId: "0" },
            { VMUuid: "vm-1", VCPUId: "1" },
          ],
        },
      },
    });
    const onChange = vi.fn();
    renderSelector([{ VMUuid: ["vm-1"] }], onChange);

    fireEvent.change(screen.getByLabelText("device-select"), {
      target: { value: "1" },
    });
    expect(onChange).toHaveBeenCalledWith([{ VMUuid: ["vm-1"], VCPUId: "1" }]);
    expect(useQueryMock.mock.calls[0][1].variables).toEqual({
      namespace: "ZStack/VM",
      metricName: "VCPUReadyTimeMilliseconds",
      labelNames: ["VMUuid", "VCPUId"],
      filterLabels: "VMUuid=vm-1",
    });
  });

  it("已保存设备不再存在时清除失效标签并提示重新选择", async () => {
    useQueryMock.mockReturnValue({
      data: {
        metricLabelList: {
          labels: [{ VMUuid: "vm-1", VCPUId: "0" }],
        },
      },
    });
    const onChange = vi.fn();
    renderSelector([{ VMUuid: ["vm-1"], VCPUId: "9" }], onChange);

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith([{ VMUuid: ["vm-1"] }]);
    });
    expect(screen.getByRole("alert").textContent).toContain(
      "原设备已不可用，请重新选择",
    );
  });

  it("标签响应无效时清除设备值，避免错误标签继续提交", async () => {
    useQueryMock.mockReturnValue({
      data: {
        metricLabelList: {
          labels: [{ VMUuid: "vm-2", VCPUId: "0" }],
        },
      },
    });
    const onChange = vi.fn();
    renderSelector([{ VMUuid: ["vm-1"], VCPUId: "0" }], onChange);

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith([{ VMUuid: ["vm-1"] }]);
    });
    expect(screen.getByRole("alert").textContent).toContain("设备标签数据无效");
  });

  it("加载期间移除未验证设备，成功后无损恢复合法回填值", async () => {
    const refetch = vi.fn();
    let queryResult: Record<string, unknown> = {
      loading: true,
      refetch,
    };
    useQueryMock.mockImplementation(() => queryResult);
    const view = render(<StatefulSelector tick={0} />);

    await waitFor(() => {
      expect(screen.getByTestId("form-labels").textContent).toBe(
        JSON.stringify([{ VMUuid: ["vm-1"] }]),
      );
    });

    queryResult = {
      loading: false,
      refetch,
      data: {
        metricLabelList: {
          labels: [{ VMUuid: "vm-1", VCPUId: "1" }],
        },
      },
    };
    view.rerender(<StatefulSelector tick={1} />);

    await waitFor(() => {
      expect(screen.getByTestId("form-labels").textContent).toBe(
        JSON.stringify([{ VMUuid: ["vm-1"], VCPUId: "1" }]),
      );
    });
  });

  it("查询失败时清除未验证设备并提供可点击重试", async () => {
    const refetch = vi.fn().mockResolvedValue(null);
    useQueryMock.mockReturnValue({
      error: new Error("failed"),
      loading: false,
      refetch,
    });
    render(<StatefulSelector tick={0} />);

    await waitFor(() => {
      expect(screen.getByTestId("form-labels").textContent).toBe(
        JSON.stringify([{ VMUuid: ["vm-1"] }]),
      );
    });
    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("资源切换后不恢复旧查询暂存的设备值", async () => {
    let queryResult: Record<string, unknown> = {
      loading: true,
      refetch: vi.fn(),
    };
    useQueryMock.mockImplementation(() => queryResult);
    const onChange = vi.fn();
    const renderControlled = (
      labels: Array<Record<string, string | string[]>>,
    ) => (
      <IntlProvider locale="zh-CN">
        <DeviceSelector
          namespace="ZStack/VM"
          metricName="VCPUReadyTimeMilliseconds"
          resourceKey="VMUuid"
          deviceKey="VCPUId"
          value={labels}
          onChange={onChange}
        />
      </IntlProvider>
    );
    const view = render(renderControlled([{ VMUuid: ["vm-1"], VCPUId: "1" }]));
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith([{ VMUuid: ["vm-1"] }]);
    });

    queryResult = {
      loading: false,
      refetch: vi.fn(),
      data: {
        metricLabelList: {
          labels: [{ VMUuid: "vm-2", VCPUId: "2" }],
        },
      },
    };
    view.rerender(renderControlled([{ VMUuid: ["vm-2"] }]));

    await waitFor(() => {
      expect(screen.getByLabelText("device-select")).toBeTruthy();
    });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
