import { zodResolver } from "@hookform/resolvers/zod";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Form } from "@zstack/design";
import { createMockIntl } from "@zstack/form/testing";
import React from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { IntlProvider } from "react-intl";
import { afterEach, expect, it, vi } from "vitest";
import { z } from "zod";

import {
  createAddDingTalkAtPersonSchema,
  createAddFeiShuAtPersonSchema,
  createAddWeComAtPersonSchema,
} from "../../sns-at-person-schema";
import {
  AtPersonPhoneListField,
  AtPersonUserListField,
} from "../at-person-field-array";

afterEach(cleanup);
const emptyRow = { areaCode: "86", phoneNumber: "", remark: "" };
const intl = createMockIntl();

function Harness({ withRemark = false, submit = vi.fn(), invalid = vi.fn() }) {
  const form = useForm({
    defaultValues: { addDingTalk: { atPersonList: [{ ...emptyRow }] } },
    resolver: zodResolver(createAddDingTalkAtPersonSchema(intl)),
    mode: "onChange",
  });
  const rows = useFieldArray({
    control: form.control,
    name: "addDingTalk.atPersonList",
  });
  return (
    <IntlProvider
      locale="en"
      messages={{ remark: "Remark", operation: "Actions", delete: "Delete" }}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(submit, invalid)}>
          <AtPersonPhoneListField
            form={form}
            name="addDingTalk.atPersonList"
            fields={rows.fields}
            onAdd={() => rows.append({ ...emptyRow })}
            onRemove={rows.remove}
            label="Members"
            addLabel="Add member"
            phoneLabel="Phone"
            withRemark={withRemark}
          />
          <button type="submit">Save</button>
          <button type="button" onClick={() => form.reset()}>
            Reset
          </button>
        </form>
      </Form>
    </IntlProvider>
  );
}

