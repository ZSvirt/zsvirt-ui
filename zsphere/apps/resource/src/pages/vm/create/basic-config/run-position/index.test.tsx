import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  Observable,
  gql,
} from "@apollo/client";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Form } from "antd";
import type { FormInstance } from "antd";
import { GraphQLError } from "graphql";
import React from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import RunInPosition from ".";

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (media: string) => ({
      media,
      matches: false,
      addListener: () => {},
      removeListener: () => {},
    }),
  });
});

vi.mock("@zstack/virtualization-resource/src/gql/host.gql", () => ({
  queryHostForZSVCreateInstance: gql`
    query baseHosts {
      hostList {
        list {
          uuid
          name
          cluster {
            uuid
          }
        }
      }
    }
  `,
}));
vi.mock("@zstack/virtualization-resource/src/gql/cluster.gql", () => ({
  queryClusterForZSVCreateInstance: gql`
    query baseClusters {
      clusterList {
        list {
          uuid
          name
          hostNum
        }
      }
    }
  `,
}));
vi.mock("@zstack/design", () => ({
  Button: ({
    children,
    disabled,
    onClick,
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button type="button" disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
}));
vi.mock("@zstack/zsphere-components", () => ({ Form }));
vi.mock("@zstack/zsphere-types", () => ({
  Op: { eq: "eq", in: "in" },
  HostState: { Enabled: "Enabled" },
}));
vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));
vi.mock("./modal-tree-select", () => ({
  default: ({
    treeData,
    onChange,
    loading,
  }: {
    treeData: {
      uuid: string;
      name: string;
      children?: { uuid: string; name: string; attr: unknown }[];
    }[];
    onChange?: (value: unknown[]) => void;
    loading?: boolean;
  }) => (
    <div aria-label="运行位置">
      {!loading &&
        treeData
          .flatMap((cluster) => cluster.children ?? [])
          .map((host) => (
            <button
              type="button"
              key={host.uuid}
              onClick={() => onChange?.([host.attr])}
            >
              {host.name}
            </button>
          ))}
    </div>
  ),
}));

const cluster = {
  __typename: "Cluster",
  uuid: "c1",
  name: "Cluster1",
  hostNum: 2,
};
const hosts = ["Host4", "Host5"].map((name) => ({
  __typename: "HostVO",
  uuid: name,
  name,
  cluster,
}));
const source = { __typename: "Zone", uuid: "zone-1" };
let form: FormInstance;

type CandidateFailure = "network" | "timeout" | "graphql";

class PageErrorBoundary extends React.Component<
  React.PropsWithChildren,
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <p>Page error</p> : this.props.children;
  }
}

function setup(
  entry: typeof source & { name?: string } = source,
  failure?: CandidateFailure,
) {
  let faultInjected = false;
  const candidateRequests: unknown[] = [];
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    link: new ApolloLink(
      (operation) =>
        new Observable((observer) => {
          if (operation.operationName === "vmNetworkHostCandidates") {
            candidateRequests.push(operation.variables);
          }
          const ids: string[] =
            operation.variables.conditions?.find(
              (c: { key: string }) => c.key === "vmL3NetworkUuids",
            )?.values ?? [];
          if (failure && ids.includes("zns-vlan") && !faultInjected) {
            faultInjected = true;
            if (failure === "graphql") {
              observer.next({
                errors: [new GraphQLError("Host candidate query failed")],
              });
              observer.complete();
            } else {
              observer.error(
                new Error(
                  failure === "timeout"
                    ? "Request timed out"
                    : "Failed to fetch",
                ),
              );
            }
            return;
          }
          const list = ids.includes("no-common-host")
            ? []
            : ids.length
              ? hosts.slice(1)
              : hosts;
          observer.next({
            data:
              operation.operationName === "baseClusters"
                ? { clusterList: { list: [cluster] } }
                : { hostList: { list } },
          });
          observer.complete();
        }),
    ),
  });
  const Field = () => null;
  const View = () => {
    [form] = Form.useForm();
    return (
      <ApolloProvider client={client}>
        <Form form={form}>
          <Form.Item name="name">
            <input aria-label="VM name" />
          </Form.Item>
          <Form.Item name="l3NetworkUuids-0">
            <Field />
          </Form.Item>
          <Form.Item name="l3NetworkUuids-1">
            <Field />
          </Form.Item>
          <RunInPosition form={form} zoneUuid="zone-1" source={entry} />
        </Form>
      </ApolloProvider>
    );
  };
  render(
    <PageErrorBoundary>
      <View />
    </PageErrorBoundary>,
  );
  return { candidateRequests };
}

