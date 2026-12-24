import { gql } from "@apollo/client";
import { MockedProvider } from "@apollo/client/testing";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type * as ZsphereComponents from "@zstack/zsphere-components";
import React from "react";
import { describe, expect, it, vi } from "vitest";

import { PortGroupModalSelect } from "./port-group";

type Selection = NonNullable<
  React.ComponentProps<typeof PortGroupModalSelect>["value"]
>;

// Exercise the real modal and query hooks; replace only visual primitives.
vi.mock("@zstack/zsphere-components", async () => ({
  ModalSelect: (
    await vi.importActual<typeof ZsphereComponents>(
      "@zstack/zsphere-components",
    )
  ).ModalSelect,
  Form: { Item: () => null },
}));
vi.mock(
  "../../../../../../../../../../../../shared/components/src/a-cloud-old-components",
  () => ({
    Alert: () => null,
    Text: ({ value }: { value?: string }) => <span>{value}</span>,
  }),
);
vi.mock(
  "../../../../../../../../l3-network/list-plain/l3-network-plain-list",
  () => ({
    default: () => null,
  }),
);
vi.mock("@zstack/icon", () => ({
  Icon: () => null,
  IconAlertTriangleFill: () => null,
  IconClose: () => null,
  IconCloseCircleFill: () => null,
  IconSelect: () => null,
  IconTrash: () => null,
}));
vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));
vi.mock("@zstack/design", () => {
  const Box = ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  );
  return {
    Dialog: ({
      open,
      children,
    }: {
      open?: boolean;
      children?: React.ReactNode;
    }) => (open ? <div role="dialog">{children}</div> : null),
    DialogBody: Box,
    DialogContent: Box,
    DialogDivider: Box,
    DialogFooter: Box,
    DialogHeader: Box,
    DialogScrollArea: Box,
    DialogTitle: Box,
    Tooltip: Box,
  };
});

const query = gql`
  query AutoSelectNetwork($start: Int, $limit: Int) {
    networks(start: $start, limit: $limit) {
      list {
        uuid
        name
      }
    }
  }
`;
const first = { uuid: "network-a", name: "Network A" };
const second = { uuid: "network-b", name: "Network B" };
type Network = typeof first;

describe("snapshot network selector auto-selection", () => {
  it("preserves the confirmed port group when cancelling a different selection", async () => {
    const CandidateList = ({
      onChange,
    }: {
      onChange?: (value: Network[]) => void;
      defaultQuery: { start?: number; limit?: number };
    }) => (
      <>
        <button onClick={() => onChange?.([first])}>Pick Network A</button>
        <button onClick={() => onChange?.([second])}>Pick Network B</button>
      </>
    );
    const Form = () => {
      const [value, setValue] = React.useState<Selection>([]);
      return (
        <>
          <output data-testid="committed">{value[0]?.uuid}</output>
          <PortGroupModalSelect
            index={0}
            title="Network"
            value={value}
            onChange={setValue}
            autoSelect
            autoSelectGql={query}
          >
            <CandidateList defaultQuery={{ start: 0 }} />
          </PortGroupModalSelect>
        </>
      );
    };
    render(
      <MockedProvider
        mocks={[
          {
            request: { query, variables: { start: 0, limit: 1 } },
            result: { data: { networks: { list: [first] } } },
          },
        ]}
        addTypename={false}
      >
        <Form />
      </MockedProvider>,
    );
    await waitFor(() =>
      expect(screen.getByTestId("committed").textContent).toBe("network-a"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Network A" }));
    fireEvent.click(screen.getByRole("button", { name: "Pick Network B" }));
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.getByTestId("committed").textContent).toBe("network-b");
    fireEvent.click(screen.getByRole("button", { name: "Network B" }));
    fireEvent.click(screen.getByRole("button", { name: "Pick Network A" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByTestId("committed").textContent).toBe("network-b");
  });
});
