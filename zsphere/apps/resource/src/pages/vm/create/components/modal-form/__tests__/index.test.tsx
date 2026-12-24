import { zodResolver } from "@hookform/resolvers/zod";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Form } from "@zstack/design";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import ModalZSV, { type IProps } from "..";

vi.mock("@zstack/zsphere-utils", () => ({ isIP: vi.fn() }));

vi.mock("@zstack/zsphere-design-biz", async () => {
  const { DialogWeak } = await vi.importActual<
    typeof import("@zstack/zsphere-design-biz")
  >("@zstack/zsphere-design-biz");
  return { DialogWeak };
});

const schema = z.object({
  name: z.string().trim().min(1, "Name required"),
  description: z.string().trim(),
});
type Values = z.infer<typeof schema>;

interface HarnessProps extends Pick<
  IProps<Values>,
  | "beforeOnOk"
  | "beforeValidateModalOpen"
  | "controlledVisible"
  | "getContainer"
  | "needResetFields"
  | "needValidate"
  | "onCancel"
> {
  onOk: (values: Values) => void;
  disabled?: boolean;
  onVisibilityChange?: (visible: boolean) => void;
}

const Harness = ({
  onOk,
  disabled,
  onVisibilityChange,
  ...props
}: HarnessProps) => {
  const [visible, setVisible] = useState(true);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", description: "Default description" },
    mode: "onBlur",
  });

  return (
    <IntlProvider
      locale="zh-CN"
      messages={{
        cancel: "Cancel",
        ok: "Confirm",
        "please.fix.these.shit": "Fix parameters",
        "name.validate.failed": "Name",
      }}
    >
      <ModalZSV
        {...props}
        form={form}
        visible={visible}
        setVisible={(nextVisible) => {
          onVisibilityChange?.(nextVisible);
          setVisible(nextVisible);
        }}
        title="Cluster"
        onOk={onOk}
        okButtonProps={{ disabled }}
      >
        <Form {...form}>
          <input aria-label="Name" {...form.register("name")} />
          <input aria-label="Description" {...form.register("description")} />
        </Form>
      </ModalZSV>
      <button type="button" onClick={() => setVisible(true)}>
        Reopen
      </button>
    </IntlProvider>
  );
};

const getDialog = () => screen.getByRole("dialog", { name: "Cluster" });
const getNameInput = () => screen.getByLabelText("Name") as HTMLInputElement;
const getDescriptionInput = () =>
  screen.getByLabelText("Description") as HTMLInputElement;
const confirm = () =>
  fireEvent.click(within(getDialog()).getByRole("button", { name: "Confirm" }));
