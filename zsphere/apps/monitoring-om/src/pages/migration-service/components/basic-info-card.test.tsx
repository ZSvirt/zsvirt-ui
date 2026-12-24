import { render, screen } from "@testing-library/react";
import enUSMessages from "@zstack/i18n/zstack/zsv/locale/en-US.json";
import React from "react";
import { IntlProvider } from "react-intl";
import { describe, expect, it, vi } from "vitest";

import type { MigrationServiceInfo, VddkUploadStatus } from "../types";

vi.mock("@zstack/hooks", () => ({
  useTime: () => ({
    getServerTime: () => ({ format: () => "-" }),
  }),
}));

vi.mock("@zstack/zsphere-components", () => ({
  DraggableCard: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  List: ({
    list,
  }: {
    list: Array<{ label: React.ReactNode; value: React.ReactNode }>;
  }) => (
    <div>
      {list.map((item, index) => (
        <div key={index}>
          <span>{item.label}</span>
          <span>{item.value}</span>
        </div>
      ))}
    </div>
  ),
  Spin: () => null,
  State: ({ name }: { name: React.ReactNode }) => <span>{name}</span>,
}));

import BasicInfoCard from "./basic-info-card";

const createServiceInfo = (
  vddkUploaded: boolean | undefined,
): MigrationServiceInfo =>
  ({
    gatewayCount: 2,
    platformCount: 0,
    startTime: "",
    status: "Running",
    taskCount: 0,
    uuid: "migration-service",
    vddkUploaded,
    version: "10.1.124.10",
  }) satisfies MigrationServiceInfo;

const renderCard = (
  vddkUploaded?: boolean,
  uploadingVddk = false,
  loading = false,
  vddkUploadStatus?: VddkUploadStatus,
  vddkUploadFailed = false,
) =>
  render(
    <IntlProvider locale="en-US" messages={enUSMessages} onError={vi.fn()}>
      <BasicInfoCard
        serviceInfo={{ ...createServiceInfo(vddkUploaded), vddkUploadStatus }}
        onUploadVddk={vi.fn()}
        uploadingVddk={uploadingVddk}
        vddkUploadFailed={vddkUploadFailed}
        loading={loading}
      />
    </IntlProvider>,
  );

describe("BasicInfoCard", () => {
  it("separates the missing status from its inline upload action", () => {
    renderCard(false);

    const uploadButton = screen.getByRole("button", { name: "Go to Upload" });

    expect(screen.getByText("Not Uploaded")).toBeTruthy();
    const divider = screen.getByTestId("vddk-action-divider");
    expect(divider.style.width).toBe("1px");
    expect(divider.style.height).toBe("14px");
    expect(uploadButton.className).toContain("h-min");
    expect(uploadButton.className).not.toContain("h-8");
    expect(uploadButton.className).not.toContain("px-3");
  });

  it("renders the uploaded status without another upload action", () => {
    renderCard(true);

    expect(screen.getByText("Uploaded")).toBeTruthy();
    expect(screen.queryByTestId("vddk-action-divider")).toBeNull();
    expect(screen.queryByRole("button", { name: "Reupload" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Go to Upload" })).toBeNull();
  });

  it("does not render an action separator for an unknown VDDK status", () => {
    renderCard();

    expect(screen.getByText("VDDK status unavailable")).toBeTruthy();
    expect(screen.queryByTestId("vddk-action-divider")).toBeNull();
    expect(screen.queryByRole("button", { name: "Go to Upload" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reupload" })).toBeNull();
  });

  it("renders a local uploading overlay without inferring final success", () => {
    renderCard(false, true);

    expect(screen.getByText("Uploading")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Go to Upload" })).toBeNull();
  });

  it("renders a dash under the initial card loading overlay", () => {
    renderCard(undefined, false, true);

    expect(screen.getByText("VDDK").parentElement?.textContent).toBe("VDDK-");
    expect(screen.queryByText("VDDK status unavailable")).toBeNull();
  });

  it("keeps the cached VDDK status during a background refresh", () => {
    renderCard(true, false, true);

    expect(screen.getByText("Uploaded")).toBeTruthy();
    expect(screen.queryByText("Loading")).toBeNull();
  });

  it("shows a server-side upload even when an older VDDK package exists", () => {
    renderCard(true, false, false, "UPLOADING");
    expect(screen.getByText("Uploading")).toBeTruthy();
    expect(screen.queryByText("Uploaded")).toBeNull();
    expect(screen.queryByRole("button", { name: "Go to Upload" })).toBeNull();
  });

  it("shows a failed transfer while the server still reports uploading", () => {
    renderCard(false, false, false, "UPLOADING", true);
    expect(screen.getByText("Failed")).toBeTruthy();
    expect(screen.queryByText("Uploading")).toBeNull();
  });

  it("shows unavailable instead of using a stale uploaded boolean", () => {
    renderCard(true, false, false, "UNAVAILABLE");
    expect(screen.getByText("VDDK status unavailable")).toBeTruthy();
    expect(screen.queryByText("Uploaded")).toBeNull();
    expect(screen.queryByRole("button", { name: "Go to Upload" })).toBeNull();
  });

  it("allows uploading after a server not-uploaded result despite an older package boolean", () => {
    renderCard(true, false, false, "NOT_UPLOADED");
    expect(screen.getByText("Not Uploaded")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Go to Upload" })).toBeTruthy();
  });
});
