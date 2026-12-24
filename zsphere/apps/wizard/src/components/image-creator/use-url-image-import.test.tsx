import {
  ApolloClient,
  ApolloError,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  Observable,
  type ServerError,
} from "@apollo/client";
import { act, cleanup, renderHook } from "@testing-library/react";
import { buildSchema, executeSync, validate } from "graphql";
import { StrictMode, type PropsWithChildren } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useUrlImageImport } from "./use-url-image-import";

const ACTION_ID = "image-action";

// Mirror the operationLogList slice of the BFF schema. A link that only
// inspects variables would accept an invalid GraphQL operation.
const schema = buildSchema(`
  scalar CondtionValue
  enum Op { eq }
  input Condition { key: String, op: Op, value: CondtionValue }
  enum OperationStatus { Running Success Failed }
  type OperationLog { actionId: String!, status: OperationStatus! }
  type QueryOperationLogResp { list: [OperationLog!] }
  type Query {
    operationLogList(conditions: [Condition!], limit: Int): QueryOperationLogResp
  }
`);

interface Operation {
  actionId: string;
  status: string;
}

describe("useUrlImageImport", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function setup() {
    const readOperation = vi.fn((_actionId: string): Operation | null => ({
      actionId: ACTION_ID,
      status: "Running",
    }));
    const client = new ApolloClient({
      cache: new InMemoryCache(),
      link: new ApolloLink(
        ({ query, variables }) =>
          new Observable((observer) => {
            const errors = validate(schema, query);
            if (errors.length) {
              observer.error(new ApolloError({ graphQLErrors: errors }));
              return;
            }
            observer.next(
              executeSync({
                schema,
                document: query,
                variableValues: variables,
                rootValue: {
                  operationLogList({
                    conditions,
                  }: {
                    conditions: [{ key: string; op: string; value: string }];
                  }) {
                    const [condition] = conditions;
                    const row = readOperation(condition.value);
                    return { list: row ? [row] : [] };
                  },
                },
              }),
            );
            observer.complete();
          }),
      ),
    });
    const onFinish = vi.fn();
    const { result } = renderHook(() => useUrlImageImport(onFinish), {
      wrapper: ({ children }: PropsWithChildren) => (
        <StrictMode>
          <ApolloProvider client={client}>{children}</ApolloProvider>
        </StrictMode>
      ),
    });
    return { result, onFinish, readOperation };
  }

  it.each(["Success", "Failed"])(
    "reports %s after 31 minutes, then stops tracking",
    async (status) => {
      const { result, onFinish, readOperation } = setup();
      await act(() =>
        result.current(ACTION_ID, async (actionId) => ({
          data: { addImage: { actionId } },
        })),
      );
      await act(() => vi.advanceTimersByTimeAsync(31 * 60 * 1000));
      expect(onFinish).not.toHaveBeenCalled();

      readOperation.mockReturnValue({ actionId: "other-action", status });
      await act(() => vi.advanceTimersByTimeAsync(10_000));
      expect(onFinish).not.toHaveBeenCalled();

      readOperation.mockReturnValue({ actionId: ACTION_ID, status });
      await act(() => vi.advanceTimersByTimeAsync(10_000));
      expect(onFinish).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          actionId: ACTION_ID,
          current: 1,
          success: status === "Success" ? 1 : 0,
          fail: status === "Failed" ? 1 : 0,
        }),
      );

      readOperation.mockClear();
      await act(() => vi.advanceTimersByTimeAsync(20_000));
      expect(readOperation).not.toHaveBeenCalled();
    },
  );

  it.each(["Success", "Failed"])(
    "tracks the accepted action to %s after losing the mutation response",
    async (status) => {
      const { result, onFinish, readOperation } = setup();
      readOperation.mockReturnValueOnce(null);
      const submit = vi.fn((actionId: string) => {
        readOperation.mockReturnValue({ actionId, status: "Running" });
        return Promise.reject(
          new ApolloError({ networkError: new Error("Connection closed") }),
        );
      });

      await act(() => result.current(ACTION_ID, submit));
      await act(() => vi.advanceTimersByTimeAsync(10_000));
      expect(readOperation).toHaveBeenCalledWith(ACTION_ID);
      expect(onFinish).not.toHaveBeenCalled();

      await act(() => result.current("duplicate-attempt", submit));
      expect(submit).toHaveBeenCalledExactlyOnceWith(ACTION_ID);

      readOperation.mockReturnValue({ actionId: ACTION_ID, status });
      await act(() => vi.advanceTimersByTimeAsync(10_000));
      expect(onFinish).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          actionId: ACTION_ID,
          success: status === "Success" ? 1 : 0,
          fail: status === "Failed" ? 1 : 0,
        }),
      );
    },
  );

  it("ignores a duplicate submit while the first mutation is pending", async () => {
    const { result, onFinish, readOperation } = setup();
    const submit = vi.fn().mockResolvedValue({});

    await act(async () => {
      await Promise.all([
        result.current(ACTION_ID, submit),
        result.current("duplicate-attempt", submit),
      ]);
    });
    expect(submit).toHaveBeenCalledExactlyOnceWith(ACTION_ID);
    readOperation.mockReturnValue({ actionId: ACTION_ID, status: "Success" });
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(onFinish).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ actionId: ACTION_ID, success: 1 }),
    );
  });

  it("allows a manual retry after three successful empty reads", async () => {
    const { result, onFinish, readOperation } = setup();
    readOperation
      .mockReturnValue(null)
      .mockReturnValueOnce(null)
      .mockImplementationOnce(() => {
        throw new Error("Operation log query failed");
      });
    const submit = vi.fn().mockRejectedValue(new Error("Connection closed"));

    await act(() => result.current(ACTION_ID, submit));
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(readOperation).toHaveBeenCalledTimes(4);
    expect(onFinish).not.toHaveBeenCalled();
    await act(() => result.current("blocked-attempt", submit));
    expect(submit).toHaveBeenCalledExactlyOnceWith(ACTION_ID);

    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(onFinish).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ actionId: ACTION_ID, fail: 1 }),
      true,
    );

    readOperation.mockImplementation((actionId) => ({
      actionId,
      status: "Success",
    }));
    submit.mockResolvedValueOnce({});
    await act(() => result.current("retry-action", submit));
    expect(submit.mock.calls).toEqual([[ACTION_ID], ["retry-action"]]);
    expect(onFinish).toHaveBeenLastCalledWith(
      expect.objectContaining({ actionId: "retry-action", success: 1 }),
    );
  });

  it("does not release the submit guard after a recorded action disappears", async () => {
    const { result, onFinish, readOperation } = setup();
    const submit = vi.fn().mockRejectedValue(new Error("Connection closed"));
    await act(() => result.current(ACTION_ID, submit));

    readOperation.mockReturnValue(null);
    await act(() => vi.advanceTimersByTimeAsync(40_000));
    await act(() => result.current("duplicate-attempt", submit));
    expect(onFinish).not.toHaveBeenCalled();
    expect(submit).toHaveBeenCalledExactlyOnceWith(ACTION_ID);
  });

  it("ends tracking when the mutation is rejected before execution", async () => {
    const { result, onFinish, readOperation } = setup();
    const networkError: ServerError = Object.assign(new Error("HTTP 400"), {
      response: new Response(null, { status: 400 }),
      statusCode: 400,
      result: {
        errors: [{ extensions: { code: "GRAPHQL_VALIDATION_FAILED" } }],
      },
    });
    await act(() =>
      result.current(ACTION_ID, () =>
        Promise.reject(new ApolloError({ networkError })),
      ),
    );
    expect(onFinish).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ actionId: ACTION_ID, success: 0, fail: 1 }),
    );
    readOperation.mockClear();
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(readOperation).not.toHaveBeenCalled();
  });
});
