import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  Observable,
} from "@apollo/client";
import { render, screen, waitFor } from "@testing-library/react";
import type {
  L3Network,
  ShareType,
  VmInstance,
} from "@zstack/zsphere-types/graphql";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import RelativeResource from "../relative-object";
import { useVmNicList } from "./use-nic-list";

const vm = { uuid: "vm", platform: "Linux" } as VmInstance;

interface NicCard {
  value: ReactNode;
  children: { label: string; value: ReactNode }[];
}

function NicLinks() {
  const [cards]: [NicCard[]] = useVmNicList(vm, {});
  const card = cards[0];
  return (
    <>
      {card?.value}
      {card?.children.find(({ label }) => label === "Port Group")?.value}
    </>
  );
}

function renderNicLinks(network: L3Network | null) {
  const nic = {
    __typename: "VmNic",
    uuid: "nic",
    internalName: "eth0",
    vmInstanceUuid: "vm",
    type: null,
    driverType: "virtio",
    mac: "02:00:00:00:00:01",
    ip: null,
    deviceId: 0,
    l3NetworkUuid: "port-group",
    state: "enable",
    nicBandWidth: null,
    resourceConfig: null,
    usedIps: [],
    vmInstance: null,
    templatedVmInstance: null,
    eip: [],
    createDate: null,
    l3Network: network
      ? {
          __typename: "L3Network",
          ...network,
          enableIPAM: false,
          networkType: null,
          networkTypeName: null,
          hypervisorType: null,
          mtu: null,
          dns: [],
          ipRanges: [],
          ipCapacity: null,
          l2Network: network.l2Network ?? null,
          networkServices: [],
        }
      : null,
    securityGroup: [],
    securityPolicy: null,
    physicalNic: {
      availableVlanIds: false,
      uuid: "physical-nic",
      interfaceName: "eth0",
    },
  };
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    link: new ApolloLink(
      ({ operationName }) =>
        new Observable((observer) => {
          if (operationName === "queryVmDns") {
            observer.next({ data: { queryVmDns: { list: [], total: 0 } } });
          } else if (operationName === "queryVmNicList") {
            observer.next({ data: { vmNicList: { total: 1, list: [nic] } } });
          } else {
            observer.error(new Error(`Unexpected query: ${operationName}`));
            return;
          }
          observer.complete();
        }),
    ),
  });
  render(
    <ApolloProvider client={client}>
      <IntlProvider locale="en" messages={{ none: "None" }}>
        <MemoryRouter initialEntries={["/virtualization-resource/vm/detail"]}>
          <NicLinks />
          <RelativeResource
            detail={{
              ...vm,
              vmNics: [
                {
                  uuid: nic.uuid,
                  l3NetworkUuid: nic.l3NetworkUuid,
                  l3Network: network,
                  physicalNic: nic.physicalNic,
                },
              ],
            }}
            setEditConfigVisible={() => {}}
          />
        </MemoryRouter>
      </IntlProvider>
    </ApolloProvider>,
  );
}

describe("VM NIC port group links", () => {
  it("links a visible port group from every VM overview entry", async () => {
    renderNicLinks({
      uuid: "port-group",
      name: "Attached port group",
      shareType: "None" as ShareType,
      l2Network: {
        uuid: "backing-network",
        name: "Backing network",
        vSwitchType: "Distributed",
      },
    });

    const links = await waitFor(() => {
      const entries = screen.getAllByRole<HTMLAnchorElement>("link", {
        name: "Attached port group",
      });
      expect(entries).toHaveLength(3);
      return entries;
    });
    for (const link of links) {
      const destination = new URL(link.href);
      expect(destination.pathname).toBe(
        "/virtualization-resource/l3-network/detail",
      );
      expect(destination.searchParams.get("uuid")).toBe("port-group");
    }
  });

  it("shows the UUID without a link when the attached port group is unavailable", async () => {
    renderNicLinks(null);

    await waitFor(() =>
      expect(screen.getAllByText("port-group")).toHaveLength(3),
    );
    expect(screen.queryByRole("link", { name: "port-group" })).toBeNull();
  });
});
