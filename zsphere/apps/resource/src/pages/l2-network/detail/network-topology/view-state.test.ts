import { getNetworkTopologyViewState } from "./view-state";

describe("getNetworkTopologyViewState", () => {
  it("shows an error when no usable response exists", () => {
    expect(
      getNetworkTopologyViewState({
        loading: false,
        hasResponse: false,
        hasError: true,
        nodeCount: 0,
      }),
    ).toBe("error");
  });

  it("shows initial loading before a response exists", () => {
    expect(
      getNetworkTopologyViewState({
        loading: true,
        hasResponse: false,
        hasError: false,
        nodeCount: 0,
      }),
    ).toBe("loading");
  });

  it("shows empty after a successful response without nodes", () => {
    expect(
      getNetworkTopologyViewState({
        loading: false,
        hasResponse: true,
        hasError: false,
        nodeCount: 0,
      }),
    ).toBe("empty");
  });

  it("keeps an existing graph visible during refetch", () => {
    expect(
      getNetworkTopologyViewState({
        loading: true,
        hasResponse: true,
        hasError: false,
        nodeCount: 6,
      }),
    ).toBe("ready");
  });

  it("keeps an existing graph visible when refetch fails", () => {
    expect(
      getNetworkTopologyViewState({
        loading: false,
        hasResponse: true,
        hasError: true,
        nodeCount: 6,
      }),
    ).toBe("ready");
  });

  it("shows empty when no response exists and loading has stopped", () => {
    expect(
      getNetworkTopologyViewState({
        loading: false,
        hasResponse: false,
        hasError: false,
        nodeCount: 0,
      }),
    ).toBe("empty");
  });
});
