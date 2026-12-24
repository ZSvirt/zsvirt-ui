import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  Observable,
} from "@apollo/client";
import type { DocumentNode } from "@apollo/client";
import { render, renderHook, waitFor } from "@testing-library/react";
import type * as ZsphereComponents from "@zstack/zsphere-components";
import { useFetch } from "@zstack/zsphere-components";
import { buildSchema, executeSync } from "graphql";
import type { ExecutionResult } from "graphql";
import { describe, expect, it, vi } from "vitest";

import useGraphqlConfig from "../config/useGraphqlConfig";
import L2NetworkPlainList from "./l2-network-plain-list";

const state = vi.hoisted(() => ({
  query: undefined as DocumentNode | undefined,
}));

vi.mock("@zstack/zsphere-components", async () => ({
  useFetch: (
    await vi.importActual<typeof ZsphereComponents>(
      "@zstack/zsphere-components",
    )
  ).useFetch,
  TableList: ({ gql }: { gql: DocumentNode }) => {
    state.query = gql;
    return null;
  },
}));
vi.mock("../../../components/resource-attribute", () => ({
  useDefaultResourceAttributeConfig: () => ({}),
}));
vi.mock("../config", () => ({
  useActionConfig: () => ({}),
  useColumnConfig: () => [],
  useGraphqlConfig: () => useGraphqlConfig(),
  useQueryConfig: () => ({}),
}));
vi.mock(
  "../../../../../../shared/components/src/a-cloud-old-components/auth",
  () => ({
    useAuth: () => ({ hasAuth: () => true }),
  }),
);
vi.mock(
  "../../../../../../shared/components/src/a-cloud-old-components/action/utils",
  () => ({
    findAuthByKey: () => undefined,
  }),
);

const schema = buildSchema(`
  input Condition { key: String }
  enum L2NetworkQueryType { Normal }
  enum SortDirectionValidValues { asc desc }
  type Network {
    uuid: String
    name: String
  }
  type NetworkList { list: [Network!]!, total: Int! }
  type Query {
    l2NetworkList(
      conditions: [Condition!], extraConditions: [Condition!],
      type: L2NetworkQueryType, start: Int, limit: Int, sortBy: String,
      sortDirection: SortDirectionValidValues, replyWithCount: Boolean
    ): NetworkList!
  }
`);

describe("switch list projection data", () => {
  it("retains distributed switch identity after table field pruning", async () => {
    render(
      <L2NetworkPlainList
        view="sub.virtualization.zone"
        columnConfig={{ list: [], viewMap: {} }}
      />,
    );
    const responses: ExecutionResult[] = [];
    const client = new ApolloClient({
      cache: new InMemoryCache({ addTypename: false }),
      link: new ApolloLink(
        (operation) =>
          new Observable((observer) => {
            const response = executeSync({
              schema,
              document: operation.query,
              variableValues: operation.variables,
              rootValue: {
                l2NetworkList: {
                  list: [
                    {
                      uuid: "switch-1",
                      name: "switch-1",
                    },
                  ],
                  total: 1,
                },
              },
            });
            responses.push(response);
            observer.next(response);
            observer.complete();
          }),
      ),
    });
    const { result, unmount } = renderHook(
      () =>
        useFetch({
          gql: state.query!,
          graphqlConfig: useGraphqlConfig(),
          filterColumns: [{ key: "name" }],
          view: "sub.virtualization.zone",
          actionConfig: {
            list: [{ key: "virtualization.create.l3network" }],
            viewMap: {
              "sub.virtualization.zone/row": {
                activeKeys: ["virtualization.create.l3network"],
              },
            },
          },
        }),
      {
        wrapper: ({ children }) => (
          <ApolloProvider client={client}>{children}</ApolloProvider>
        ),
      },
    );
    await waitFor(() => expect(result.current.list).toHaveLength(1));
    const response = responses[0];
    expect(response.errors).toBeUndefined();
    expect(response.data?.l2NetworkList).toEqual({
      list: [
        {
          uuid: "switch-1",
          name: "switch-1",
        },
      ],
      total: 1,
    });
    unmount();
    client.stop();
  });
});
