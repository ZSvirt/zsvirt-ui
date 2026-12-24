import { ApolloLink, Observable } from "@apollo/client";
import { MockedProvider } from "@apollo/client/testing";
import { cleanup, render, screen } from "@testing-library/react";
import type { Zone } from "@zstack/zsphere-types/graphql";
import { GraphQLError } from "graphql";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import Network from ".";

// Vitest aliases these app imports to one module and hoists the factory before
// static imports. Stub list bodies; keep Apollo, the radio group and i18n real.
vi.mock("@zstack/virtualization-resource/src/pages/l3-network/list", () => ({
  default: () => null,
}));
vi.mock("@zstack/virtualization-resource/src/pages/security-group/list", () => ({
  default: () => null,
}));
vi.mock("@zstack/virtualization-resource/src/pages/l2-network/list", () => ({
  default: () => null,
}));
vi.mock("@zstack/virtualization-resource/src/gql/l3-network.gql", async () => {
  const { gql } = await import("@apollo/client");
  return {
    AuthCheck: ({ children }: { children: ReactNode }) => children,
    default: () => null,
    l2NetworkCount: gql`
      query l2NetworkCount {
        l2NetworkList {
          total
        }
      }
    `,
    l3NetworkCount: gql`
      query l3NetworkCount {
        getL3NetworkCount {
          total
        }
      }
    `,
  };
});
vi.mock("@zstack/zsphere-components", () => ({
  DetailNavLayout: ({ pageList }: { pageList: { page: ReactNode }[] }) =>
    pageList[0].page,
  useAuth: () => ({ hasAuth: () => true }),
  usePersistTabState: () => ({ activeKey: "l3" }),
}));
vi.mock("@zstack/zsphere-hooks", () => ({ useActionSubscribe: () => {} }));
vi.mock("@zstack/zsphere-utils", () => ({ genUuid: () => "refresh" }));

function renderNetwork(total: number | "graphql-error" | "network-error") {
  const link = new ApolloLink(
    (operation) =>
      new Observable((observer) => {
        if (operation.operationName === "l2NetworkCount") {
          observer.next({ data: { l2NetworkList: { total: 4 } } });
        } else if (total === "network-error") {
          observer.error(new Error("count request unavailable"));
          return;
        } else if (total === "graphql-error") {
          observer.next({ errors: [new GraphQLError("count request failed")] });
        } else {
          observer.next({ data: { getL3NetworkCount: { total } } });
        }
        observer.complete();
      }),
  );
  return render(
    <MockedProvider
      link={link}
      defaultOptions={{ watchQuery: { errorPolicy: "all" } }}
    >
      <IntlProvider locale="en">
        <Network current={{ uuid: "zone-1" } as Zone} />
      </IntlProvider>
    </MockedProvider>,
  );
}

afterEach(cleanup);

describe("data center network counts", () => {
  it.each(["graphql-error", "network-error"] as const)(
    "reports a %s instead of a zero count",
    async (error) => {
      renderNetwork(error);

      await screen.findByRole("radio", {
        name: "Distributed Port Group (Count query failed)",
      });
      expect(
        screen.queryByRole("radio", { name: "Distributed Port Group (0)" }),
      ).toBeNull();
      await screen.findByRole("radio", { name: "Distributed Switch (4)" });
    },
  );
  it.each([0, 3])(
    "shows the returned port group count of %s",
    async (total) => {
      renderNetwork(total);

      await screen.findByRole("radio", {
        name: `Distributed Port Group (${total})`,
      });
    },
  );
});
