import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import React from "react";
import { useForm } from "react-hook-form";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DialogForm } from "./dialog-form";

const focusDialog = (event: Event) => {
  event.preventDefault();
  (event.currentTarget as HTMLElement).focus();
};

function StorageForm({
  onOk,
  onOpenAutoFocus = focusDialog,
}: {
  onOk: (values: { name: string }) => void;
  onOpenAutoFocus?: (event: Event) => void;
}) {
  const form = useForm({ defaultValues: { name: "" }, mode: "onBlur" });

  return (
    <IntlProvider locale="en" messages={{}}>
      <DialogForm
        visible
        setVisible={() => {}}
        title="Add storage"
        confirmText="Confirm"
        cancelText="Cancel"
        onOpenAutoFocus={onOpenAutoFocus}
        form={{
          validateFields: async () => {
            if (!(await form.trigger())) {
              throw { errorFields: [] };
            }
            return form.getValues();
          },
        }}
        onOk={onOk}
      >
        <label>
          Name
          <input {...form.register("name", { required: "Name is required" })} />
        </label>
        {form.formState.errors.name && (
          <p role="alert">{form.formState.errors.name.message}</p>
        )}
        <label>
          Type
          <select defaultValue="san">
            <option value="san">SAN</option>
            <option value="local">Local</option>
          </select>
        </label>
      </DialogForm>
    </IntlProvider>
  );
}

afterEach(cleanup);

describe("DialogForm initial focus", () => {
  it("allows focusing the dialog without validating an untouched field on another control's focus or change", async () => {
    const onOk = vi.fn();
    render(<StorageForm onOk={onOk} />);

    expect(screen.getByRole("dialog")).toHaveFocus();
    const type = screen.getByRole("combobox", { name: "Type" });
    await act(async () => type.focus());
    fireEvent.change(type, { target: { value: "local" } });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(onOk).not.toHaveBeenCalled();
  });

  it("still validates an empty name after the user focuses and leaves it", async () => {
    render(<StorageForm onOk={vi.fn()} />);

    await act(async () =>
      screen.getByRole("textbox", { name: "Name" }).focus(),
    );
    await act(async () =>
      screen.getByRole("combobox", { name: "Type" }).focus(),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Name is required",
    );
  });

  it("still validates an untouched required name on confirm", async () => {
    const onOk = vi.fn();
    render(<StorageForm onOk={onOk} />);

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Name is required",
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Confirm" }),
      ).not.toBeDisabled(),
    );
    expect(onOk).not.toHaveBeenCalled();
  });

  it("keeps default input autofocus when the caller does not override it", () => {
    render(<StorageForm onOk={vi.fn()} onOpenAutoFocus={() => {}} />);

    expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
  });
});

describe("DialogForm submission lifecycle", () => {
  it("resets and closes after a successful submission by default", async () => {
    const resetFields = vi.fn();
    const setVisible = vi.fn();
    const onOk = vi.fn();
    render(
      <IntlProvider locale="en" messages={{}}>
        <DialogForm
          visible
          setVisible={setVisible}
          title="Edit storage"
          confirmText="Save"
          form={{
            validateFields: async () => ({ identifier: "updated" }),
            resetFields,
          }}
          onOk={onOk}
        >
          <span>Storage identifier</span>
        </DialogForm>
      </IntlProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(setVisible).toHaveBeenCalledWith(false));
    expect(onOk).toHaveBeenCalledWith({ identifier: "updated" });
    expect(resetFields).toHaveBeenCalledTimes(1);
  });

  it("preserves the edited value through secondary cancellation and confirmation", async () => {
    const submit = vi.fn();
    const resetFields = vi.fn();
    function TwoStageForm() {
      const [visible, setVisible] = React.useState(true);
      const [confirming, setConfirming] = React.useState(false);
      const [identifier, setIdentifier] = React.useState("original");
      return (
        <IntlProvider locale="en" messages={{}}>
          <DialogForm
            visible={visible}
            setVisible={setVisible}
            title="Edit adapter"
            confirmText="Review"
            closeOnOk={false}
            form={{
              validateFields: async () => ({ identifier }),
              resetFields: () => {
                resetFields();
                setIdentifier("original");
              },
            }}
            onOk={() => setConfirming(true)}
          >
            <label>
              Identifier
              <input
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
              />
            </label>
            {confirming && (
              <div>
                <button onClick={() => setConfirming(false)}>
                  Back to edit
                </button>
                <button
                  onClick={() => {
                    submit(identifier);
                    setVisible(false);
                  }}
                >
                  Confirm change
                </button>
              </div>
            )}
          </DialogForm>
        </IntlProvider>
      );
    }
    render(<TwoStageForm />);
    fireEvent.change(screen.getByRole("textbox", { name: "Identifier" }), {
      target: { value: "iqn.updated" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Review" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Back to edit" }),
    );
    expect(screen.getByRole("textbox", { name: "Identifier" })).toHaveValue(
      "iqn.updated",
    );
    expect(submit).not.toHaveBeenCalled();
    expect(resetFields).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Review" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Confirm change" }),
    );
    expect(submit).toHaveBeenCalledWith("iqn.updated");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(resetFields).not.toHaveBeenCalled();
  });
});
