// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import React from "react";
import { IntlProvider } from "react-intl";
import { MemoryRouter, useNavigate } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const reportDiagnosticsMock = vi.hoisted(() => vi.fn().mockResolvedValue(true));

vi.mock("@zstack/error-boundary", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@zstack/error-boundary")>();
  return {
    ...actual,
    reportErrorBoundaryDiagnostics: reportDiagnosticsMock,
  };
});

vi.mock("../../loader", () => ({
  default: () => <div>Loading...</div>,
}));

import { SuspenseWrapper } from "./suspense-wrapper";

const ThrowingComponent = () => {
  throw new Error("zsv render failed");
};

const ChunkThrowingComponent = () => {
  throw Object.assign(new Error("Loading chunk 42 failed"), {
    name: "ChunkLoadError",
  });
};

const preventExpectedReactError = (event: ErrorEvent) => {
  event.preventDefault();
};

beforeEach(() => {
  window.addEventListener("error", preventExpectedReactError);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  window.removeEventListener("error", preventExpectedReactError);
  cleanup();
  vi.clearAllTimers();
  vi.restoreAllMocks();
  vi.useRealTimers();
  reportDiagnosticsMock.mockClear();
});

describe("SuspenseWrapper", () => {
  it("reports diagnostics when a routed component crashes", async () => {
    render(
      <IntlProvider locale="en-US">
        <MemoryRouter initialEntries={["/dashboard?tab=overview"]}>
          <SuspenseWrapper>
            <ThrowingComponent />
          </SuspenseWrapper>
        </MemoryRouter>
      </IntlProvider>,
    );

    await waitFor(() => {
      expect(reportDiagnosticsMock).toHaveBeenCalledWith(
        expect.objectContaining({
          source: "SuspenseWrapper",
          error: expect.objectContaining({
            message: "zsv render failed",
          }),
        }),
        { product: "zsv" },
      );
    });
  });

  it("reports a persistent chunk error only once while retries continue", () => {
    vi.useFakeTimers();

    render(
      <IntlProvider locale="en-US">
        <MemoryRouter initialEntries={["/dashboard"]}>
          <SuspenseWrapper>
            <ChunkThrowingComponent />
          </SuspenseWrapper>
        </MemoryRouter>
      </IntlProvider>,
    );

    expect(reportDiagnosticsMock).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(reportDiagnosticsMock).toHaveBeenCalledTimes(1);
  });

  it("reports the same error again after the route key changes", async () => {
    const RerouteHarness = () => {
      const navigate = useNavigate();

      return (
        <>
          <button type="button" onClick={() => navigate("/second-route")}>
            Change route
          </button>
          <SuspenseWrapper>
            <ThrowingComponent />
          </SuspenseWrapper>
        </>
      );
    };

    render(
      <IntlProvider locale="en-US">
        <MemoryRouter initialEntries={["/first-route"]}>
          <RerouteHarness />
        </MemoryRouter>
      </IntlProvider>,
    );

    await waitFor(() => {
      expect(reportDiagnosticsMock).toHaveBeenCalledTimes(1);
    });
    fireEvent.click(screen.getByRole("button", { name: "Change route" }));
    await waitFor(() => {
      expect(reportDiagnosticsMock).toHaveBeenCalledTimes(2);
    });
  });
});
