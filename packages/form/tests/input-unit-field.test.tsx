import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { Form } from "@zstack/design";
import React from "react";
import { useForm, useWatch } from "react-hook-form";
import { IntlProvider } from "react-intl";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  InputUnitField,
  type InputUnitValue,
} from "../src/form-fields/input-unit-field";

const units = ["KB", "MB", "GB", "TB"].map((unit) => ({
  value: unit,
  displayName: unit,
}));
const scrollDescriptor = Object.getOwnPropertyDescriptor(
  Element.prototype,
  "scrollIntoView",
);
beforeAll(() =>
  Object.defineProperty(Element.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  }),
);
afterAll(() => {
  if (scrollDescriptor) {
    Object.defineProperty(
      Element.prototype,
      "scrollIntoView",
      scrollDescriptor,
    );
  } else {
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  }
});
afterEach(cleanup);

function mount(
  value: InputUnitValue,
  unitList: Array<{
    value: string;
    displayName: React.ReactNode;
    disabled?: boolean;
  }> = units,
) {
  function Harness() {
    const form = useForm<{ capacity: InputUnitValue }>({
      defaultValues: { capacity: value },
    });
    const capacity = useWatch({ control: form.control, name: "capacity" });
    const { isDirty } = form.formState;
    return (
      <IntlProvider locale="en" messages={{}}>
        <Form {...form}>
          <InputUnitField
            form={form}
            name="capacity"
            label="Capacity"
            unitList={unitList}
          />
          <output data-testid="state">
            {JSON.stringify({ capacity, isDirty })}
          </output>
          <button
            type="button"
            onClick={() => form.reset({ capacity: { number: 1, unit: "" } })}
          >
            Clear unit
          </button>
          <button
            type="button"
            onClick={() => form.reset({ capacity: { number: 1, unit: "G" } })}
          >
            Refill
          </button>
        </Form>
      </IntlProvider>
    );
  }
  return render(<Harness />);
}
const state = (): { capacity: InputUnitValue; isDirty: boolean } =>
  JSON.parse(screen.getByTestId("state").textContent!);

describe("InputUnitField current unit display", () => {
  it.each(["G", "B", "K", "M", "T"])(
    "displays unmatched %s without rewriting the value or candidates",
    async (unit) => {
      mount({ number: 1, unit });
      const trigger = screen.getByRole("combobox");
      expect(trigger.textContent).toBe(unit);
      expect(state()).toEqual({
        capacity: { number: 1, unit },
        isDirty: false,
      });
      fireEvent.keyDown(trigger, { key: "Enter" });
      const options = await screen.findAllByRole("option");
      expect(options.map((option) => option.textContent)).toEqual([
        "KB",
        "MB",
        "GB",
        "TB",
      ]);
      expect(
        options.some(
          (option) => option.getAttribute("aria-selected") === "true",
        ),
      ).toBe(false);
    },
  );

  it("renders the matched displayName, including React content", () => {
    mount(
      { number: 2, unit: "GB" },
      units.map((unit) => ({
        ...unit,
        displayName:
          unit.value === "GB" ? <strong>Gigabytes</strong> : unit.displayName,
      })),
    );
    expect(screen.getByRole("combobox").textContent).toBe("Gigabytes");
    expect(state().capacity).toEqual({ number: 2, unit: "GB" });
  });

  it("keeps the number when choosing a listed unit after an unmatched current unit", async () => {
    mount({ number: "1.5", unit: "G" });
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });
    fireEvent.click(await screen.findByRole("option", { name: "MB" }));
    expect(state()).toEqual({
      capacity: { number: "1.5", unit: "MB" },
      isDirty: true,
    });
    expect(screen.getByRole("combobox").textContent).toBe("MB");
  });

  it("shows an asynchronously refilled unmatched unit without marking the form dirty", async () => {
    mount({ number: 3, unit: "GB" });
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Refill" })),
    );
    expect(screen.getByRole("combobox").textContent).toBe("G");
    expect(state()).toEqual({
      capacity: { number: 1, unit: "G" },
      isDirty: false,
    });
  });

  it("preserves an explicitly empty unit instead of selecting a default", () => {
    mount({ number: 1, unit: "" });
    expect(screen.getByRole("combobox").textContent).toBe("");
    expect(state()).toEqual({
      capacity: { number: 1, unit: "" },
      isDirty: false,
    });
  });

  it("does not write the existing first-option display default into an undefined unit", () => {
    mount({ number: 1 });
    expect(screen.getByRole("combobox").textContent).toBe("KB");
    expect(state()).toEqual({ capacity: { number: 1 }, isDirty: false });
  });

  it("keeps an unmatched unit when editing the numeric input", () => {
    mount({ number: 1, unit: "G" });
    fireEvent.change(screen.getByTestId("field-input-unit-capacity"), {
      target: { value: "2" },
    });
    expect(state().capacity).toEqual({ number: "2", unit: "G" });
    expect(screen.getByRole("combobox").textContent).toBe("G");
  });

  it("keeps disabled options disabled", async () => {
    mount(
      { number: 1, unit: "G" },
      units.map((unit) => ({ ...unit, disabled: unit.value === "TB" })),
    );
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });
    const option = await screen.findByRole("option", { name: "TB" });
    expect(option.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(option);
    expect(state().capacity).toEqual({ number: 1, unit: "G" });
  });

  it("keeps the portal and controlled empty value after selecting and resetting", async () => {
    const { container } = mount({ number: 1, unit: "" });
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });
    const listbox = await screen.findByRole("listbox");
    expect(document.body.contains(listbox)).toBe(true);
    expect(container.contains(listbox)).toBe(false);
    fireEvent.click(await screen.findByRole("option", { name: "MB" }));
    expect(state().capacity.unit).toBe("MB");
    fireEvent.click(screen.getByRole("button", { name: "Clear unit" }));
    expect(screen.getByRole("combobox").textContent).toBe("");
    expect(state()).toEqual({
      capacity: { number: 1, unit: "" },
      isDirty: false,
    });
  });
});
