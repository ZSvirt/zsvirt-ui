import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  gql,
  useQuery,
} from "@apollo/client";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { expect, it } from "vitest";

import useGetMillionSeconds from "./useGetMillionSeconds";

it("keeps sibling resource subscriptions active after the auditing view unmounts", async () => {
  const resourceQuery = gql`
    query ResourceBesideAuditing {
      resource {
        uuid
        name
      }
    }
  `;
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    link: ApolloLink.empty(),
  });
  const setResourceName = (name: string) =>
    client.writeQuery({
      query: resourceQuery,
      data: { resource: { uuid: "resource-1", name } },
    });
  setResourceName("before leaving auditing");
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(ApolloProvider, { client }, children);
  const resource = renderHook(() => useQuery(resourceQuery), { wrapper });
  const auditing = renderHook(useGetMillionSeconds, { wrapper });

  auditing.unmount();
  act(() => setResourceName("after leaving auditing"));

  await waitFor(() => {
    expect(resource.result.current.data.resource.name).toBe(
      "after leaving auditing",
    );
  });
  resource.unmount();
  client.stop();
});
