import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import type { Condition, IQuery } from "@zstack/zsphere-types";
import { Op } from "@zstack/zsphere-types";
import { type ReactNode, useCallback, useState } from "react";
import type { DateRange } from "react-day-picker";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import List from "./list";

const state = vi.hoisted(() => ({
  nextClock: 0,
  clocks: new Map<number, (time: number) => void>(),
  query: {} as IQuery,
}));

vi.mock("./useGetMillionSeconds", () => {
  return {
    default: () => {
      const [id] = useState(() => state.nextClock++);
      const [MillionSeconds, setTime] = useState<number>();
      const getMillionSeconds = useCallback(() => {
        state.clocks.set(id, setTime);
      }, [id]);
      return { MillionSeconds, getMillionSeconds };
    },
  };
});

vi.mock("@zstack/zsphere-components", () => ({
  useTabs: () => ({ equal: false }),
  TableList: ({
    defaultQuery,
    renderMiddleToolbar,
  }: {
    defaultQuery: IQuery;
    renderMiddleToolbar: () => ReactNode;
  }) => {
    state.query = defaultQuery;
    return renderMiddleToolbar();
  },
  Select: ({
    onChange,
    options,
    defaultValue,
  }: {
    onChange: (value: number) => void;
    options: { value: number; label: string }[];
    defaultValue: number;
  }) => (
    <select
      aria-label="时间范围"
      defaultValue={defaultValue}
      onChange={(event) => onChange(Number(event.target.value))}
    >
      {options.map(({ value, label }) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  ),
}));

vi.mock("@zstack/design", () => ({
  Button: ({ onClick }: { onClick: () => void }) => (
    <button onClick={onClick}>刷新</button>
  ),
  RangePicker: ({
    selected,
    onSelect,
    onConfirm,
  }: {
    selected?: DateRange;
    onSelect: (range: DateRange) => void;
    onConfirm: () => void;
  }) => (
    <>
      <input
        aria-label="开始时间"
        value={selected?.from?.toISOString() ?? ""}
        onChange={(event) =>
          onSelect({ ...selected, from: new Date(event.target.value) })
        }
      />
      <input
        aria-label="结束时间"
        value={selected?.to?.toISOString() ?? ""}
        onChange={(event) =>
          onSelect({ from: selected?.from, to: new Date(event.target.value) })
        }
      />
      <button onClick={onConfirm}>确认</button>
    </>
  ),
}));
vi.mock("@zstack/icon", () => ({ Icon: () => null }));
vi.mock("@zstack/zsphere-design-biz", () => ({
  AutoSkeleton: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@zstack/zsphere-utils", () => ({
  genUuid: () => crypto.randomUUID(),
}));
vi.mock("../config-from-origin", () => ({
  useColumnConfig: () => [],
  useQueryConfig: () => [],
}));
vi.mock("../gql/audit.gql", () => ({ queryAuditList: {} }));

const resourceCondition: Condition = {
  key: "resourceUuid",
  op: Op.eq,
  value: "switch-uuid",
};
const currentTime = 1794312863388;

function resolveClock(id: number, time: number) {
  act(() => {
    const resolve = state.clocks.get(id);
    if (!resolve) throw new Error(`Clock ${id} has not been requested`);
    resolve(time);
  });
}

function expectCustomRange() {
  expect(state.query.conditions).toEqual([resourceCondition]);
  expect(state.query.extraConditions).toEqual([
    { key: "auditType", op: "eq", value: "Resource" },
    { key: "startTime", op: "eq", value: "1793708063388" },
    { key: "endTime", op: "eq", value: "1793794463388" },
  ]);
}

beforeEach(() => {
  state.nextClock = 0;
  state.clocks.clear();
  state.query = {};
});
afterEach(cleanup);

describe("audit time range", () => {
  it.each([
    [1, 0],
    [0, 1],
  ])(
    "keeps custom bounds authoritative when clocks resolve in order %s, %s",
    (first, second) => {
      render(
        <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
          <List view="sub" defaultQuery={{ conditions: [resourceCondition] }} />
        </IntlProvider>,
      );
      resolveClock(first, currentTime);
      resolveClock(second, currentTime);

      fireEvent.change(screen.getByLabelText("时间范围"), {
        target: { value: "0" },
      });
      fireEvent.change(screen.getByLabelText("开始时间"), {
        target: { value: "2026-11-03T12:14:23.388Z" },
      });
      fireEvent.change(screen.getByLabelText("结束时间"), {
        target: { value: "2026-11-04T12:14:23.388Z" },
      });
      fireEvent.click(screen.getByText("确认"));
      expectCustomRange();

      resolveClock(1, currentTime + 1000);
      fireEvent.click(screen.getByText("刷新"));
      resolveClock(1, currentTime + 2000);
      expectCustomRange();
    },
  );
});
