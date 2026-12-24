import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type * as Design from "@zstack/design";
import { useMemo, type ReactNode } from "react";
import { useFormContext, type UseFormReturn } from "react-hook-form";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SnapshotContext } from "../hooks";
import type { SnapshotGroupDetail, SnapshotGroupTreeViewNode } from "../types";
import RevertAction, { RecoveryMethod } from "./revert";
import type { SnapshotRevertFormValues } from "./schema";

const mocks = vi.hoisted(() => ({
  doAction: vi.fn(),
  getConflictData: vi.fn(),
  getSnapshotGroupTree: vi.fn(),
  useLazyQuery: vi.fn(),
  form: undefined as UseFormReturn<SnapshotRevertFormValues> | undefined,
}));

function FormStateProbe() {
  mocks.form = useFormContext<SnapshotRevertFormValues>();
  return null;
}

vi.mock("@apollo/client", () => ({
  gql: (strings: TemplateStringsArray) => ({
    source: { body: strings.join("") },
  }),
  useLazyQuery: mocks.useLazyQuery,
}));

vi.mock("@zstack/design", async (importOriginal) => {
  const actual = await importOriginal<typeof Design>();
  return {
    ...actual,
    Form: ({
      children,
      ...form
    }: UseFormReturn<SnapshotRevertFormValues> & { children?: ReactNode }) => (
      <actual.Form {...form}>
        <FormStateProbe />
        {children}
      </actual.Form>
    ),
    Button: ({
      children,
      onClick,
      disabled,
    }: {
      children?: ReactNode;
      onClick?: () => void;
      disabled?: boolean;
    }) => (
      <button type="button" disabled={disabled} onClick={onClick}>
        {children}
      </button>
    ),
    Checkbox: () => <input type="checkbox" />,
    DialogFooter: ({ children }: { children?: ReactNode }) => (
      <div>{children}</div>
    ),
    RadioGroup: ({
      options,
      value,
      onValueChange,
    }: {
      options: Array<{ value: string; label: ReactNode; disabled?: boolean }>;
      value: string;
      onValueChange: (value: string) => void;
    }) => (
      <div>
        {options.map((option) => (
          <button
            type="button"
            key={option.value}
            data-testid={`recovery-method-${option.value}`}
            disabled={option.disabled}
            role="radio"
            aria-checked={option.value === value}
            onClick={() => onValueChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    ),
    Text: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
  };
});

vi.mock("@zstack/zsphere-components", () => ({
  Spin: () => <span>loading</span>,
  Table: () => <div />,
  ZSVForm: {
    Card: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  },
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogBase: ({
    children,
    footer,
  }: {
    children?: ReactNode;
    footer?: ReactNode;
  }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
  DialogForm: ({
    visible,
    children,
    footer,
    onOk,
    form,
  }: {
    visible: boolean;
    children?: ReactNode;
    footer?: ReactNode;
    form: { validateFields: () => Promise<SnapshotRevertFormValues> };
    onOk: (values: SnapshotRevertFormValues) => void;
  }) =>
    visible ? (
      <div>
        {children}
        {footer ?? (
          <button
            type="button"
            data-testid="confirm-recovery"
            onClick={async () => onOk(await form.validateFields())}
          >
            confirm
          </button>
        )}
      </div>
    ) : null,
  DialogSelectedResource: () => <div />,
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: () => mocks.doAction,
}));

vi.mock("@zstack/zsphere-types", () => ({
  SnapshotType: {
    Group: "Group",
    Single: "Single",
  },
}));

vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ id }: { id: string }) => id,
  }),
}));

vi.mock("react-markdown", () => ({
  default: ({ children }: { children?: ReactNode }) => children ?? null,
}));

vi.mock("../components/select-table/index", () => ({
  default: ({
    dataSource,
    setSelectedRowKeys,
  }: {
    dataSource: Array<{ key: string }>;
    setSelectedRowKeys: (keys: string[]) => void;
  }) => (
    <div>
      {dataSource.map((item) => (
        <span key={item.key}>{item.key}</span>
      ))}
      <button
        type="button"
        data-testid="select-live-snapshots"
        onClick={() => setSelectedRowKeys(dataSource.map((item) => item.key))}
      >
        select
      </button>
      <button
        type="button"
        data-testid="select-stale-snapshot"
        onClick={() => setSelectedRowKeys(["snapshot-deleted"])}
      >
        select stale
      </button>
    </div>
  ),
}));

const liveSnapshotRef = {
  volumeUuid: "volume-1",
  volumeName: "data-1",
  volumeType: "Data",
  volumeSnapshotUuid: "snapshot-live",
  snapshotDeleted: false,
  snapshot: { uuid: "snapshot-live" },
};

const deletedSnapshotRef = {
  volumeUuid: "volume-2",
  volumeName: "data-2",
  volumeType: "Data",
  volumeSnapshotUuid: "snapshot-deleted",
  snapshotDeleted: true,
};

const createSnapshotGroup = (withMemory = false): SnapshotGroupDetail => ({
  uuid: "group-1",
  incomplete: false,
  snapshotType: "Group" as SnapshotGroupDetail["snapshotType"],
  vmInstanceUuid: "vm-1",
  volumeSnapshotRefs: withMemory
    ? [
        {
          volumeType: "Memory",
          volumeSnapshotUuid: "memory-snapshot",
        },
      ]
    : [],
});

const createGroupTreeNode = (
  incomplete: boolean,
): SnapshotGroupTreeViewNode => ({
  key: "group-1",
  uuid: "group-1",
  title: "group-1",
  parentUuid: "-1",
  current: true,
  incomplete,
  snapshotType: "Group",
  resourceType: "snapshot",
  snapshotGroupTreeRefs: [liveSnapshotRef, deletedSnapshotRef],
  group: { uuid: "group-1" },
  attr: {},
  children: [],
});

