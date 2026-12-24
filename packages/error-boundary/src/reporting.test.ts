import { afterEach, describe, expect, it, vi } from "vitest";

import {
  reportErrorBoundaryDiagnostics,
  type ErrorBoundaryDiagnosticsPayload,
} from "./index";

const diagnostics: ErrorBoundaryDiagnosticsPayload = {
  source: "SuspenseWrapper",
  timestamp: "2026-08-07T00:00:00.000Z",
  location: {
    href: "https://example.test/dashboard?token=secret#session",
    pathname: "/dashboard",
    search: "?token=secret",
    hash: "#session",
  },
  error: {
    name: "TypeError",
    message: "render failed",
    stack: "TypeError: render failed",
  },
  componentStack: "\n    at Dashboard",
  dom: {
    canvasCount: 1,
    bizchartsElementCount: 0,
    activeElement: "button.retry",
  },
  resources: [
    {
      name: "https://example.test/assets/remote.js?session=secret#chunk",
      initiatorType: "script",
    },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("reportErrorBoundaryDiagnostics", () => {
  it("posts a sanitized copy of diagnostics to the same-origin endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      reportErrorBoundaryDiagnostics(diagnostics, { product: "zsv" }),
    ).resolves.toBe(true);

    expect(fetchMock).toHaveBeenCalledWith("/api/error-collect", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: expect.any(String),
    });

    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const body = JSON.parse(String(request.body)) as Record<string, unknown>;

    expect(body).toMatchObject({
      schemaVersion: 1,
      product: "zsv",
      source: "SuspenseWrapper",
      timestamp: "2026-08-07T00:00:00.000Z",
      location: {
        href: "https://example.test/dashboard",
        pathname: "/dashboard",
      },
      error: {
        name: "TypeError",
        message: "render failed",
      },
      resources: [
        {
          name: "https://example.test/assets/remote.js",
          initiatorType: "script",
        },
      ],
    });
    expect(body.location).not.toHaveProperty("search");
    expect(body.location).not.toHaveProperty("hash");
    expect(request.body).not.toContain("secret");

    expect(diagnostics.location).toEqual({
      href: "https://example.test/dashboard?token=secret#session",
      pathname: "/dashboard",
      search: "?token=secret",
      hash: "#session",
    });
    expect(diagnostics.resources[0]?.name).toContain("?session=secret");
  });

  it("uses a configured endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      reportErrorBoundaryDiagnostics(diagnostics, {
        product: "zlr",
        endpoint: "/custom/error-collect",
      }),
    ).resolves.toBe(true);

    expect(fetchMock).toHaveBeenCalledWith(
      "/custom/error-collect",
      expect.any(Object),
    );
  });

  it("removes query and hash data from URLs embedded in diagnostic text", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    await reportErrorBoundaryDiagnostics(
      {
        ...diagnostics,
        error: {
          name: "ChunkLoadError",
          message:
            "Loading chunk failed: https://alice:password@example.test/assets/chunk.js?token=message-secret#fragment",
          stack:
            "ChunkLoadError at /assets/chunk.js?authorization=stack-secret#fragment:1:2\nImport at remoteEntry.js?session=bare-secret#fragment\nHost at example.test?token=host-secret\nWindows at C:\\assets\\chunk.js?token=windows-secret\nPath at /chunk.js?token=punctuation-secret)tail-secret\nPunctuation credential at https://example.test/chunk.js?password=);\nRedirect at //host.test/chunk.js?token=outer-secret&next=https://other.test/x?x=y\nRelative redirect at /chunk.js?token=relative-outer-secret&next=https://other.test/x",
        },
        componentStack:
          "\n    at Lazy (https://example.test/assets/chunk.js?session=component-secret#fragment:1:2)",
      },
      { product: "zsv" },
    );

    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const body = JSON.parse(String(request.body)) as {
      error: { message: string; stack?: string };
      componentStack?: string;
    };

    expect(body.error.message).toBe(
      "Loading chunk failed: https://example.test/assets/chunk.js",
    );
    expect(body.error.stack).toBe(
      "ChunkLoadError at /assets/chunk.js\nImport at remoteEntry.js\nHost at example.test\nWindows at C:\\assets\\chunk.js\nPath at /chunk.js\nPunctuation credential at https://example.test/chunk.js\nRedirect at //host.test/chunk.js\nRelative redirect at /chunk.js",
    );
    expect(body.componentStack).toBe(
      "\n    at Lazy (https://example.test/assets/chunk.js",
    );
    expect(request.body).not.toContain("message-secret");
    expect(request.body).not.toContain("stack-secret");
    expect(request.body).not.toContain("bare-secret");
    expect(request.body).not.toContain("host-secret");
    expect(request.body).not.toContain("windows-secret");
    expect(request.body).not.toContain("punctuation-secret");
    expect(request.body).not.toContain("tail-secret");
    expect(request.body).not.toContain("outer-secret");
    expect(request.body).not.toContain("relative-outer-secret");
    expect(request.body).not.toContain("component-secret");
    expect(request.body).not.toContain("alice");
    expect(request.body).not.toContain("password");
  });

  it("does not forward unexpected credential fields", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const diagnosticsWithCredentials = {
      ...diagnostics,
      cookie: "cookie-secret",
      authorization: "authorization-secret",
      password: "password-secret",
      session: "session-secret",
      error: {
        ...diagnostics.error,
        authorization: "nested-error-secret",
      },
      dom: {
        ...diagnostics.dom,
        cookie: "nested-dom-secret",
      },
      resources: [
        {
          ...diagnostics.resources[0],
          password: "nested-resource-secret",
        },
      ],
    } as unknown as ErrorBoundaryDiagnosticsPayload;

    await reportErrorBoundaryDiagnostics(diagnosticsWithCredentials, {
      product: "zsv",
    });

    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const body = String(request.body);

    expect(body).not.toContain("cookie-secret");
    expect(body).not.toContain("authorization-secret");
    expect(body).not.toContain("password-secret");
    expect(body).not.toContain("session-secret");
    expect(body).not.toContain("nested-error-secret");
    expect(body).not.toContain("nested-dom-secret");
    expect(body).not.toContain("nested-resource-secret");
  });

  it("handles long non-URL diagnostic text without changing it", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const longMessage = "a".repeat(40_000);

    await reportErrorBoundaryDiagnostics(
      {
        ...diagnostics,
        error: { message: longMessage },
      },
      { product: "zsv" },
    );

    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const body = JSON.parse(String(request.body)) as {
      error: { message: string };
    };
    expect(body.error.message).toBe(longMessage);
  });

  it("returns false for non-success responses without throwing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    await expect(
      reportErrorBoundaryDiagnostics(diagnostics, { product: "zsv" }),
    ).resolves.toBe(false);
  });

  it("returns false for network failures without throwing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    await expect(
      reportErrorBoundaryDiagnostics(diagnostics, { product: "zsv" }),
    ).resolves.toBe(false);
  });

  it("returns false when fetch is unavailable", async () => {
    vi.stubGlobal("fetch", null);

    await expect(
      reportErrorBoundaryDiagnostics(diagnostics, { product: "zsv" }),
    ).resolves.toBe(false);
  });

  it("does not make a request during SSR", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("window", null);

    await expect(
      reportErrorBoundaryDiagnostics(diagnostics, { product: "zsv" }),
    ).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
