import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  Observable,
} from "@apollo/client";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import React, { useState } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import BusinessMonitorSelect from "./monitor-select";
import { monitorStore } from "./store";

interface SelectProps {
  value: string[];
  options: { label: string; value: string }[];
  onChange: (value: string[]) => void;
}

vi.mock("../a-cloud-old-components", () => ({
  Select: ({ value, options, onChange }: SelectProps) => (
    <div>
      {options.map((option) => (
        <label key={option.value}>
          <input
            type="checkbox"
            checked={value.includes(option.value)}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...value, option.value]
                  : value.filter((item) => item !== option.value),
              )
            }
          />
          {option.label}
        </label>
      ))}
    </div>
  ),
}));

const historyStart = Date.parse("2026-10-26T08:00:00Z");
const historyEnd = Date.parse("2026-10-26T11:00:00Z");
const currentStart = Date.parse("2026-10-28T08:00:00Z");
const currentEnd = Date.parse("2026-10-28T09:00:00Z");

function Harness({ resource = "vm-a" }: { resource?: string }) {
  const [labels, setLabels] = useState<string[]>([]);
  return (
    <>
      <BusinessMonitorSelect
        namespace="ZStack/VM"
        metricName="DiskUsedCapacityInPercent"
        labelName="DiskDeviceLetter"
        filterLabels={`VMUuid=${resource}`}
        labels={labels}
        setLabels={setLabels}
      />
      <output aria-label="Selected disks">{JSON.stringify(labels)}</output>
    </>
  );
}

function renderSelector() {
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    link: new ApolloLink(
      (operation) =>
        new Observable((observer) => {
          const { startTime, endTime, filterLabels } = operation.variables;
          const values =
            startTime >= historyStart && endTime <= historyEnd
              ? filterLabels === "VMUuid=vm-b"
                ? ["D:"]
                : endTime === historyEnd
                  ? ["C:", "E:", "F:"]
                  : ["C:", "E:"]
              : [];
          const timer = setTimeout(() => {
            observer.next({
              data: {
                metricLabelValueList: values.map((value) => ({ value })),
              },
            });
            observer.complete();
          }, 0);
          return () => clearTimeout(timer);
        }),
    ),
  });
  const view = render(<Harness />, {
    wrapper: ({ children }) => (
      <ApolloProvider client={client}>
        <IntlProvider
          locale="en"
          messages={{ "monitorObject.total": "Monitoring Objects ({total})" }}
        >
          {children}
        </IntlProvider>
      </ApolloProvider>
    ),
  });
  return { ...view, client };
}

function selectHistory() {
  act(() =>
    monitorStore.setState({ startTime: historyStart, endTime: historyEnd }),
  );
}

afterEach(cleanup);
beforeEach(() => {
  monitorStore.setState({
    startTime: currentStart,
    endTime: currentEnd,
    interval: null,
  });
});

describe("historical monitoring objects", () => {
  it("discovers retained disks when switching from an empty current interval to history", async () => {
    renderSelector();
    expect(screen.queryByRole("checkbox", { name: "C:" })).toBeNull();
    selectHistory();
    expect(await screen.findByRole("checkbox", { name: "C:" })).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByLabelText("Selected disks").textContent).toBe(
        '["C:"]',
      ),
    );
  });

  it("preserves a manually selected disk when the historical interval refreshes", async () => {
    renderSelector();
    selectHistory();
    await waitFor(() =>
      expect(screen.getByLabelText("Selected disks").textContent).toBe(
        '["C:"]',
      ),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "E:" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "C:" }));
    act(() => monitorStore.setState({ endTime: historyEnd - 60000 }));
    await waitFor(() =>
      expect(screen.queryByRole("checkbox", { name: "F:" })).toBeNull(),
    );
    expect(screen.getByLabelText("Selected disks").textContent).toBe('["E:"]');
  });

  it("keeps an explicit empty selection on refresh, but initializes a newly selected VM", async () => {
    const view = renderSelector();
    selectHistory();
    await waitFor(() =>
      expect(screen.getByLabelText("Selected disks").textContent).toBe(
        '["C:"]',
      ),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "C:" }));
    act(() => monitorStore.setState({ endTime: historyEnd - 60000 }));
    await waitFor(() =>
      expect(screen.queryByRole("checkbox", { name: "F:" })).toBeNull(),
    );
    expect(screen.getByLabelText("Selected disks").textContent).toBe("[]");
    view.rerender(<Harness resource="vm-b" />);
    await waitFor(() =>
      expect(screen.getByLabelText("Selected disks").textContent).toBe(
        '["D:"]',
      ),
    );
  });
});
