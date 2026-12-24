import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { FormProvider, useFormContext } from "react-hook-form";
import type { UseFormReturn } from "react-hook-form";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import EditRole from "../action/edit-config";
import type { RoleConfigFormValues } from "../action/schema";
import CreateRole from "./index";

const fixtures = vi.hoisted(() => ({
  menu: [],
  privileges: {},
  keys: [],
  doAction: vi.fn(),
}));
vi.mock("@zstack/design", () => ({ Form: FormProvider }));
vi.mock("@zstack/zsphere-config", () => ({ getMenuTree: () => fixtures.menu }));
vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: () => fixtures.doAction,
}));
vi.mock("../hooks/use-ui-privilege/use-privilege-builder", () => ({
  usePrivilegeBuilder: () => ({ buildPrivilegeMap: () => fixtures.privileges }),
}));
vi.mock("../hooks/use-ui-privilege/use-role-filter-config", () => ({
  useRoleFilterConfig: () => ({ filteredMenuKeys: fixtures.keys }),
}));
vi.mock("../utils", () => ({
  transformUiPrivilege: (value: unknown) => value,
}));
vi.mock("../../../gql/role.gql", () => ({
  createRole: "create",
  updateRoleConfig: "update",
}));
vi.mock("/src/gql/role.gql", () => ({
  createRole: "create",
  updateRoleConfig: "update",
}));
vi.mock("/src/gql/role.gql?import", () => ({
  createRole: "create",
  updateRoleConfig: "update",
}));
vi.mock("./basic-config", () => ({
  default: ({ form }: { form: UseFormReturn<RoleConfigFormValues> }) => (
    <>
      <input aria-label="Name" {...form.register("name")} />
      {form.formState.errors.name && (
        <div role="alert">{form.formState.errors.name.message}</div>
      )}
    </>
  ),
}));
vi.mock("./auth-config", () => ({
  default: () => {
    const form = useFormContext<RoleConfigFormValues>();
    return (
      <button
        type="button"
        onClick={() => form.setValue("uiPrivilege", { checkedKeys: [] })}
      >
        Toggle permission
      </button>
    );
  },
}));
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: ({
    children,
    form,
    onOk,
  }: {
    children: ReactNode;
    form: { validateFields: () => Promise<RoleConfigFormValues> };
    onOk: (values: RoleConfigFormValues) => void;
  }) => (
    <div>
      {children}
      <button
        type="button"
        onClick={() => void form.validateFields().then(onOk, vi.fn())}
      >
        Confirm
      </button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe.each(["create", "edit"] as const)("role %s validation", (mode) => {
  it("does not validate an untouched name on tree interaction, but validates confirmation", async () => {
    render(
      <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
        {mode === "create" ? (
          <CreateRole visible setVisible={vi.fn()} />
        ) : (
          <EditRole visible setVisible={vi.fn()} selectedList={[]} />
        )}
      </IntlProvider>,
    );
    const name = screen.getByLabelText("Name");
    fireEvent.focus(name);
    await act(async () => {
      fireEvent.blur(name);
      fireEvent.click(screen.getByText("Toggle permission"));
    });
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByText("Confirm"));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeNull());
    expect(fixtures.doAction).not.toHaveBeenCalled();
    fireEvent.change(name, { target: { value: "valid-role" } });
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });
});
