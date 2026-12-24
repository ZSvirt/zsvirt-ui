import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InstallationStepCard } from ".";
afterEach(cleanup);

describe("InstallationStepCard", () => {
  it("replaces actions with busy content", () => {
    render(
      <InstallationStepCard
        index={1}
        total={2}
        title="Upload package"
        description="Upload an installation package."
        status="error"
        busyContent={<span>Task is running</span>}
        counter="Step 1 of 2"
        primaryAction={{ label: "Upload", onClick: vi.fn() }}
      />,
    );

    expect(screen.getByText("Task is running")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Upload" })).toBeNull();
  });
});

