import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import RuleListOverview from "../index";

const ruleListState = vi.hoisted(() => ({ mounts: 0 }));

vi.mock("@zstack/design", async () => {
  const React = await import("react");

  return {
    RadioGroup: ({
      onValueChange,
      options,
    }: {
      onValueChange?: (value: string) => void;
      options: Array<{ value: string; label: React.ReactNode }>;
    }) =>
      React.createElement(
        "div",
        null,
        options.map((option) =>
          React.createElement(
            "button",
            {
              key: option.value,
              onClick: () => onValueChange?.(option.value),
              type: "button",
            },
            option.label,
          ),
        ),
      ),
  };
});

vi.mock("@zstack/zsphere-hooks", () => ({
  useActionSubscribe: vi.fn(),
}));

vi.mock("@zstack/zsphere-types", () => ({
  Op: { eq: "eq" },
  SecurityGroupRuleType: {
    Egress: "Egress",
    Ingress: "Ingress",
  },
}));

vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ id }: { id: string }) => id,
  }),
}));

vi.mock("../list", async () => {
  const React = await import("react");

  return {
    default: ({ ruleType }: { ruleType: string }) => {
      const [mountId] = React.useState(() => ++ruleListState.mounts);

      return React.createElement("div", {
        "data-mount-id": mountId,
        "data-rule-type": ruleType,
        "data-testid": "rule-list",
      });
    },
  };
});

describe("security group rule direction", () => {
  beforeEach(() => {
    ruleListState.mounts = 0;
  });

  it("remounts the rule list when switching to egress", () => {
    render(
      <RuleListOverview
        detail={{ uuid: "security-group-1", rules: [] } as never}
      />,
    );

    const ingressMountId = screen
      .getByTestId("rule-list")
      .getAttribute("data-mount-id");

    fireEvent.click(screen.getByRole("button", { name: "egressRule" }));

    const egressRuleList = screen.getByTestId("rule-list");
    expect(egressRuleList.getAttribute("data-rule-type")).toBe("Egress");
    expect(egressRuleList.getAttribute("data-mount-id")).not.toBe(
      ingressMountId,
    );
  });
});
