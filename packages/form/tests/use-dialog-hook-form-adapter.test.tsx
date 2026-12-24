import { renderHook } from "@testing-library/react-hooks";
import type { FieldValues, UseFormReturn } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useDialogHookFormAdapter } from "../src";

const createForm = <TFieldValues extends FieldValues>(options: {
  values?: TFieldValues;
  errors?: Record<string, { message: string }>;
}): UseFormReturn<TFieldValues> => {
  const form = {
    handleSubmit:
      (
        onValid: (values: TFieldValues) => void,
        onInvalid: (errors: Record<string, { message: string }>) => void,
      ) =>
      async () => {
        if (options.errors) {
          onInvalid(options.errors);
          return;
        }

        onValid(options.values as TFieldValues);
      },
    getValues: vi.fn(() => options.values),
    reset: vi.fn(),
  };

  return form as unknown as UseFormReturn<TFieldValues>;
};

describe("useDialogHookFormAdapter", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("returns values produced by handleSubmit so resolver transforms are preserved", async () => {
    const parsedValues = { port: 162 };
    const form = createForm({ values: parsedValues });
    const { result } = renderHook(() =>
      useDialogHookFormAdapter(form, { port: 0 }),
    );

    await expect(result.current.validateFields()).resolves.toEqual(
      parsedValues,
    );
  });

  it("throws DialogForm-compatible errorFields on validation failure", async () => {
    const form = createForm({
      errors: { port: { message: "请输入整数" } },
    });
    const { result } = renderHook(() =>
      useDialogHookFormAdapter(form, { port: 0 }),
    );

    await expect(result.current.validateFields()).rejects.toMatchObject({
      errorFields: [{ name: ["port"], errors: ["请输入整数"] }],
    });
  });

  it("scrolls to common Field test ids when a native name attribute is unavailable", () => {
    const form = createForm({ values: { zoneUuid: "" } });
    const { result } = renderHook(() =>
      useDialogHookFormAdapter(form, { zoneUuid: "" }),
    );
    const selectField = document.createElement("div");
    const scrollIntoView = vi.fn();

    selectField.setAttribute("data-testid", "field-select-zoneUuid");
    Object.defineProperty(selectField, "scrollIntoView", {
      value: scrollIntoView,
      configurable: true,
    });
    document.body.appendChild(selectField);

    result.current.scrollToField(["zoneUuid"], document.body);

    expect(scrollIntoView).toHaveBeenCalledWith({
      block: "center",
      behavior: "smooth",
    });
  });

  it("only scrolls inside the owning form, not a same-named background field", () => {
    const form = createForm({ values: { name: "" } });
    const { result } = renderHook(() =>
      useDialogHookFormAdapter(form, { name: "" }),
    );
    const background = document.createElement("input");
    background.name = "name";
    background.scrollIntoView = vi.fn();
    const owner = document.createElement("div");
    const field = document.createElement("input");
    field.name = "name";
    field.scrollIntoView = vi.fn();
    owner.append(field);
    document.body.append(background, owner);

    result.current.scrollToField("name", owner);
    expect(field.scrollIntoView).toHaveBeenCalledOnce();
    expect(background.scrollIntoView).not.toHaveBeenCalled();
    field.remove();
    result.current.scrollToField("name", owner);
    expect(background.scrollIntoView).not.toHaveBeenCalled();
  });
});
