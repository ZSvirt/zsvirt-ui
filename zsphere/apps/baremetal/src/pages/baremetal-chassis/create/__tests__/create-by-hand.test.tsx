import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import Action from "../create-by-hand";

vi.mock("@apollo/client", () => ({
  gql: (strings: TemplateStringsArray) => strings,
  useQuery: () => ({ data: { clusterList: { list: [] } } }),
}));
vi.mock("@zstack/zsphere-components", () => ({
  ZSVForm: {
    Card: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  },
}));
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@zstack/zsphere-hooks", () => ({ useAction: () => vi.fn() }));
vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ id }: { id: string }) => id,
  }),
}));

afterEach(cleanup);

function openForm() {
  return render(
    <Action
      visible
      setVisible={vi.fn()}
      selectedList={[]}
      view="main"
      position="toolbar"
    />,
  );
}

function input(container: HTMLElement, name: string) {
  const field = container.querySelector<HTMLInputElement>(
    `input[name="${name}"]`,
  );
  if (!field) throw new Error(`Missing input ${name}`);
  return field;
}

describe("manual chassis form validation events", () => {
  it("does not introduce a required error on untouched name blur", async () => {
    const { container } = openForm();
    const name = input(container, "name");
    fireEvent.focus(name);
    fireEvent.blur(name);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(name.getAttribute("aria-invalid")).toBe("false");
    fireEvent.change(name, { target: { value: "invalid/name" } });
    await waitFor(() => expect(name.getAttribute("aria-invalid")).toBe("true"));
    fireEvent.change(name, { target: { value: "valid-name" } });
    await waitFor(() =>
      expect(name.getAttribute("aria-invalid")).toBe("false"),
    );
  });

  it.each([
    ["192.0.2.2", "192.0.2.1", "192.0.2.1", "bareMetalNode.field.end.ipmi.address.validator.range"],
    ["192.0.0.1", "192.0.2.0", "192.0.0.12", "bareMetalNode.field.end.ipmi.address.validator.count"],
  ])(
    "revalidates end when only start changes (%s)",
    async (start, end, corrected, error) => {
      const { container } = openForm();
      fireEvent.click(screen.getByRole("radio", { name: "ipmiAddressRange" }));
      const startField = input(container, "startIpmiAddress");
      const endField = input(container, "endIpmiAddress");
      fireEvent.change(startField, { target: { value: start } });
      fireEvent.blur(startField);
      fireEvent.change(endField, { target: { value: end } });
      fireEvent.blur(endField);
      await screen.findByText(error);
      fireEvent.change(startField, { target: { value: corrected } });
      fireEvent.blur(startField);
      await waitFor(() => expect(screen.queryByText(error)).toBeNull());
      expect(endField.value).toBe(end);
    },
  );
});
