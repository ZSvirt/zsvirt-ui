export type NetworkTopologyViewState = "loading" | "error" | "empty" | "ready";

interface NetworkTopologyViewStateInput {
  loading: boolean;
  hasResponse: boolean;
  hasError: boolean;
  nodeCount: number;
}

export function getNetworkTopologyViewState({
  loading,
  hasResponse,
  hasError,
  nodeCount,
}: NetworkTopologyViewStateInput): NetworkTopologyViewState {
  if (hasResponse && nodeCount > 0) {
    return "ready";
  }
  if (hasError) {
    return "error";
  }
  if (!hasResponse) {
    return loading ? "loading" : "empty";
  }
  return "empty";
}
