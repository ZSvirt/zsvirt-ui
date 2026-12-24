import { cleanup, render, renderHook, screen } from "@testing-library/react";
import type { CandidateSharedBlock } from "@zstack/zsphere-types/graphql";
import React from "react";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import useColumnConfig from "./useColumnConfig";

vi.mock("@zstack/zsphere-engine/src/lun-device", () => ({
  useColumnConfig: () => ({
    list: [],
    viewMap: { select: ["wwid", "size", "vendor"] },
  }),
}));
vi.mock("@zstack/zsphere-utils", () => ({ formatStorage: String }));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <IntlProvider locale="zh-CN" messages={{}}>
    {children}
  </IntlProvider>
);
const candidate: CandidateSharedBlock = {
  uuid: "scanned-wwid",
  name: "scanned-wwid",
  wwid: "scanned-wwid",
  managementStatus: "managed",
  managedLunUuid: "platform-lun-uuid",
};

afterEach(cleanup);

describe("SAN candidate identity columns", () => {
  it("adds the managed UUID without replacing existing LUN columns", () => {
    const { result } = renderHook(() => useColumnConfig(true), { wrapper });
    expect(result.current.viewMap.select).toEqual([
      "managedLunUuid",
      "wwid",
      "size",
      "vendor",
    ]);
    const column = result.current.list.find(
      ({ key }) => key === "managedLunUuid",
    );
    render(<>{column?.render?.(candidate, candidate, 0) as React.ReactNode}</>);
    expect(screen.getByText("platform-lun-uuid")).toBeTruthy();
    expect(screen.queryByText("scanned-wwid")).toBeNull();
  });

  it("does not expose a platform identity column for unmanaged candidates", () => {
    const { result } = renderHook(() => useColumnConfig(false), { wrapper });
    expect(result.current.viewMap.select).toEqual(["wwid", "size", "vendor"]);
  });

  it("never falls back to the scan UUID when the managed UUID is absent", () => {
    const { result } = renderHook(() => useColumnConfig(true), { wrapper });
    const column = result.current.list.find(
      ({ key }) => key === "managedLunUuid",
    );
    render(
      <>
        {
          column?.render?.(
            { ...candidate, managedLunUuid: null },
            candidate,
            0,
          ) as React.ReactNode
        }
      </>,
    );
    expect(screen.queryByText("scanned-wwid")).toBeNull();
  });
});
