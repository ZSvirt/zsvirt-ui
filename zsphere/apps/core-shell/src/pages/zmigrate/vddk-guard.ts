import { gql, useQuery } from "@apollo/client";
import type { ZMigrateAccessStatus } from "@zstack/zsphere-types/graphql";
import { useEffect } from "react";

const GET_ZMIGRATE_ACCESS_STATUS = gql`
  query getZMigrateAccessStatus {
    getZMigrateAccessStatus {
      managementVmState
      vddkUploadStatus
    }
  }
`;

export type ZMigrateAccessGuardState =
  | "loading"
  | "error"
  | "missing"
  | "uploading"
  | "ready";

interface GetZMigrateAccessStatusData {
  getZMigrateAccessStatus: ZMigrateAccessStatus | null;
}

interface ZMigrateAccessGuardInput {
  loading: boolean;
  error?: boolean;
  status?: ZMigrateAccessStatus | null;
}

export const getZMigrateAccessGuardState = ({
  loading,
  error,
  status,
}: ZMigrateAccessGuardInput): ZMigrateAccessGuardState => {
  if (loading && !status && !error) {
    return "loading";
  }
  if (
    error ||
    !status ||
    (typeof status.managementVmState !== "string" &&
      status.managementVmState !== null)
  ) {
    return "error";
  }
  switch (status.vddkUploadStatus) {
    case "UPLOADING":
      return "uploading";
    case "UPLOADED":
      return status.managementVmState === "Running" ? "ready" : "missing";
    case "NOT_UPLOADED":
      return "missing";
    default:
      return "error";
  }
};

export const useZMigrateAccessGuard = () => {
  const { data, error, loading, refetch, startPolling, stopPolling } =
    useQuery<GetZMigrateAccessStatusData>(GET_ZMIGRATE_ACCESS_STATUS, {
      fetchPolicy: "network-only",
      notifyOnNetworkStatusChange: true,
    });

  const state = getZMigrateAccessGuardState({
    loading,
    error: Boolean(error),
    status: data?.getZMigrateAccessStatus,
  });

  useEffect(() => {
    if (state !== "uploading") return;
    startPolling(5000);
    return stopPolling;
  }, [state, startPolling, stopPolling]);

  return {
    state,
    retry: refetch,
  };
};