const SnapshotContextHarness = ({
  children,
  snapshotGroupTreeNode,
}: {
  children: ReactNode;
  snapshotGroupTreeNode?: SnapshotGroupTreeViewNode;
}) => {
  const value = useMemo(
    () => ({
      store: { snapshotGroupTreeNode },
      setStore: () => {},
    }),
    [snapshotGroupTreeNode],
  );

  return (
    <SnapshotContext.Provider value={value}>
      {children}
    </SnapshotContext.Provider>
  );
};

const renderRevertAction = (
  incomplete: boolean,
  withSnapshotGroupTreeNode = true,
  withMemory = false,
) => {
  const snapshotGroupTreeNode = withSnapshotGroupTreeNode
    ? createGroupTreeNode(incomplete)
    : undefined;
  return render(
    <SnapshotContextHarness snapshotGroupTreeNode={snapshotGroupTreeNode}>
      <RevertAction
        visible
        setVisible={() => {}}
        view="sub.vm"
        position="toolbar"
        selectedList={[createSnapshotGroup(withMemory)]}
      />
    </SnapshotContextHarness>,
  );
};

describe("incomplete snapshot group recovery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.form = undefined;
    mocks.getConflictData.mockResolvedValue({});
    mocks.useLazyQuery.mockImplementation(
      (query: { source?: { body?: string } }) =>
        query.source?.body?.includes("zsvVolumeSnapshotGroupTree")
          ? [mocks.getSnapshotGroupTree, {}]
          : [mocks.getConflictData, {}],
    );
  });

  afterEach(cleanup);

  it("keeps complete group recovery defaulted to whole-machine recovery", () => {
    renderRevertAction(false);

    expect(
      (
        screen.getByTestId(
          `recovery-method-${RecoveryMethod.CompleteMachineRecovery}`,
        ) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
    expect(mocks.form?.getValues()).toEqual(
      expect.objectContaining({
        recoverMethod: RecoveryMethod.CompleteMachineRecovery,
      }),
    );
  });

  it("disables only whole-machine recovery and submits selected live snapshots", async () => {
    renderRevertAction(true);

    expect(
      (
        screen.getByTestId(
          `recovery-method-${RecoveryMethod.CompleteMachineRecovery}`,
        ) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      (
        screen.getByTestId(
          `recovery-method-${RecoveryMethod.CustomRecovery}`,
        ) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
    expect(mocks.form?.getValues()).toEqual(
      expect.objectContaining({ recoverMethod: RecoveryMethod.CustomRecovery }),
    );
    expect(screen.getByText("snapshot-live")).toBeTruthy();
    expect(screen.queryByText("snapshot-deleted")).toBeNull();
    expect(screen.queryByRole("tooltip")).toBeNull();

    fireEvent.click(screen.getByTestId("select-live-snapshots"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "ok" }));
    });

    await waitFor(() =>
      expect(mocks.doAction).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({
            uuids: ["snapshot-live"],
            vmUuid: "vm-1",
            type: "Single",
          }),
        }),
      ),
    );
  });

  it("shows a form error instead of throwing for an empty custom recovery", async () => {
    renderRevertAction(true);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "ok" }));
    });

    expect(mocks.doAction).not.toHaveBeenCalled();
    expect(mocks.form?.getFieldState("customRecovery").error).toEqual(
      expect.objectContaining({
        type: "validate",
        message: "virtualization.snapshot.recovery.selection.required",
      }),
    );
    expect(
      screen.getByText("virtualization.snapshot.recovery.selection.required"),
    ).toBeTruthy();
  });

  it("blocks recovery when an incomplete snapshot group contains memory", () => {
    renderRevertAction(true, true, true);

    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(
      (
        screen.getByTestId(
          `recovery-method-${RecoveryMethod.CompleteMachineRecovery}`,
        ) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      (
        screen.getByTestId(
          `recovery-method-${RecoveryMethod.CustomRecovery}`,
        ) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    expect(
      (screen.getByRole("button", { name: "ok" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "ok" }));
    expect(mocks.doAction).not.toHaveBeenCalled();
  });

  it("rejects a snapshot that disappeared from the recoverable set", async () => {
    renderRevertAction(true);

    fireEvent.click(screen.getByTestId("select-stale-snapshot"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "ok" }));
    });

    expect(mocks.doAction).not.toHaveBeenCalled();
    expect(mocks.form?.getFieldState("customRecovery").error).toEqual(
      expect.objectContaining({
        type: "validate",
        message: "virtualization.snapshot.recovery.selection.invalid",
      }),
    );
    expect(
      screen.getByText(
        "virtualization.snapshot.recovery.selection.invalid",
      ),
    ).toBeTruthy();
  });

  it("loads current group-tree integrity before recovery when the action came from the global table", async () => {
    mocks.getSnapshotGroupTree.mockResolvedValue({
      data: {
        zsvVolumeSnapshotGroupTree: {
          rootUuids: ["group-1"],
          nodes: [
            {
              uuid: "group-1",
              current: true,
              incomplete: true,
              refs: [liveSnapshotRef, deletedSnapshotRef],
            },
          ],
        },
      },
    });
    renderRevertAction(true, false);

    const completeMachineRecovery = (await screen.findByTestId(
      `recovery-method-${RecoveryMethod.CompleteMachineRecovery}`,
    )) as HTMLButtonElement;
    expect(completeMachineRecovery.disabled).toBe(true);
    expect(mocks.form?.getValues("recoverMethod")).toBe(
      RecoveryMethod.CustomRecovery,
    );
    expect(mocks.getSnapshotGroupTree).toHaveBeenCalledWith({
      variables: { vmInstanceUuid: "vm-1" },
    });
  });
});
