import {
  fireEvent,
  render,
  screen,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { Form } from "@zstack/zsphere-components";
import { Op, VmNicQueryType, type IQuery } from "@zstack/zsphere-types";
import type * as Antd from "antd";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SgVmNicForm } from "./index";

const { nicQueries } = vi.hoisted(() => ({ nicQueries: [] as IQuery[] }));

// Keep the real form store and radio interaction; isolate the resource tables.
vi.mock("@zstack/zsphere-components", async () => ({
  Form: (await vi.importActual<typeof Antd>("antd")).Form,
  ModalSelect: ({ children }: React.PropsWithChildren) => <>{children}</>,
}));
vi.mock("../../list", () => ({
  default: ({ defaultQuery }: { defaultQuery: IQuery }) => {
    nicQueries.push(defaultQuery);
    return null;
  },
  VmNicStateTableSelectAlertFooter: () => null,
}));
vi.mock("@zstack/virtualization-resource/src/pages/l3-network/list", () => ({
  default: () => null,
}));
vi.mock("@zstack/icon", () => ({ IconTrash: () => null }));
vi.mock("@zstack/zsphere-design-biz", () => ({
  CopyableText: ({ children }: React.PropsWithChildren) => <>{children}</>,
}));
vi.mock("@zstack/zsphere-hooks", () => ({
  IIsRequiredType: { select: "select" },
  useValidator: () => ({ isRequired: () => ({ required: true }) }),
}));
vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));

const candidateQuery: IQuery = {
  type: VmNicQueryType.CandidateVmNicForSecurityGroup,
  extraConditions: [{ key: "securityGroupUuid", op: Op.eq, value: "sg-a" }],
  conditions: [{ key: "uuid", op: Op.notIn, values: ["already-selected"] }],
};

function Harness({ networkUuid }: { networkUuid: string }) {
  return (
    <Form
      initialValues={{
        l3NetworkType: "manual",
        l3Network: [{ uuid: networkUuid }],
      }}
    >
      <SgVmNicForm defaultQuery={candidateQuery} />
    </Form>
  );
}

function latestQuery() {
  return nicQueries[nicQueries.length - 1];
}

function networkConditions(query: IQuery) {
  return query.conditions?.filter((condition) =>
    ["usedIp.l3NetworkUuid", "l3NetworkUuid"].includes(condition.key),
  );
}

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: false,
    media,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  nicQueries.length = 0;
  vi.unstubAllGlobals();
});

describe("security group NIC candidate scope", () => {
  it.each(["empty-port-group", "management-port-group"])(
    "removes %s filtering when switching back to all port groups",
    async (networkUuid) => {
      render(<Harness networkUuid={networkUuid} />);
      expect(networkConditions(latestQuery())).toEqual([
        { key: "usedIp.l3NetworkUuid", op: "in", values: [networkUuid] },
        { key: "l3NetworkUuid", op: "in", values: [networkUuid] },
      ]);

      fireEvent.click(screen.getByRole("radio", { name: "All Port Group" }));

      await waitFor(() => {
        expect(networkConditions(latestQuery())).toEqual([]);
      });
      expect(latestQuery()).toMatchObject({
        type: "CandidateVmNicForSecurityGroup",
        extraConditions: [
          { key: "securityGroupUuid", op: "eq", value: "sg-a" },
        ],
      });
      expect(latestQuery().conditions).toEqual([
        { key: "vmInstance.state", op: "in", values: ["Stopped", "Running"] },
        { key: "vmInstance.type", op: "eq", value: "UserVm" },
        { key: "type", op: "ne", value: "VF" },
        { key: "uuid", op: "notIn", values: ["already-selected"] },
      ]);
    },
  );
});
