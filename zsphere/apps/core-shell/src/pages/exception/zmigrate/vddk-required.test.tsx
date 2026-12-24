import { fireEvent, render, screen } from "@testing-library/react";
import zsvZhCnMessages from "@zstack/i18n/zstack/zsv/locale/zh-CN.json";
import React from "react";
import { IntlProvider } from "react-intl";
import { describe, expect, it, vi } from "vitest";

interface EmptyMockProps {
  children?: React.ReactNode;
  description?: React.ReactNode;
  image?: React.ReactNode;
}

vi.mock("@zstack/icon", () => ({
  IconCloudUpload: () => null,
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  Empty: (props: EmptyMockProps) => {
    return (
      <div>
        {props.image}
        <div>{props.description}</div>
        {props.children}
      </div>
    );
  },
}));

import VddkRequired from "./vddk-required";

describe("VddkRequired", () => {
  it("guides users to the migration service while uploading", () => {
    const onGoToMigrationService = vi.fn();
    render(
      <IntlProvider locale="zh-CN" messages={zsvZhCnMessages} onError={vi.fn()}>
        <VddkRequired
          state="uploading"
          onRetry={vi.fn()}
          onGoToMigrationService={onGoToMigrationService}
        />
      </IntlProvider>,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: zsvZhCnMessages["zmigrate.access.go.migrationService"],
      }),
    );
    expect(onGoToMigrationService).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole("button", {
        name: zsvZhCnMessages["zmigrate.exception.retry"],
      }),
    ).toBeNull();
  });

  it("guides users to the migration service overview", () => {
    const onGoToMigrationService = vi.fn();
    render(
      <IntlProvider locale="zh-CN" messages={zsvZhCnMessages} onError={vi.fn()}>
        <VddkRequired
          state="missing"
          onRetry={vi.fn()}
          onGoToMigrationService={onGoToMigrationService}
        />
      </IntlProvider>,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: zsvZhCnMessages["zmigrate.access.go.migrationService"],
      }),
    );
    expect(onGoToMigrationService).toHaveBeenCalledTimes(1);
  });

  it("offers retry when the status query fails", () => {
    const onRetry = vi.fn();
    render(
      <IntlProvider locale="zh-CN" messages={zsvZhCnMessages} onError={vi.fn()}>
        <VddkRequired
          state="error"
          onRetry={onRetry}
          onGoToMigrationService={vi.fn()}
        />
      </IntlProvider>,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: zsvZhCnMessages["zmigrate.exception.retry"],
      }),
    );
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