it.each([true, false])(
  "shows the required array error after deleting the last phone and submitting (withRemark=%s)",
  async (withRemark) => {
    const submit = vi.fn();
    const invalid = vi.fn();
    render(
      <Harness withRemark={withRemark} submit={submit} invalid={invalid} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() =>
      expect(screen.queryByRole("textbox", { name: "Phone" })).toBeNull(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(invalid).toHaveBeenCalledTimes(1));
    expect(invalid.mock.calls[0][0].addDingTalk.atPersonList.root.message).toBe(
      "请添加成员",
    );
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByText("请添加成员")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Add member" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(invalid).toHaveBeenCalledTimes(2));
    expect(screen.queryByText("请添加成员")).toBeNull();
    expect(screen.getByText("请填写手机号")).toBeTruthy();
    expect(submit).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole("textbox", { name: "Phone" }), {
      target: { value: "13900000911" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("请填写手机号")).toBeNull();
    expect(submit.mock.calls[0][0].addDingTalk.atPersonList).toEqual([
      { ...emptyRow, phoneNumber: "13900000911" },
    ]);
  },
);

it("renders the DingTalk Phone/Remark/Actions columns and submits the entered remark", async () => {
  const submit = vi.fn();
  render(<Harness withRemark submit={submit} />);
  expect(screen.getByRole("columnheader", { name: /Phone/ })).toBeTruthy();
  expect(screen.getByRole("columnheader", { name: "Remark" })).toBeTruthy();
  expect(screen.getByRole("columnheader", { name: "Actions" })).toBeTruthy();
  fireEvent.change(screen.getByRole("textbox", { name: "Phone" }), {
    target: { value: "13900000911" },
  });
  fireEvent.change(screen.getByRole("textbox", { name: "Remark" }), {
    target: { value: "r".repeat(64) },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
  expect(submit.mock.calls[0][0].addDingTalk.atPersonList[0].remark).toBe(
    "r".repeat(64),
  );
});

it("rejects 65-character remarks, then removes the invalid row without losing the surviving remark", async () => {
  const submit = vi.fn();
  render(<Harness withRemark submit={submit} />);
  fireEvent.change(screen.getByRole("textbox", { name: "Phone" }), {
    target: { value: "13900000911" },
  });
  fireEvent.change(screen.getByRole("textbox", { name: "Remark" }), {
    target: { value: "x".repeat(65) },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(
      screen
        .getByRole("textbox", { name: "Remark" })
        .getAttribute("aria-invalid"),
    ).toBe("true"),
  );
  expect(submit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Add member" }));
  fireEvent.change(screen.getAllByRole("textbox", { name: "Phone" })[1], {
    target: { value: "13900000912" },
  });
  fireEvent.change(screen.getAllByRole("textbox", { name: "Remark" })[1], {
    target: { value: "keep-row-two" },
  });
  fireEvent.click(screen.getAllByRole("button", { name: "Delete" })[0]);
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
  expect(submit.mock.calls[0][0].addDingTalk.atPersonList).toEqual([
    { ...emptyRow, phoneNumber: "13900000912", remark: "keep-row-two" },
  ]);
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  expect(
    (screen.getByRole("textbox", { name: "Remark" }) as HTMLInputElement).value,
  ).toBe("");
});

it("keeps SMS and phone-only consumers without remark fields or table headers", () => {
  render(<Harness />);
  expect(screen.queryByRole("textbox", { name: "Remark" })).toBeNull();
  expect(screen.queryByRole("columnheader")).toBeNull();
  expect(screen.getAllByRole("textbox")).toHaveLength(2);
});

it.each([true, false])(
  "renders a visible area-code plus without adding it to the input value (withRemark=%s)",
  (withRemark) => {
    render(<Harness withRemark={withRemark} />);
    const prefix = screen.getByText("+", { exact: true });
    expect(prefix.hidden).toBe(false);
    expect(getComputedStyle(prefix).display).not.toBe("none");
    expect(getComputedStyle(prefix).visibility).not.toBe("hidden");
    const areaCode = screen.getAllByRole("textbox")[0] as HTMLInputElement;
    expect(areaCode.value).toBe("86");
    expect(areaCode.hasAttribute("prefix")).toBe(false);
  },
);

function UserHarness({
  platform = "feishu",
  submit = vi.fn(),
  invalid = vi.fn(),
}) {
  const membersSchema =
    platform === "feishu"
      ? createAddFeiShuAtPersonSchema(intl).shape.addFeiShu.shape.atPersonList
      : createAddWeComAtPersonSchema(intl).shape.addWeCom.shape.atPersonList;
  const form = useForm({
    defaultValues: { members: [{ userId: "", remark: "" }] },
    resolver: zodResolver(z.object({ members: membersSchema })),
    mode: "onChange",
  });
  const rows = useFieldArray({ control: form.control, name: "members" });
  return (
    <IntlProvider
      locale="en"
      messages={{
        userId: "User ID",
        remark: "Remark",
        operation: "Actions",
        delete: "Delete",
      }}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(submit, invalid)}>
          <AtPersonUserListField
            form={form}
            name="members"
            fields={rows.fields}
            onAdd={() => rows.append({ userId: "", remark: "" })}
            onRemove={rows.remove}
            label="Members"
            addLabel="Add member"
          />
          <button type="submit">Save</button>
        </form>
      </Form>
    </IntlProvider>
  );
}

it.each(["feishu", "wecom"])(
  "shows the required array error after deleting the last %s user and submitting",
  async (platform) => {
    const submit = vi.fn();
    const invalid = vi.fn();
    const { container } = render(
      <UserHarness platform={platform} submit={submit} invalid={invalid} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(invalid).toHaveBeenCalledTimes(1));
    expect(invalid.mock.calls[0][0].members.root.message).toBe("请添加成员");
    expect(submit).not.toHaveBeenCalled();
    expect(
      container.querySelector("[data-list-validation-space]")?.textContent,
    ).toBe("请添加成员");

    fireEvent.click(screen.getByRole("button", { name: "Add member" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(invalid).toHaveBeenCalledTimes(2));
    expect(screen.queryByText("请添加成员")).toBeNull();
    const userIdInput = screen.getAllByRole("textbox")[0];
    expect(userIdInput.getAttribute("aria-invalid")).toBe("true");
    const userIdError = invalid.mock.calls[1][0].members[0].userId.message;
    expect(screen.getByText(userIdError)).toBeTruthy();
    expect(submit).not.toHaveBeenCalled();
    fireEvent.change(screen.getAllByRole("textbox")[0], {
      target: { value: "user-1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(userIdInput.getAttribute("aria-invalid")).toBe("false");
    expect(screen.queryByText(userIdError)).toBeNull();
    expect(submit.mock.calls[0][0].members).toEqual([
      { userId: "user-1", remark: "" },
    ]);
  },
);