const edit = (name: string, description = "Edited description") => {
  fireEvent.change(getNameInput(), { target: { value: name } });
  fireEvent.change(getDescriptionInput(), { target: { value: description } });
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("cluster modal RHF contract", () => {
  it("disables confirmation without validating or submitting and can be re-enabled", async () => {
    const onOk = vi.fn();
    const beforeOnOk = vi.fn();
    const { rerender } = render(
      <Harness onOk={onOk} beforeOnOk={beforeOnOk} disabled />,
    );
    edit("cluster-1");

    expect(
      (
        within(getDialog()).getByRole("button", {
          name: "Confirm",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    confirm();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 150));
    });
    expect(beforeOnOk).not.toHaveBeenCalled();
    expect(onOk).not.toHaveBeenCalled();
    expect(getDialog()).toBeTruthy();
    expect(getNameInput().value).toBe("cluster-1");

    rerender(<Harness onOk={onOk} beforeOnOk={beforeOnOk} disabled={false} />);
    confirm();
    await waitFor(() => expect(onOk).toHaveBeenCalledOnce());
    expect(beforeOnOk).toHaveBeenCalledOnce();
  });

  it("submits parsed values, not the untrimmed values returned by getValues", async () => {
    const onOk = vi.fn();
    render(<Harness onOk={onOk} controlledVisible needResetFields={false} />);
    edit("  cluster-1  ", "  description  ");
    confirm();

    await waitFor(() =>
      expect(onOk).toHaveBeenCalledExactlyOnceWith({
        name: "cluster-1",
        description: "description",
      }),
    );
    expect(getNameInput().value).toBe("  cluster-1  ");
    expect(getDescriptionInput().value).toBe("  description  ");
    expect(getDialog()).toBeTruthy();
  });

  it("closes before onOk and resets to RHF defaults after successful confirmation", async () => {
    const onVisibilityChange = vi.fn();
    const onOk = vi.fn(() =>
      expect(onVisibilityChange).toHaveBeenCalledWith(false),
    );
    render(<Harness onOk={onOk} onVisibilityChange={onVisibilityChange} />);
    edit("cluster-1");
    confirm();

    await waitFor(() => expect(onOk).toHaveBeenCalledOnce());
    expect(screen.queryByRole("dialog", { name: "Cluster" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Reopen" }));
    expect(getNameInput().value).toBe("");
    expect(getDescriptionInput().value).toBe("Default description");
  });

  it("keeps invalid input open, scrolls to its field and portals both dialogs into getContainer", async () => {
    const onOk = vi.fn();
    const onVisibilityChange = vi.fn();
    const scrollIntoView = vi.fn();
    const portalContainer = document.createElement("div");
    document.body.append(portalContainer);
    try {
      render(
        <Harness
          onOk={onOk}
          onVisibilityChange={onVisibilityChange}
          getContainer={portalContainer}
        />,
      );
      edit("   ", "Keep this description");
      getNameInput().scrollIntoView = scrollIntoView;
      expect(portalContainer.contains(getDialog())).toBe(true);
      confirm();

      const errorDialog = await screen.findByRole("dialog", {
        name: "Fix parameters",
      });
      expect(portalContainer.contains(errorDialog)).toBe(true);
      expect(within(errorDialog).getByText("Name: Name required")).toBeTruthy();
      expect(onOk).not.toHaveBeenCalled();
      expect(onVisibilityChange).not.toHaveBeenCalled();
      expect(getNameInput().value).toBe("   ");
      expect(getDescriptionInput().value).toBe("Keep this description");
      expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({
        block: "center",
        behavior: "smooth",
      });

      fireEvent.click(
        within(errorDialog).getByRole("button", { name: "Confirm" }),
      );
      expect(getDialog()).toBeTruthy();
      expect(
        screen.queryByRole("dialog", { name: "Fix parameters" }),
      ).toBeNull();
      edit("cluster-1", "Keep this description");
      confirm();
      await waitFor(() =>
        expect(onOk).toHaveBeenCalledExactlyOnceWith({
          name: "cluster-1",
          description: "Keep this description",
        }),
      );
    } finally {
      cleanup();
      portalContainer.remove();
    }
  });

  it("passes current raw values to needValidate and preserves the confirmation gate", async () => {
    const onOk = vi.fn();
    const needValidate = vi.fn(() => true);
    const beforeValidateModalOpen = vi.fn();
    const beforeOnOk = vi.fn();
    render(
      <Harness
        onOk={onOk}
        needValidate={needValidate}
        beforeValidateModalOpen={beforeValidateModalOpen}
        beforeOnOk={beforeOnOk}
      />,
    );
    edit("  cluster-1  ");
    confirm();

    await waitFor(() => expect(beforeValidateModalOpen).toHaveBeenCalledOnce());
    expect(needValidate).toHaveBeenCalledExactlyOnceWith({
      name: "  cluster-1  ",
      description: "Edited description",
    });
    expect(beforeOnOk).not.toHaveBeenCalled();
    expect(onOk).not.toHaveBeenCalled();
    expect(getDialog()).toBeTruthy();
  });

  it.each(["Cancel", "Close"] as const)(
    "preserves %s callback, close and RHF reset behavior",
    (action) => {
      const onCancel = vi.fn();
      const onOk = vi.fn();
      render(<Harness onOk={onOk} onCancel={onCancel} />);
      edit("cluster-1");

      if (action === "Cancel") {
        fireEvent.click(
          within(getDialog()).getByRole("button", { name: "Cancel" }),
        );
      } else {
        const closeIcon = getDialog().querySelector(".cursor-pointer");
        expect(closeIcon).not.toBeNull();
        fireEvent.click(closeIcon!);
      }

      expect(onCancel).toHaveBeenCalledOnce();
      expect(onOk).not.toHaveBeenCalled();
      expect(screen.queryByRole("dialog", { name: "Cluster" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Reopen" }));
      expect(getNameInput().value).toBe("");
      expect(getDescriptionInput().value).toBe("Default description");
    },
  );

  it("does not reset on cancel when needResetFields is false", () => {
    render(<Harness onOk={vi.fn()} needResetFields={false} />);
    edit("cluster-1");
    fireEvent.click(
      within(getDialog()).getByRole("button", { name: "Cancel" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Reopen" }));
    expect(getNameInput().value).toBe("cluster-1");
    expect(getDescriptionInput().value).toBe("Edited description");
  });
});
