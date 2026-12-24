import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useZmigrate } from "./use-zmigrate";

describe("useZmigrate", () => {
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("does not start the health check before access is ready", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useZmigrate(false));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(false);
    expect(result.current.exception).toBe(false);
  });

  it("ignores an old health-check result after access is revoked", async () => {
    localStorage.setItem("sessionId", "session-id");
    let resolveFetch: ((response: Response) => void) | undefined;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { result, rerender } = renderHook(
      ({ enabled }) => useZmigrate(enabled),
      { initialProps: { enabled: true } },
    );

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    rerender({ enabled: false });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.exception).toBe(false);

    await act(async () => {
      resolveFetch?.(new Response(null, { status: 503 }));
      await Promise.resolve();
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.exception).toBe(false);
  });
});
