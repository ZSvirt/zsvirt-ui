import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { EndPointType } from "@zstack/zsphere-types";
import React from "react";
import { useFormContext } from "react-hook-form";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import ModifyPhoneNumbers from "../modify-person-phone-number";
import UpdateSNSObject from "../update-sns-at-object";

const state = vi.hoisted(() => ({
  action: vi.fn(),
  query: vi.fn(),
  refetch: vi.fn(),
  data: {
    querySNSDingTalkAtPersonList: {
      list: [
        { uuid: "member-1", phoneNumber: "+86-13800138000", remark: "old" },
      ],
    },
    querySNSFeiShuAtPersonList: {
      list: [{ uuid: "member-1", userId: "user-1", remark: "old" }],
    },
    querySNSWeComAtPersonList: {
      list: [{ uuid: "member-1", userId: "user-1", remark: "old" }],
    },
  },
}));

vi.mock("@apollo/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@apollo/client")>();
  return {
    ...actual,
    useLazyQuery: () => [
      state.query,
      { data: state.data, refetch: state.refetch },
    ],
  };
});
vi.mock("@zstack/zsphere-hooks", () => ({ useAction: () => state.action }));
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: ({
    children,
    form,
    onOk,
  }: React.PropsWithChildren<{
    form: { validateFields: () => Promise<unknown> };
    onOk: (values: never) => unknown;
  }>) => (
    <div>
      {children}
      <button
        type="button"
        onClick={async () => onOk((await form.validateFields()) as never)}
      >
        Submit isolated form
      </button>
    </div>
  ),
}));
vi.mock("@zstack/form", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@zstack/form")>();
  return {
    ...actual,
    SelectField: ({
      name,
      label,
      options,
    }: {
      name: string;
      label: string;
      options: { value: string; label: string }[];
    }) => {
      const form = useFormContext();
      return (
        <label>
          {label}
          <select aria-label={label} {...form.register(name)}>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      );
    },
  };
});

afterEach(() => {
  vi.clearAllMocks();
});

function withIntl(children: React.ReactNode) {
  return render(
    <IntlProvider locale="zh-CN" messages={{ phoneNumber: "member-phone" }}>
      {children}
    </IntlProvider>,
  );
}

function operationName(mutation: {
  definitions: { name?: { value: string } }[];
}) {
  return mutation.definitions.find((definition) => definition.name)?.name
    ?.value;
}

describe("isolated acceptance for entries without a confirmed runtime route", () => {
  it("submits only the changed DingTalk phone numbers with the endpoint UUID", async () => {
    withIntl(
      <ModifyPhoneNumbers
        visible
        setVisible={vi.fn()}
        refetch={vi.fn()}
        selectedList={
          [
            {
              uuid: "endpoint-1",
              atPersonPhoneNumbers: ["+86-13800138000"],
            },
          ] as never
        }
      />,
    );

    fireEvent.change(screen.getByRole("textbox", { name: "member-phone" }), {
      target: { value: "13900139000" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Submit isolated form" }),
    );

    await waitFor(() => expect(state.action).toHaveBeenCalledTimes(1));
    const request = state.action.mock.calls[0][0];
    expect(operationName(request.mutation)).toBe("modifyDingTalkAtPerson");
    expect(request.payload).toEqual({
      oldPhoneNumbers: ["+86-13800138000"],
      phoneNumbers: ["+86-13900139000"],
      endpointUuid: "endpoint-1",
    });
  });

  it.each([
    {
      type: EndPointType.DingTalk,
      name: "updateDingTalk",
      mutation: "updateDingTalkMsg",
      fields: {
        "updateDingTalk.atPersonList.0.areaCode": "86",
        "updateDingTalk.atPersonList.0.phoneNumber": "13800138000",
        "updateDingTalk.atPersonList.0.remark": "verified",
      },
      expected: {
        uuid: "endpoint-1",
        atAll: false,
        atPersonList: [{ phoneNumber: "+86-13800138000", remark: "verified" }],
      },
    },
    {
      type: EndPointType.FeiShu,
      name: "updateFeiShu",
      mutation: "updateFeiShuMsg",
      fields: {
        "updateFeiShu.atPersonList.0.userId": "user-1",
        "updateFeiShu.atPersonList.0.remark": "verified",
      },
      expected: {
        uuid: "endpoint-1",
        atAll: false,
        atPersonList: [{ userId: "user-1", remark: "verified" }],
      },
    },
    {
      type: EndPointType.WeCom,
      name: "updateWeCom",
      mutation: "updateWeComMsg",
      fields: {
        "updateWeCom.atPersonList.0.userId": "user-1",
        "updateWeCom.atPersonList.0.remark": "verified",
      },
      expected: {
        uuid: "endpoint-1",
        atAll: false,
        atPersonList: [{ userId: "user-1", remark: "verified" }],
      },
    },
  ])(
    "submits the selected platform's member payload ($mutation)",
    async (testCase) => {
      withIntl(
        <UpdateSNSObject
          visible
          setVisible={vi.fn()}
          selectedList={
            [
              {
                uuid: "endpoint-1",
                type: testCase.type,
                atAll: false,
                atPersonList: [{ uuid: "member-1" }],
              },
            ] as never
          }
        />,
      );

      await waitFor(() => expect(state.query).toHaveBeenCalled());
      for (const [name, value] of Object.entries(testCase.fields)) {
        fireEvent.change(document.querySelector(`[name="${name}"]`)!, {
          target: { value },
        });
      }
      fireEvent.click(
        screen.getByRole("button", { name: "Submit isolated form" }),
      );

      await waitFor(() => expect(state.action).toHaveBeenCalledTimes(1));
      const request = state.action.mock.calls[0][0];
      expect(operationName(request.mutation)).toBe(testCase.mutation);
      expect(request.payload).toEqual(testCase.expected);
    },
  );
});
