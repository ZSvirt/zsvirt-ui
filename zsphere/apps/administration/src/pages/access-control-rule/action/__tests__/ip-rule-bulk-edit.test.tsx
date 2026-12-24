import { zodResolver } from "@hookform/resolvers/zod";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import enUS from "@zstack/i18n/zstack/zsv/locale/en-US.json";
import { AccessControlRuleType } from "@zstack/zsphere-types";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { IntlProvider, useIntl } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import IpRuleBulkEdit from "../components/ip-rule-bulk-edit";
import {
  createAccessControlRuleSchema,
  InputType,
  type AccessControlRuleFormValues,
} from "../schema";

// Use the real Textarea, isolating only the unrelated tooltip portal.
vi.mock("@zstack/design", async (importOriginal) => ({
  Textarea: (await importOriginal<typeof import("@zstack/design")>()).Textarea,
  Tooltip: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

interface HarnessProps {
  onSubmit: (values: AccessControlRuleFormValues) => void;
}

function Harness({ onSubmit }: HarnessProps) {
  const intl = useIntl();
  const form = useForm<AccessControlRuleFormValues>({
    resolver: zodResolver(createAccessControlRuleSchema(intl)),
    mode: "onBlur",
    defaultValues: {
      name: "acl-test",
      description: "",
      controlStrategy: AccessControlRuleType.REJECT,
      inputType: InputType.InBulk,
      rule: [""],
    },
  });
  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <IpRuleBulkEdit form={form} />
      <button type="submit">Submit</button>
      <output data-testid="submitting">
        {String(form.formState.isSubmitting)}
      </output>
    </form>
  );
}

function mount() {
  const onSubmit = vi.fn();
  render(
    <IntlProvider locale="en-US" defaultLocale="zh-CN" messages={enUS}>
      <Harness onSubmit={onSubmit} />
    </IntlProvider>,
  );
  return onSubmit;
}

afterEach(cleanup);

describe("ACL bulk input regression", () => {
  it("keeps the IP count and 100-rule limit without a character counter or truncation", async () => {
    const onSubmit = mount();
    const input = screen.getByRole<HTMLTextAreaElement>("textbox");
    const value = Array.from(
      { length: 101 },
      (_, i) => `192.0.2.${i + 1}`,
    ).join(",");
    await act(async () => {
      fireEvent.change(input, { target: { value } });
      fireEvent.blur(input);
    });

    expect(input.value).toBe(value);
    expect(input.hasAttribute("maxlength")).toBe(false);
    expect(screen.queryByText(/\d+\/256/)).toBeNull();
    expect(screen.getByText("Input 101 IP addresses.")).toBeTruthy();
    expect(
      await screen.findByText(
        enUS["virtualization.accessControlRule.ip.rule.limit"],
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() =>
      expect(screen.getByTestId("submitting").textContent).toBe("false"),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("blocks empty comma tokens and submits only after correcting the raw input", async () => {
    const onSubmit = mount();
    const input = screen.getByRole<HTMLTextAreaElement>("textbox");
    const invalid = "192.0.2.1,,192.0.2.0/24,";
    await act(async () => {
      fireEvent.change(input, { target: { value: invalid } });
      fireEvent.blur(input);
    });
    expect(await screen.findByText("Invalid format.")).toBeTruthy();
    expect(input.value).toBe(invalid);
    expect(screen.getByText("Input 2 IP addresses.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() =>
      expect(screen.getByTestId("submitting").textContent).toBe("false"),
    );
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Invalid format.")).toBeTruthy();

    fireEvent.change(input, { target: { value: "192.0.2.1,192.0.2.0/24" } });
    await waitFor(() =>
      expect(screen.queryByText("Invalid format.")).toBeNull(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].rule).toEqual([
      "192.0.2.1",
      "192.0.2.0/24",
    ]);
  });
});
