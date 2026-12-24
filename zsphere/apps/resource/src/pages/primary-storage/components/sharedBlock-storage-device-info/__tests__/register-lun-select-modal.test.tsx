import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import RegisterLunSelectModal from "../register-lun-select-modal";

interface SharedBlock {
  diskUuid: string;
  totalCapacity: number;
  vendor: string;
  source: string;
}

interface LunInfo {
  vgUuid: string;
  status: string;
  sharedBlocks: SharedBlock[];
}

const queryState = vi.hoisted(() => ({
  data: {
    getSharedBlockGroupLuns: {
      lunInfos: [] as LunInfo[],
      resetVgUuidRequiredUuids: [] as string[],
    },
  },
}));

vi.mock("@apollo/client", () => ({
  gql: (strings: TemplateStringsArray) => strings.join(""),
  useQuery: () => ({ data: queryState.data }),
}));

vi.mock("@zstack/design", () => ({
  Form: ({ children }: { children?: React.ReactNode }) => children,
  Text: ({ children }: { children?: React.ReactNode }) => children,
  Button: ({
    children,
    onClick,
    disabled,
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button type="button" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
}));

vi.mock("@zstack/form", () => ({
  FieldStack: ({ children }: { children?: React.ReactNode }) => children,
  SelectField: ({
    form,
    name,
    label,
    options,
  }: {
    form: UseFormReturn<{ lunInfoKey: string }>;
    name: "lunInfoKey";
    label: string;
    options: { label: string; value: string }[];
  }) => (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <select {...field} aria-label={label}>
          <option value="" />
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    />
  ),
}));

vi.mock("@zstack/zsphere-components", () => ({
  Alert: ({ message }: { message: React.ReactNode }) => <div>{message}</div>,
  Table: ({ dataSource }: { dataSource: SharedBlock[] }) => (
    <div>
      {dataSource.map((block) => (
        <span key={block.diskUuid}>{block.diskUuid}</span>
      ))}
    </div>
  ),
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogBase: ({
    visible,
    children,
    footer,
  }: {
    visible: boolean;
    children: React.ReactNode;
    footer: React.ReactNode;
  }) =>
    visible ? (
      <section>
        {children}
        {footer}
      </section>
    ) : null,
}));

vi.mock("@zstack/zsphere-utils", () => ({
  formatBytesToSize: (value: number) => String(value),
}));

vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ id }: { id: string }) => id,
  }),
}));

const createLunInfo = (
  vgUuid: string,
  diskUuids: string[],
  status = "Connected",
): LunInfo => ({
  vgUuid,
  status,
  sharedBlocks: diskUuids.map((diskUuid) => ({
    diskUuid,
    totalCapacity: 1024,
    vendor: "vendor",
    source: "source",
  })),
});

const integrityError =
  "primaryStorage.register.lun.integrity.error";

const selectVg = () =>
  screen.getByRole("combobox", { name: "VG" }) as HTMLSelectElement;

