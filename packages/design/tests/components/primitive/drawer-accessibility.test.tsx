import { render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import * as DrawerModule from "../../../src/components/primitive/drawer";

const FallbackTitle = () => null;

describe("Drawer accessibility", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("registers its title with the same Radix dialog instance as Drawer content", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const DrawerTitle = DrawerModule.DrawerTitle ?? FallbackTitle;

    render(
      <DrawerModule.Drawer open setOpen={vi.fn()} aria-describedby={undefined}>
        <DrawerTitle>Accessible drawer title</DrawerTitle>
      </DrawerModule.Drawer>,
    );

    expect(DrawerModule.DrawerTitle).toBeDefined();
    expect(
      screen.getByRole("heading", { name: "Accessible drawer title" }),
    ).toBeInTheDocument();
    expect(
      errorSpy.mock.calls.some(([message]) =>
        String(message).includes("DialogContent` requires a `DialogTitle`"),
      ),
    ).toBe(false);
  });
});
