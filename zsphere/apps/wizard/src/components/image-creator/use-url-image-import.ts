import { gql, isApolloError, useApolloClient } from "@apollo/client";
import type { IActionResult } from "@zstack/zsphere-hooks";
import type { OperationStatus } from "@zstack/zsphere-types/graphql";
import { useCallback, useEffect, useRef, useState } from "react";

const IMAGE_IMPORT_STATUS = gql`
  query wizardImageImportStatus($actionId: CondtionValue!) {
    operationLogList(
      conditions: [{ key: "actionId", op: eq, value: $actionId }]
      limit: 1
    ) {
      list {
        actionId
        status
      }
    }
  }
`;

interface ImportStatusResponse {
  operationLogList?: {
    list?: Array<{ actionId: string; status: OperationStatus }> | null;
  } | null;
}

type SubmitImage = (actionId: string) => Promise<unknown>;

export type ImageImportFinished = (
  result: IActionResult,
  acceptanceUnknown?: boolean,
) => void;

interface ImportAttempt {
  actionId: string;
  submission: "pending" | "acknowledged" | "uncertain";
  seen: boolean;
  emptyQueries: number;
}

const STATUS_POLL_MS = 10_000;
const MAX_EMPTY_QUERIES = 3;

function rejectedBeforeExecution(error: unknown) {
  if (!(error instanceof Error) || !isApolloError(error)) {
    return false;
  }
  const { networkError, graphQLErrors } = error;
  // Apollo HttpLink exposes a GraphQL HTTP 400 as a ServerError.
  const errors =
    networkError && "result" in networkError
      ? networkError.result?.errors
      : graphQLErrors;
  return (
    Array.isArray(errors) &&
    errors.some(
      ({ extensions }) =>
        extensions?.code === "GRAPHQL_PARSE_FAILED" ||
        extensions?.code === "GRAPHQL_VALIDATION_FAILED",
    )
  );
}

export function useUrlImageImport(onFinish: ImageImportFinished) {
  const client = useApolloClient();
  const activeAttempt = useRef<ImportAttempt>();
  const [attempt, setAttempt] = useState<ImportAttempt>();
  const finishCallback = useRef(onFinish);
  const mounted = useRef(true);

  useEffect(() => {
    finishCallback.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const finish = useCallback(
    (attempt: ImportAttempt, success: boolean, acceptanceUnknown?: boolean) => {
      if (!mounted.current || activeAttempt.current !== attempt) {
        return;
      }
      activeAttempt.current = undefined;
      setAttempt(undefined);
      const result: IActionResult = {
        actionId: attempt.actionId,
        total: 1,
        current: 1,
        success: success ? 1 : 0,
        fail: success ? 0 : 1,
        running: 0,
        suspended: 0,
        exception: 0,
      };
      if (acceptanceUnknown) {
        finishCallback.current(result, true);
      } else {
        finishCallback.current(result);
      }
    },
    [],
  );

  useEffect(() => {
    if (!attempt) {
      return;
    }
    let stopped = false;
    let timer: number;
    const poll = async () => {
      const uncertain = attempt.submission === "uncertain";
      const response = await client
        .query<ImportStatusResponse>({
          query: IMAGE_IMPORT_STATUS,
          variables: { actionId: attempt.actionId },
          fetchPolicy: "no-cache",
          errorPolicy: "none",
        })
        .catch(() => null);
      if (stopped || activeAttempt.current !== attempt) {
        return;
      }
      const list = response?.data?.operationLogList?.list;
      const operation = list?.find(
        (entry) => entry.actionId === attempt.actionId,
      );
      if (operation) {
        attempt.seen = true;
        switch (operation.status) {
          case "Success":
            finish(attempt, true);
            return;
          case "Failed":
          case "Exception":
          case "Canceled":
          case "Timeout":
            finish(attempt, false);
            return;
        }
      }
      // Only count successful empty reads started after an uncertain submission.
      // Once the action is seen, another empty read cannot make it unaccepted.
      if (uncertain && !attempt.seen && list?.length === 0) {
        attempt.emptyQueries += 1;
        if (attempt.emptyQueries === MAX_EMPTY_QUERIES) {
          finish(attempt, false, true);
          return;
        }
      } else {
        attempt.emptyQueries = 0;
      }
      timer = window.setTimeout(poll, STATUS_POLL_MS);
    };
    void poll();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [attempt, client, finish]);

  return useCallback(
    async (actionId: string, submit: SubmitImage) => {
      if (!mounted.current || activeAttempt.current) {
        return;
      }
      const attempt: ImportAttempt = {
        actionId,
        submission: "pending",
        seen: false,
        emptyQueries: 0,
      };
      activeAttempt.current = attempt;
      setAttempt(attempt);
      try {
        await submit(actionId);
        attempt.submission = "acknowledged";
      } catch (error) {
        if (rejectedBeforeExecution(error)) {
          finish(attempt, false);
        } else {
          attempt.submission = "uncertain";
        }
      }
    },
    [finish],
  );
}