describe("register LUN select modal", () => {
  beforeEach(() => {
    queryState.data = {
      getSharedBlockGroupLuns: {
        lunInfos: [],
        resetVgUuidRequiredUuids: [],
      },
    };
  });

  afterEach(cleanup);

  it("distinguishes separate disk sets with the same VG UUID and preserves source", () => {
    const first = createLunInfo("vg-1", ["disk-1"]);
    const second = createLunInfo("vg-1", ["disk-2"]);
    queryState.data.getSharedBlockGroupLuns = {
      lunInfos: [first, second],
      resetVgUuidRequiredUuids: ["vg-1"],
    };
    const onOk = vi.fn();
    render(<RegisterLunSelectModal visible setVisible={vi.fn()} onOk={onOk} />);

    expect(selectVg().value).toBe(JSON.stringify(["vg-1", ["disk-1"]]));
    fireEvent.change(selectVg(), {
      target: { value: JSON.stringify(["vg-1", ["disk-2"]]) },
    });
    expect(screen.queryByText("disk-1")).toBeNull();
    expect(screen.getByText("disk-2")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "ok" }));
    expect(onOk).toHaveBeenCalledWith(second.sharedBlocks, "vg-1", true);
  });

  it("sorts disk UUIDs for the option key without changing the submitted block order", () => {
    const info = createLunInfo("vg-1", ["disk-2", "disk-1"]);
    queryState.data.getSharedBlockGroupLuns.lunInfos = [info];
    const onOk = vi.fn();
    render(<RegisterLunSelectModal visible setVisible={vi.fn()} onOk={onOk} />);

    expect(selectVg().value).toBe(
      JSON.stringify(["vg-1", ["disk-1", "disk-2"]]),
    );
    expect(info.sharedBlocks.map((block) => block.diskUuid)).toEqual([
      "disk-2",
      "disk-1",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "ok" }));
    expect(onOk).toHaveBeenCalledWith(info.sharedBlocks, "vg-1", false);
  });

  it("blocks incomplete LUNs and clears the error when a different disk set is selected", () => {
    const incomplete = createLunInfo("vg-1", ["disk-1"], "Disconnected");
    const complete = createLunInfo("vg-1", ["disk-2"]);
    queryState.data.getSharedBlockGroupLuns.lunInfos = [incomplete, complete];
    const onOk = vi.fn();
    render(<RegisterLunSelectModal visible setVisible={vi.fn()} onOk={onOk} />);

    fireEvent.click(screen.getByRole("button", { name: "ok" }));
    expect(onOk).not.toHaveBeenCalled();
    expect(screen.getByText(integrityError)).toBeTruthy();
    fireEvent.change(selectVg(), {
      target: { value: JSON.stringify(["vg-1", ["disk-2"]]) },
    });
    expect(screen.queryByText(integrityError)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "ok" }));
    expect(onOk).toHaveBeenCalledWith(complete.sharedBlocks, "vg-1", false);
  });

  it("initializes asynchronously loaded data and resets when the same VG has new disks", () => {
    const props = { setVisible: vi.fn(), onOk: vi.fn() };
    const { rerender } = render(<RegisterLunSelectModal {...props} visible />);
    expect(
      (screen.getByRole("button", { name: "ok" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    queryState.data = {
      getSharedBlockGroupLuns: {
        lunInfos: [createLunInfo("vg-1", ["disk-1"])],
        resetVgUuidRequiredUuids: [],
      },
    };
    rerender(<RegisterLunSelectModal {...props} visible />);
    expect(selectVg().value).toBe(JSON.stringify(["vg-1", ["disk-1"]]));

    const updated = createLunInfo("vg-1", ["disk-2"]);
    queryState.data = {
      getSharedBlockGroupLuns: {
        lunInfos: [updated],
        resetVgUuidRequiredUuids: ["vg-1"],
      },
    };
    rerender(<RegisterLunSelectModal {...props} visible />);
    expect(selectVg().value).toBe(JSON.stringify(["vg-1", ["disk-2"]]));
    fireEvent.click(screen.getByRole("button", { name: "ok" }));
    expect(props.onOk).toHaveBeenCalledWith(updated.sharedBlocks, "vg-1", true);
  });

  it("resets selection and integrity errors when closed and reopened", () => {
    const first = createLunInfo("vg-1", ["disk-1"]);
    const second = createLunInfo("vg-2", ["disk-2"], "Disconnected");
    queryState.data.getSharedBlockGroupLuns.lunInfos = [first, second];
    const props = { setVisible: vi.fn(), onOk: vi.fn() };
    const { rerender } = render(<RegisterLunSelectModal {...props} visible />);
    fireEvent.change(selectVg(), {
      target: { value: JSON.stringify(["vg-2", ["disk-2"]]) },
    });
    fireEvent.click(screen.getByRole("button", { name: "ok" }));
    expect(screen.getByText(integrityError)).toBeTruthy();

    rerender(<RegisterLunSelectModal {...props} visible={false} />);
    rerender(<RegisterLunSelectModal {...props} visible />);
    expect(selectVg().value).toBe(JSON.stringify(["vg-1", ["disk-1"]]));
    expect(screen.queryByText(integrityError)).toBeNull();
  });

  it("disables confirmation when the selected VG has no blocks", () => {
    queryState.data.getSharedBlockGroupLuns.lunInfos = [
      createLunInfo("vg-1", []),
    ];
    const onOk = vi.fn();
    render(<RegisterLunSelectModal visible setVisible={vi.fn()} onOk={onOk} />);

    const confirmButton = screen.getByRole("button", {
      name: "ok",
    }) as HTMLButtonElement;
    expect(confirmButton.disabled).toBe(true);
    fireEvent.click(confirmButton);
    expect(onOk).not.toHaveBeenCalled();
  });
});
