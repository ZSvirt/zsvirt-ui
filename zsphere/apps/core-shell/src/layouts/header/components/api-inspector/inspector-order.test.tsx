import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  Observable,
} from "@apollo/client";
import { act, cleanup, render, screen } from "@testing-library/react";
import { ApiInspectorMethod, ApiInspectorType } from "@zstack/zsphere-types";
import type { ApiInspectorDetail } from "@zstack/zsphere-types/graphql";
import type { ExecutionResult } from "graphql";
import type { PropsWithChildren } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import { formatRequestForExport } from "./export-utils";
import ApiInspector from "./index";
import { useStandaloneSubscription } from "./use-apollo-standalone";
import type { ApiInspectorDetailExtend } from "./utils";

const { listeners, broadcast } = vi.hoisted(() => ({
  listeners: new Set<(result: ExecutionResult) => void>(),
  broadcast:
    vi.fn<(rows: Record<string, ApiInspectorDetailExtend[]>) => void>(),
}));

vi.mock("graphql-ws", () => ({
  createClient: () => ({
    subscribe: (
      _: unknown,
      sink: { next: (result: ExecutionResult) => void },
    ) => {
      listeners.add(sink.next);
      return () => {
        listeners.delete(sink.next);
      };
    },
    dispose: () => {},
  }),
}));
vi.mock("./use-inspector-channel", () => ({
  useInspectorBroadcaster: broadcast,
}));
vi.mock("@zstack/design", () => ({
  Tooltip: ({ children }: PropsWithChildren) => children,
}));
vi.mock("@zstack/icon", () => ({ Icon: () => null, IconActivity: () => null }));
vi.mock("@zstack/utils", () => ({
  cn: (...items: string[]) => items.join(" "),
}));

function StandaloneOutput() {
  const { data } = useStandaloneSubscription(true);
  return (
    <output data-testid="standalone-exports">
      {JSON.stringify(data.map(formatRequestForExport))}
    </output>
  );
}

function startSubscriptions() {
  localStorage.setItem("sessionId", "test-inspector-session");
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    link: new ApolloLink(
      () =>
        new Observable((observer) => {
          const send = (result: ExecutionResult) => observer.next(result);
          listeners.add(send);
          return () => {
            listeners.delete(send);
          };
        }),
    ),
  });
  render(
    <IntlProvider locale="en">
      <ApolloProvider client={client}>
        <ApiInspector />
        <StandaloneOutput />
      </ApolloProvider>
    </IntlProvider>,
  );
  expect(listeners.size).toBe(2);
}

async function send(payload: ApiInspectorDetail) {
  await act(async () => {
    const result = {
      data: {
        listenApiInspector: {
          sessionId: "test-inspector-session",
          payload: {
            zql: null,
            reqPath: null,
            body: null,
            response: null,
            sdkName: null,
            ...payload,
          },
        },
      },
    };
    for (const listener of listeners) listener(result);
  });
}

function exportedRows(apiId: string) {
  const main = broadcast.mock.lastCall?.[0][ApiInspectorMethod.DELETE];
  const standalone = JSON.parse(
    screen.getByTestId("standalone-exports").textContent || "[]",
  ) as { apiId: string }[];
  return [
    main?.filter((row) => row.apiId === apiId).map(formatRequestForExport),
    standalone.filter((row) => row.apiId === apiId),
  ];
}

afterEach(() => {
  cleanup();
  listeners.clear();
  broadcast.mockClear();
  localStorage.removeItem("sessionId");
});

describe("Inspector webhook completion in both windows", () => {
  const job = {
    apiId: "delete-1",
    method: ApiInspectorMethod.DELETE,
    traceId: "t1",
  };

  it.each(["final-result", null])(
    "keeps the final status, reply %s and duration in both exports after a late receipt",
    async (response) => {
      startSubscriptions();
      await send({ ...job, type: ApiInspectorType.Request, timestamp: 10 });
      await send({
        ...job,
        type: ApiInspectorType.Response,
        timestamp: 30,
        response,
      });
      await send({
        ...job,
        type: ApiInspectorType.WaitingWebHook,
        timestamp: 40,
        response: "late-receipt",
      });
      for (const rows of exportedRows(job.apiId)) {
        expect(rows?.length).toBeGreaterThan(0);
        for (const row of rows ?? []) {
          expect(row).toMatchObject({
            status: "Done",
            response,
            responseTime: 20,
          });
          expect(row).not.toMatchObject({ webHookResponse: "late-receipt" });
        }
      }
    },
  );

  it("still waits for a normal receipt and then completes the matching request only", async () => {
    startSubscriptions();
    await send({ ...job, type: ApiInspectorType.Request, timestamp: 10 });
    await send({
      ...job,
      apiId: "another-delete",
      type: ApiInspectorType.Request,
      timestamp: 11,
    });
    await send({
      ...job,
      type: ApiInspectorType.WaitingWebHook,
      timestamp: 20,
      response: "accepted",
    });
    for (const rows of exportedRows(job.apiId)) {
      expect(rows?.[0]).toMatchObject({
        status: "WaitingWebHook",
        webHookResponse: "accepted",
      });
    }
    await send({
      ...job,
      type: ApiInspectorType.Response,
      timestamp: 30,
      response: "final-result",
    });
    for (const rows of exportedRows(job.apiId)) {
      expect(rows?.[0]).toMatchObject({
        status: "Done",
        response: "final-result",
        responseTime: 20,
        webHookResponse: "accepted",
      });
    }
    for (const rows of exportedRows("another-delete")) {
      expect(rows?.[0]).toMatchObject({ status: "Pending" });
    }
  });
});
