import { MockedProvider } from "@apollo/client/testing";
import { render, screen } from "@testing-library/react";
import { vmDirectoryGroupList } from "@zstack/virtualization-resource/src/gql/vm-directory.gql";
import React from "react";
import { describe, expect, it, vi } from "vitest";

import DirListCreate from "../dir-list-create";

vi.mock("@zstack/design", () => ({
  Form: ({ children }: { children?: React.ReactNode }) => children,
  FormControl: ({ children }: { children?: React.ReactNode }) => children,
  FormField: ({
    render,
  }: {
    render: (props: {
      field: { value: undefined; onChange: ReturnType<typeof vi.fn> };
    }) => React.ReactNode;
  }) => render({ field: { value: undefined, onChange: vi.fn() } }),
  FormItem: ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  ),
  FormLabel: ({ children }: { children?: React.ReactNode }) => (
    <span>{children}</span>
  ),
  FormMessage: () => null,
  RadioGroup: () => null,
}));

vi.mock("@zstack/form", () => ({
  FieldStack: ({ children }: { children?: React.ReactNode }) => children,
  InputField: () => null,
  useDialogHookFormAdapter: () => ({
    resetFields: vi.fn(),
    validateFields: vi.fn(),
  }),
}));

vi.mock(
  "@zstack/virtualization-resource/src/gql/vm-directory.gql",
  async () => {
    const { gql } = await import("@apollo/client");
    const { createElement } = await import("react");

    return {
      default: ({
        treeData,
      }: {
        treeData: Array<{ key: string; title: string }>;
      }) =>
        createElement(
          "div",
          null,
          treeData.map((node) =>
            createElement("span", { key: node.key }, node.title),
          ),
        ),
      addGroup: gql`
        mutation addGroup {
          addGroup {
            success
          }
        }
      `,
      vmDirectoryGroupList: gql`
        query vmDirectoryGroupList(
          $conditions: [Condition!]
          $type: DirectoryQueryType
        ) {
          vmDirectoryGroupList(conditions: $conditions, type: $type) {
            list {
              key
              title
              level
              name
              parentUuid
              groupName
              vmCount
              uuid
              createDate
              zoneUuid
            }
          }
        }
      `,
    };
  },
);

vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: ({
    children,
    visible,
  }: {
    children?: React.ReactNode;
    visible: boolean;
  }) => (visible ? children : null),
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: () => vi.fn(),
}));

vi.mock("@zstack/zsphere-types", () => ({
  Op: { eq: "eq" },
}));

vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({
      defaultMessage,
      id,
    }: {
      defaultMessage?: string;
      id: string;
    }) => defaultMessage ?? id,
  }),
}));

const conditions = [
  {
    key: "zoneUuid",
    value: "zone-1",
    op: "eq",
  },
];

const oldGroup = {
  key: "old-group",
  title: "旧分组",
  level: 1,
  name: "旧分组",
  parentUuid: "-1",
  groupName: "旧分组",
  vmCount: 0,
  uuid: "old-group",
  createDate: "2026-07-28T00:00:00Z",
  zoneUuid: "zone-1",
};

const newGroup = {
  ...oldGroup,
  key: "new-group",
  title: "新分组",
  name: "新分组",
  groupName: "新分组",
  uuid: "new-group",
};

describe("directory list create dialog", () => {
  it("loads the latest parent groups whenever the dialog is reopened", async () => {
    const mocks = [
      {
        request: {
          query: vmDirectoryGroupList,
          variables: { conditions },
        },
        result: {
          data: {
            vmDirectoryGroupList: {
              list: [oldGroup],
            },
          },
        },
      },
      {
        request: {
          query: vmDirectoryGroupList,
          variables: { conditions },
        },
        result: {
          data: {
            vmDirectoryGroupList: {
              list: [oldGroup, newGroup],
            },
          },
        },
      },
    ];
    const props = {
      setVisible: vi.fn(),
      selectedList: [
        {
          __typename: "VMGroupDirectory",
          key: "selected-group",
          level: 1,
          title: "当前分组",
          uuid: "selected-group",
          zoneUuid: "zone-1",
        },
      ],
      source: undefined,
    };

    const { rerender } = render(
      <MockedProvider mocks={mocks}>
        <DirListCreate {...props} visible />
      </MockedProvider>,
    );

    expect(await screen.findByText("旧分组")).toBeTruthy();

    rerender(
      <MockedProvider mocks={mocks}>
        <DirListCreate {...props} visible={false} />
      </MockedProvider>,
    );
    rerender(
      <MockedProvider mocks={mocks}>
        <DirListCreate {...props} visible />
      </MockedProvider>,
    );

    expect(await screen.findByText("新分组")).toBeTruthy();
  });
});
