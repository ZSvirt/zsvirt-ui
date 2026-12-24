import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  Observable,
  gql,
} from "@apollo/client";
import { renderHook, waitFor } from "@testing-library/react";
import { useFetch } from "@zstack/zsphere-components";
import { Op, type IQuery } from "@zstack/zsphere-types";
import React from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@zstack/zsphere-utils", () => ({
  bus: { addListener: vi.fn(), removeListener: vi.fn() },
}));
vi.mock(
  "../../../../../../../../../../shared/components/src/a-cloud-old-components/auth",
  () => ({ useAuth: () => ({ hasAuth: () => true }) }),
);
vi.mock(
  "../../../../../../../../../../shared/components/src/a-cloud-old-components/action/utils",
  () => ({ findAuthByKey: () => null }),
);
vi.mock(
  "../../../../../../../../../../shared/components/src/a-cloud-old-components/config",
  async () => ({
    ConfigContext: (await import("react")).createContext({}),
    SearchVersion: { V1: "V1", V2: "V2" },
  }),
);
vi.mock(
  "../../../../../../../../../../shared/components/src/a-cloud-old-components/tabs/hooks",
  () => ({ useTabs: () => ({ equal: false }) }),
);

const query = gql`
  query TestNetworkCandidates(
    $conditions: [Condition!]
    $start: Int
    $limit: Int
  ) {
    l3NetworkList(conditions: $conditions, start: $start, limit: $limit) {
      list {
        uuid
      }
      total
    }
  }
`;

describe("network candidate request refresh", () => {
  it("requests the new host and cluster scopes through the existing table hook without remounting", async () => {
    const requests: IQuery[] = [];
    const client = new ApolloClient({
      cache: new InMemoryCache(),
      link: new ApolloLink(
        (operation) =>
          new Observable((observer) => {
            requests.push(structuredClone(operation.variables));
            const host = operation.variables.conditions.find(
              (condition: { key: string }) => condition.key === "hostUuid",
            );
            observer.next({
              data: {
                l3NetworkList: {
                  list: [{ uuid: host?.value ?? "cluster-network" }],
                  total: 1,
                },
              },
            });
            observer.complete();
          }),
      ),
    });
    const mounted = vi.fn();
    const initialQuery: IQuery = {
      conditions: [
        { key: "zoneUuid", op: Op.eq, value: "zone-1" },
        { key: "clusterUuid", op: Op.eq, value: "cluster-1" },
        { key: "hostUuid", op: Op.eq, value: "host-1" },
      ],
    };
    const { result, rerender, unmount } = renderHook(
      ({ defaultQuery }: { defaultQuery: IQuery }) => {
        React.useEffect(() => {
          mounted();
        }, []);
        return useFetch({
          defaultQuery,
          gql: query,
          view: "select.virtualization",
        });
      },
      {
        initialProps: {
          defaultQuery: initialQuery,
        },
        wrapper: ({ children }) => (
          <ApolloProvider client={client}>{children}</ApolloProvider>
        ),
      },
    );
    await waitFor(() => expect(result.current.list[0]?.uuid).toBe("host-1"));
    rerender({
      defaultQuery: {
        conditions: [
          { key: "zoneUuid", op: Op.eq, value: "zone-1" },
          { key: "clusterUuid", op: Op.eq, value: "cluster-1" },
          { key: "hostUuid", op: Op.eq, value: "host-2" },
        ],
      },
    });
    await waitFor(() => expect(result.current.list[0]?.uuid).toBe("host-2"));
    expect(requests.at(-1)?.conditions).toContainEqual({
      key: "hostUuid",
      op: "eq",
      value: "host-2",
    });
    expect(requests.at(-1)?.conditions).not.toContainEqual({
      key: "hostUuid",
      op: "eq",
      value: "host-1",
    });
    rerender({
      defaultQuery: {
        conditions: [
          { key: "zoneUuid", op: Op.eq, value: "zone-1" },
          { key: "clusterUuid", op: Op.eq, value: "cluster-1" },
        ],
      },
    });
    await waitFor(() =>
      expect(result.current.list[0]?.uuid).toBe("cluster-network"),
    );
    expect(
      requests
        .at(-1)
        ?.conditions?.filter(({ key }) =>
          ["clusterUuid", "hostUuid"].includes(key),
        ),
    ).toEqual([{ key: "clusterUuid", op: "eq", value: "cluster-1" }]);
    expect(mounted).toHaveBeenCalledTimes(1);
    unmount();
    client.stop();
  });
});
