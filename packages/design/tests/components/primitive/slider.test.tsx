import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Slider } from "../../../src/components/primitive/slider";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Slider accessibility", () => {
  it("labels the interactive thumb and retains keyboard adjustment", () => {
    const onValueChange = vi.fn();
    render(
      <Slider
        aria-label="Brightness"
        defaultValue={[50]}
        onValueChange={onValueChange}
      />,
    );
    const slider = screen.getByRole("slider", { name: "Brightness" });
    expect(slider).toHaveAttribute("aria-valuenow", "50");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(onValueChange).toHaveBeenCalledWith([51]);
  });

  it("supports an external label on the interactive thumb", () => {
    render(
      <>
        <span id="contrast-label">Contrast</span>
        <Slider aria-labelledby="contrast-label" defaultValue={[50]} />
      </>,
    );
    expect(screen.getByRole("slider", { name: "Contrast" })).toHaveAttribute(
      "aria-labelledby",
      "contrast-label",
    );
  });
});