afterEach(cleanup);

describe("network-first VM placement", () => {
  it("removes unsupported hosts after network selection and restores them when networks are cleared", async () => {
    setup();
    await screen.findByRole("button", { name: "Host4" });
    await act(async () =>
      form.setFieldsValue({ "l3NetworkUuids-0": [{ uuid: "zns-geneve" }] }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Host4" })).toBeNull(),
    );
    await screen.findByRole("button", { name: "Host5" });
    await act(async () => form.setFieldsValue({ "l3NetworkUuids-0": [] }));
    await screen.findByRole("button", { name: "Host4" });
  });

  it("keeps the existing empty candidate interaction without adding a placement error", async () => {
    setup();
    await screen.findByRole("button", { name: "Host4" });
    await act(async () =>
      form.setFieldsValue({
        "l3NetworkUuids-0": [{ uuid: "zns-geneve" }],
        "l3NetworkUuids-1": [{ uuid: "no-common-host" }],
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Host5" })).toBeNull(),
    );
    expect(screen.queryByRole("button", { name: "Host4" })).toBeNull();
    await act(async () => {
      await expect(form.validateFields(["runPath"])).resolves.toEqual({
        runPath: [cluster],
      });
    });
    expect(form.getFieldError("runPath")).toEqual([]);
  });

  it("preserves a valid explicit host when another network is selected", async () => {
    setup();
    await screen.findByRole("button", { name: "Host5" });
    await act(async () =>
      form.setFieldsValue({
        runPath: [hosts[1]],
        "l3NetworkUuids-0": [{ uuid: "zns-geneve" }],
        "l3NetworkUuids-1": [{ uuid: "zns-vlan" }],
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Host4" })).toBeNull(),
    );
    await screen.findByRole("button", { name: "Host5" });
    await act(async () => {
      await expect(form.validateFields(["runPath"])).resolves.toBeDefined();
    });
    expect(form.getFieldValue("runPath")).toEqual([hosts[1]]);
  });

  it.each<CandidateFailure>(["network", "timeout", "graphql"])(
    "preserves the draft after a %s candidate error and reloads filtered hosts on retry",
    async (failure) => {
      setup(source, failure);
      const vmName = screen.getByRole("textbox", { name: "VM name" });
      fireEvent.change(vmName, { target: { value: "unsaved VM" } });
      await screen.findByRole("button", { name: "Host4" });
      await act(async () =>
        form.setFieldsValue({ "l3NetworkUuids-0": [{ uuid: "zns-geneve" }] }),
      );
      fireEvent.click(await screen.findByRole("button", { name: "Host5" }));
      const vlan = [{ uuid: "zns-vlan" }];
      await act(async () => form.setFieldsValue({ "l3NetworkUuids-0": vlan }));

      expect(screen.queryByText("Page error")).toBeNull();
      expect(screen.getByRole("textbox", { name: "VM name" })).toBe(vmName);
      expect(form.getFieldValue("name")).toBe("unsaved VM");
      expect(form.getFieldValue("l3NetworkUuids-0")).toEqual(vlan);
      expect(form.getFieldValue("runPath")).toEqual([hosts[1]]);
      expect((await screen.findByRole("alert")).textContent).toContain(
        "Failed to load host candidates",
      );
      expect(screen.queryByRole("button", { name: "Host4" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Host5" })).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Retry" }));
      await screen.findByRole("button", { name: "Host5" });
      expect(screen.queryByRole("button", { name: "Host4" })).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();
      expect(form.getFieldValue("runPath")).toEqual([hosts[1]]);
    },
  );

  it("does not query placement candidates or add validation for a fixed host entry", async () => {
    const { candidateRequests } = setup(hosts[1]);
    await screen.findByText("Host5");
    await act(async () =>
      form.setFieldsValue({ "l3NetworkUuids-0": [{ uuid: "zns-geneve" }] }),
    );
    expect(candidateRequests).toEqual([]);
    expect(screen.getByText("Host5")).toBeDefined();
    expect(form.getFieldValue("runPath")).toEqual([hosts[1]]);
    expect(form.getFieldError("runPath")).toEqual([]);
  });
});
