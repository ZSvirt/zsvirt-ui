import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  Observable,
  gql,
} from "@apollo/client";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {} from "vitest/jsdom";

import TableList from ".";

const query = gql`
  query ListResources {
    resources {
      list {
        uuid
      }
      total
    }
  }
`;

const columnConfig = { list: [{ key: "uuid", title: "UUID" }], viewMap: {} };

beforeEach(() => {
  // Node's Web Storage globals take precedence over jsdom's in Vitest.
  jsdom.window.localStorage.clear();
  jsdom.window.sessionStorage.clear();
  vi.stubGlobal("localStorage", jsdom.window.localStorage);
  vi.stubGlobal("sessionStorage", jsdom.window.sessionStorage);

  const getComputedStyle = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation((element) =>
    getComputedStyle(element),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", (media: string) => ({
    media,
    matches: false,
    addListener() {},
    removeListener() {},
  }));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("TableList query feedback", () => {
  it.each([
    ["select.sg", "GraphQL"],
    ["sub.virtualization.zone", "network"],
  ])(
    "distinguishes a %s query failure from an empty result",
    async (view, failure) => {
      let fail = true;
      const client = new ApolloClient({
        cache: new InMemoryCache(),
        defaultOptions: { watchQuery: { errorPolicy: "all" } },
        link: new ApolloLink(
          (operation) =>
            new Observable((observer) => {
              if (operation.operationName === "queryPersonalizationConfig") {
                observer.next({ data: { queryPersonalizationConfig: null } });
              } else if (!fail) {
                observer.next({ data: { resources: { list: [], total: 0 } } });
              } else if (failure === "GraphQL") {
                observer.next({
                  data: { resources: null },
                  errors: [{ message: "GraphQL query failed" }],
                });
              } else {
                observer.error(new Error("Network unavailable"));
                return;
              }
              observer.complete();
            }),
        ),
      });
      const { unmount } = render(
        <ApolloProvider client={client}>
          <IntlProvider locale="en">
            <MemoryRouter>
              <TableList
                gql={query}
                view={view}
                columnConfig={columnConfig}
                renderToolbar={({ refetch }) => (
                  <button type="button" onClick={() => refetch()}>
                    Refresh
                  </button>
                )}
              />
            </MemoryRouter>
          </IntlProvider>
        </ApolloProvider>,
      );

      try {
        expect((await screen.findByRole("alert")).textContent).toBe(
          "Couldn't load the data. Try again.",
        );
        expect(screen.queryByText("No data")).toBeNull();

        fail = false;
        fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
        await waitFor(() => expect(screen.getByText("No data")).toBeTruthy());
        expect(screen.queryByRole("alert")).toBeNull();
      } finally {
        unmount();
        client.stop();
      }
    },
  );
});
