import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  Observable,
} from "@apollo/client";
import { act, renderHook } from "@testing-library/react";
import type { ZMigrateAccessStatus } from "@zstack/zsphere-types/graphql";
import { createElement, type PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getZMigrateAccessGuardState, useZMigrateAccessGuard } from "./vddk-guard";

const status = (
  vddkUploadStatus: `${ZMigrateAccessStatus["vddkUploadStatus"]}`,
  managementVmState: string | null = "Running",
): ZMigrateAccessStatus => ({
  managementVmState,
  vddkUploadStatus: vddkUploadStatus as ZMigrateAccessStatus["vddkUploadStatus"],
});

describe("getZMigrateAccessGuardState", () => {
  it.each([
    ["UPLOADED", "Running", "ready"],
    ["UPLOADED", "Stopped", "missing"],
    ["NOT_UPLOADED", "Running", "missing"],
    ["UPLOADING", "Running", "uploading"],
    ["UNAVAILABLE", "Running", "error"],
  ] as const)("maps %s with management VM %s to %s", (upload, vm, expected) => {
    expect(
      getZMigrateAccessGuardState({ loading: false, status: status(upload, vm) }),
    ).toBe(expected);
  });

  it.each([
    undefined,
    null,
    {},
    { managementVmState: "Running", vddkUploaded: true },
    { managementVmState: "Running", vddkUploadStatus: "UNKNOWN" },
  ])("fails closed for malformed status %#", (value) => {
    expect(
      getZMigrateAccessGuardState({
        loading: false,
        status: value as ZMigrateAccessStatus,
      }),
    ).toBe("error");
  });

  it("distinguishes initial loading, background refresh, and query errors", () => {
    expect(getZMigrateAccessGuardState({ loading: true })).toBe("loading");
    expect(
      getZMigrateAccessGuardState({ loading: true, status: status("UPLOADED") }),
    ).toBe("ready");
    expect(
      getZMigrateAccessGuardState({ loading: true, status: status("UPLOADING") }),
    ).toBe("uploading");
    expect(
      getZMigrateAccessGuardState({
        loading: false,
        error: true,
        status: status("UPLOADED"),
      }),
    ).toBe("error");
    expect(
      getZMigrateAccessGuardState({
        loading: false,
        status: status("UPLOADED", null),
      }),
    ).toBe("missing");
  });
});

describe("useZMigrateAccessGuard polling lifecycle", () => {
  afterEach(() => vi.useRealTimers());

  it("rechecks server state on each entry, recovers uploads, and stops polling on unmount", async () => {
    vi.useFakeTimers();
    const requests: Array<{
      respond: (value: ZMigrateAccessStatus) => void;
    }> = [];
    const client = new ApolloClient({
      cache: new InMemoryCache(),
      link: new ApolloLink(
        () =>
          new Observable((observer) => {
            requests.push({
              respond: (value) => {
                observer.next({ data: { getZMigrateAccessStatus: value } });
                observer.complete();
              },
            });
          }),
      ),
    });
    const wrapper = ({ children }: PropsWithChildren) =>
      createElement(ApolloProvider, { client, children });
    const entry = renderHook(() => useZMigrateAccessGuard(), { wrapper });
    expect(entry.result.current.state).toBe("loading");
    await act(async () => requests[0].respond(status("UPLOADING")));
    expect(entry.result.current.state).toBe("uploading");

    await act(async () => vi.advanceTimersByTimeAsync(5000));
    expect(requests).toHaveLength(2);
    expect(entry.result.current.state).toBe("uploading");
    await act(async () => requests[1].respond(status("UPLOADED")));
    expect(entry.result.current.state).toBe("ready");

    await act(async () => vi.advanceTimersByTimeAsync(15000));
    expect(requests).toHaveLength(2);
    expect(entry.result.current.state).toBe("ready");
    // A background refresh must not turn ready into loading and unmount the micro-app.
    let refresh: Promise<unknown> | undefined;
    act(() => {
      refresh = entry.result.current.retry();
    });
    expect(requests).toHaveLength(3);
    expect(entry.result.current.state).toBe("ready");
    await act(async () => {
      requests[2].respond(status("UPLOADING"));
      await refresh;
    });
    expect(entry.result.current.state).toBe("uploading");
    await act(async () => vi.advanceTimersByTimeAsync(5000));
    expect(requests).toHaveLength(4);
    await act(async () => requests[3].respond(status("UNAVAILABLE")));
    expect(entry.result.current.state).toBe("error");
    await act(async () => vi.advanceTimersByTimeAsync(15000));
    expect(requests).toHaveLength(4);
    entry.unmount();
    await act(async () => vi.advanceTimersByTimeAsync(15000));
    expect(requests).toHaveLength(4);

    // A refreshed/direct/new-window entry cannot trust a previous ready result.
    const nextEntry = renderHook(() => useZMigrateAccessGuard(), { wrapper });
    expect(nextEntry.result.current.state).toBe("loading");
    expect(requests).toHaveLength(5);
    await act(async () => requests[4].respond(status("UPLOADING")));
    expect(nextEntry.result.current.state).toBe("uploading");
    await act(async () => vi.advanceTimersByTimeAsync(5000));
    expect(requests).toHaveLength(6);
    await act(async () => requests[5].respond(status("NOT_UPLOADED")));
    expect(nextEntry.result.current.state).toBe("missing");
    await act(async () => vi.advanceTimersByTimeAsync(15000));
    expect(requests).toHaveLength(6);
    let resume: Promise<unknown> | undefined;
    act(() => {
      resume = nextEntry.result.current.retry();
    });
    await act(async () => {
      requests[6].respond(status("UPLOADING"));
      await resume;
    });
    nextEntry.unmount();
    await act(async () => vi.advanceTimersByTimeAsync(15000));
    expect(requests).toHaveLength(7);
    client.stop();
  });
});
