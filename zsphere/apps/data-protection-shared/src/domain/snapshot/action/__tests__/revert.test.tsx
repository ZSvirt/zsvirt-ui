import type * as ApolloClient from "@apollo/client";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { ShareType, SnapshotType } from "@zstack/zsphere-types";
import type {
  VmInstance,
  VmNicConflict,
  ZSVVolumeSnapshotGroupTreeRef,
} from "@zstack/zsphere-types/graphql";
import type { DocumentNode } from "graphql";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SnapshotContext } from "../../hooks";
import type {
  SnapshotGroupDetail,
  SnapshotGroupTreeViewNode,
} from "../../types";
import RevertAction from "../revert";
import type { SnapshotRevertFormValues } from "../schema";

interface RecoveryActionOptions {
  mutation: DocumentNode;
  payload: {
    uuid?: string;
    uuids?: string[];
    vmUuid?: string;
    type: SnapshotType;
    isStartVm: boolean;
    isStopVm?: boolean;
    withMemory: boolean;
  };
  onFinish: () => void;
}

interface DialogMockProps {
  visible: boolean;
  setVisible: (visible: boolean) => void;
  title: string;
  children?: ReactNode;
  footer?: ReactNode;
  needResetFields?: boolean;
  form: {
    validateFields: () => Promise<SnapshotRevertFormValues>;
    resetFields?: () => void;
  };
  onOk: (values: SnapshotRevertFormValues) => void | Promise<void>;
}

interface SelectTableMockProps {
  dataSource: Array<{ key: string }>;
  selectedRowKeys: string[];
  setSelectedRowKeys: (keys: string[]) => void;
}

const mocks = vi.hoisted(() => ({
  doAction: vi.fn<(options: RecoveryActionOptions) => void>(),
  getConflictData: vi.fn(),
  getSnapshotGroupTree: vi.fn(),
  defaultDialogConfirm: vi.fn(),
  defaultDialogReset: vi.fn(),
  setVisible: vi.fn(),
  refetch: vi.fn(),
  setSelectedList: vi.fn(),
  conflicts: [] as VmNicConflict[],
}));

vi.mock("@apollo/client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApolloClient>();
  return {
    ...actual,
    useLazyQuery: (query: DocumentNode) =>
      query.loc?.source.body.includes("checkMemorySnapshotGroupConflict")
        ? [
            mocks.getConflictData,
            {
              data: {
                checkMemorySnapshotGroupConflict: {
                  vmNicConflict: mocks.conflicts,
                },
              },
            },
          ]
        : [mocks.getSnapshotGroupTree, {}],
  };
});

vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: () => mocks.doAction,
}));

vi.mock("@zstack/zsphere-components", () => ({
  Spin: () => <span>loading</span>,
  Table: ({ dataSource }: { dataSource: VmNicConflict[] }) => (
    <pre>{JSON.stringify(dataSource)}</pre>
  ),
  ZSVForm: {
    Card: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  },
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: ({
    visible,
    setVisible,
    title,
    children,
    footer,
    form,
    onOk,
    needResetFields = true,
  }: DialogMockProps) => {
    // Match the real default footer: a resolved onOk closes and resets the dialog.
    const confirm = async () => {
      mocks.defaultDialogConfirm();
      let values: SnapshotRevertFormValues;
      try {
        values = await form.validateFields();
      } catch {
        return;
      }
      await onOk(values);
      if (needResetFields) {
        mocks.defaultDialogReset();
        form.resetFields?.();
      }
      setVisible(false);
    };

    return visible ? (
      <section role="dialog" aria-label={title}>
        {children}
        {footer === null
          ? null
          : (footer ?? (
              <button type="button" onClick={confirm}>
                ok
              </button>
            ))}
      </section>
    ) : null;
  },
  DialogBase: ({
    visible,
    title,
    children,
    footer,
  }: Omit<DialogMockProps, "form" | "onOk">) =>
    visible ? (
      <section role="dialog" aria-label={title}>
        {children}
        {footer}
      </section>
    ) : null,
  DialogSelectedResource: () => null,
}));

vi.mock("react-intl", () => {
  const intl = {
    formatMessage: ({ id }: { id: string }) => id,
  };
  return { useIntl: () => intl };
});

vi.mock("../../components/select-table/index", () => ({
  default: ({
    dataSource,
    selectedRowKeys,
    setSelectedRowKeys,
  }: SelectTableMockProps) => (
    <div>
      {dataSource.map(({ key }) => (
        <label key={key}>
          <input
            type="checkbox"
            checked={selectedRowKeys.includes(key)}
            onChange={(event) =>
              setSelectedRowKeys(
                event.target.checked
                  ? [...selectedRowKeys, key]
                  : selectedRowKeys.filter((selected) => selected !== key),
              )
            }
          />
          {key}
        </label>
      ))}
      <button
        type="button"
        onClick={() =>
          setSelectedRowKeys([...selectedRowKeys, "snapshot-deleted"])
        }
      >
        select stale snapshot
      </button>
    </div>
  ),
}));

const liveSnapshotRef: ZSVVolumeSnapshotGroupTreeRef = {
  volumeUuid: "volume-1",
  volumeName: "data-disk",
  volumeType: "Data",
  volumeSnapshotUuid: "snapshot-live",
  snapshotDeleted: false,
  snapshot: { uuid: "snapshot-live" },
};

const deletedSnapshotRef: ZSVVolumeSnapshotGroupTreeRef = {
  volumeUuid: "volume-2",
  volumeType: "Data",
  volumeSnapshotUuid: "snapshot-deleted",
  snapshotDeleted: true,
};

const vmInstance: VmInstance = {
  uuid: "vm-1",
  name: "vm-1",
  allVolumes: [],
  attachedShareableVolumeUuidList: [],
  eip: [],
  keyProviderEncryptionTypes: [],
  shareType: ShareType.None,
  sshKeyPairNum: 0,
  sshKeyPairs: [],
  tag: [],
  tpmList: [],
  vmCdRoms: [],
  vmNics: [],
};

const renderRevertAction = ({
  incomplete = false,
  withMemory = false,
} = {}) => {
  const snapshotGroup: SnapshotGroupDetail = {
    uuid: "group-1",
    // The current tree, not this stale detail field, determines completeness.
    incomplete: false,
    snapshotType: SnapshotType.Group,
    vmInstanceUuid: vmInstance.uuid,
    vmInstance,
    volumeSnapshotRefs: withMemory
      ? [{ volumeType: "Memory", volumeSnapshotUuid: "memory-snapshot" }]
      : [],
  };
  const treeNode: SnapshotGroupTreeViewNode = {
    key: snapshotGroup.uuid,
    uuid: snapshotGroup.uuid,
    title: snapshotGroup.uuid,
    parentUuid: "-1",
    current: true,
    incomplete,
    snapshotType: "Group",
    resourceType: "snapshot",
    snapshotGroupTreeRefs: [liveSnapshotRef, deletedSnapshotRef],
    group: { uuid: snapshotGroup.uuid },
    attr: {},
    children: [],
  };

  const Harness = () => {
    const [visible, setVisible] = useState(true);
    const context = useMemo(
      () => ({
        store: { snapshotGroupTreeNode: treeNode },
        setStore: () => {},
      }),
      [],
    );
    const handleVisibleChange = useCallback((nextVisible: boolean) => {
      mocks.setVisible(nextVisible);
      setVisible(nextVisible);
    }, []);

    return (
      <SnapshotContext.Provider value={context}>
        <RevertAction
          visible={visible}
          setVisible={handleVisibleChange}
          selectedList={[snapshotGroup]}
          setSelectedList={mocks.setSelectedList}
          refetch={mocks.refetch}
          view="sub.vm"
          position="toolbar"
        />
        <button type="button" onClick={() => setVisible(true)}>
          reopen recovery
        </button>
      </SnapshotContext.Provider>
    );
  };

  return render(<Harness />);
};

const recoveryDialog = () =>
  screen.getByRole("dialog", { name: "snapshot.revert.vm.confirm.title" });

const submitRecovery = async (clickCount = 1) => {
  const confirmButton = within(recoveryDialog()).getByRole("button", {
    name: "ok",
  });
  await act(async () => {
    for (let click = 0; click < clickCount; click += 1) {
      fireEvent.click(confirmButton);
    }
  });
};

const expectRecoveryStillOpen = () => {
  expect(recoveryDialog()).toBeTruthy();
  expect(mocks.setVisible).not.toHaveBeenCalled();
  expect(mocks.defaultDialogConfirm).not.toHaveBeenCalled();
  expect(mocks.defaultDialogReset).not.toHaveBeenCalled();
};

describe("snapshot recovery with the real RHF form", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.conflicts = [];
    mocks.getConflictData.mockResolvedValue({});
    mocks.getSnapshotGroupTree.mockResolvedValue({});
  });

  afterEach(cleanup);

  it("forces an incomplete group into custom recovery using current tree integrity", () => {
    renderRevertAction({ incomplete: true });

    const wholeMachine = screen.getByRole("radio", {
      name: "complete.machine.recovery",
    });
    const custom = screen.getByRole("radio", { name: "custom.recovery" });
    expect(wholeMachine.hasAttribute("disabled")).toBe(true);
    expect(custom.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(wholeMachine);
    expect(custom.getAttribute("aria-checked")).toBe("true");
    expect(
      screen.getByRole("checkbox", { name: "snapshot-live" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("checkbox", { name: "snapshot-deleted" }),
    ).toBeNull();
    expect(mocks.doAction).not.toHaveBeenCalled();
  });

  it("shows an RHF field error for empty custom recovery without submitting or closing", async () => {
    renderRevertAction({ incomplete: true });
    await submitRecovery();

    expect(
      await screen.findByText(
        "virtualization.snapshot.recovery.selection.required",
      ),
    ).toBeTruthy();
    expect(mocks.doAction).not.toHaveBeenCalled();
    expectRecoveryStillOpen();
  });

  it("rejects a mixed live and stale selection without losing the selected live snapshot", async () => {
    renderRevertAction({ incomplete: true });
    fireEvent.click(screen.getByRole("checkbox", { name: "snapshot-live" }));
    fireEvent.click(
      screen.getByRole("button", { name: "select stale snapshot" }),
    );
    await submitRecovery();

    expect(
      await screen.findByText(
        "virtualization.snapshot.recovery.selection.invalid",
      ),
    ).toBeTruthy();
    expect(
      (
        screen.getByRole("checkbox", {
          name: "snapshot-live",
        }) as HTMLInputElement
      ).checked,
    ).toBe(true);
    expect(mocks.doAction).not.toHaveBeenCalled();
    expectRecoveryStillOpen();
  });

  it("dispatches once for repeated confirmation and closes immediately with snapshot UUIDs and RHF power setting", async () => {
    renderRevertAction();
    fireEvent.click(screen.getByRole("radio", { name: "custom.recovery" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "snapshot-live" }));
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "snapshot.revert.powerState.",
      }),
    );
    // Queue both RHF submissions before either asynchronous validation finishes.
    await submitRecovery(2);

    await waitFor(() => expect(mocks.doAction).toHaveBeenCalledTimes(1));
    const action = mocks.doAction.mock.calls[0][0];
    expect(action.payload).toEqual({
      uuids: ["snapshot-live"],
      vmUuid: "vm-1",
      type: SnapshotType.Single,
      isStartVm: true,
      isStopVm: true,
      withMemory: false,
    });
    expect(action.mutation.loc?.source.body).toContain(
      "zsvRevertVolumeFromSnapshot",
    );
    expect(mocks.setVisible).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mocks.defaultDialogConfirm).not.toHaveBeenCalled();
    expect(mocks.defaultDialogReset).not.toHaveBeenCalled();
    expect(mocks.refetch).not.toHaveBeenCalled();
    expect(mocks.setSelectedList).not.toHaveBeenCalled();

    act(() => action.onFinish());
    expect(mocks.doAction).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
    expect(mocks.setSelectedList).toHaveBeenCalledExactlyOnceWith([]);
    fireEvent.click(screen.getByRole("button", { name: "reopen recovery" }));
    expect(
      screen
        .getByRole("radio", { name: "complete.machine.recovery" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    expect(
      screen
        .getByRole("checkbox", {
          name: "snapshot.revert.powerState.",
        })
        .getAttribute("aria-checked"),
    ).toBe("false");
  });

  it("starts the VM after a memory restore without showing a power option", async () => {
    renderRevertAction({ withMemory: true });
    expect(
      screen.queryByRole("checkbox", { name: "snapshot.revert.powerState." }),
    ).toBeNull();

    await submitRecovery();

    await waitFor(() => expect(mocks.doAction).toHaveBeenCalledTimes(1));
    expect(mocks.doAction.mock.calls[0][0].payload).toEqual({
      uuid: "group-1",
      vmUuid: "vm-1",
      type: SnapshotType.Group,
      isStartVm: true,
      withMemory: true,
    });
  });

  it("keeps a disk-only restore powered off when the power option is cleared", async () => {
    renderRevertAction();
    const powerOption = screen.getByRole("checkbox", {
      name: "snapshot.revert.powerState.",
    });
    fireEvent.click(powerOption);
    fireEvent.click(powerOption);

    await submitRecovery();

    await waitFor(() => expect(mocks.doAction).toHaveBeenCalledTimes(1));
    expect(mocks.doAction.mock.calls[0][0].payload).toEqual({
      uuid: "group-1",
      vmUuid: "vm-1",
      type: SnapshotType.Group,
      isStartVm: false,
      withMemory: false,
    });
  });

  it("blocks both recovery methods and submission for an incomplete memory group", async () => {
    renderRevertAction({ incomplete: true, withMemory: true });

    expect(
      screen
        .getByRole("radio", { name: "complete.machine.recovery" })
        .hasAttribute("disabled"),
    ).toBe(true);
    expect(
      screen
        .getByRole("radio", { name: "custom.recovery" })
        .hasAttribute("disabled"),
    ).toBe(true);
    expect(
      within(recoveryDialog())
        .getByRole("button", { name: "ok" })
        .hasAttribute("disabled"),
    ).toBe(true);
    await submitRecovery();
    expect(mocks.doAction).not.toHaveBeenCalled();
    expectRecoveryStillOpen();
  });

  it("retains pending memory recovery through IP/MAC confirmation without parent auto-close/reset", async () => {
    mocks.conflicts = [
      {
        ip: "192.0.2.10",
        mac: "00:11:22:33:44:55",
        vmInstanceUuid: "other-vm",
        vmInstanceName: "other-vm",
        vmNicName: "nic-1",
      },
    ];
    renderRevertAction({ withMemory: true });
    await submitRecovery();

    const riskDialog = await screen.findByRole("dialog", {
      name: "snapshot.revert.ipmac.check.title",
    });
    expect(mocks.getConflictData).toHaveBeenCalledWith({
      variables: { uuid: "group-1" },
    });
    expect(within(riskDialog).getByText(/192\.0\.2\.10/)).toBeTruthy();
    expect(within(riskDialog).getByText(/00:11:22:33:44:55/)).toBeTruthy();
    const continueButton = within(riskDialog).getByRole("button", {
      name: "continue.recover",
    });
    expect(continueButton.hasAttribute("disabled")).toBe(true);
    expect(mocks.doAction).not.toHaveBeenCalled();
    expectRecoveryStillOpen();

    fireEvent.click(
      within(riskDialog).getByRole("checkbox", {
        name: "snapshot.revert.risk.confirm",
      }),
    );
    expect(continueButton.hasAttribute("disabled")).toBe(false);
    await act(async () => {
      fireEvent.click(continueButton);
      fireEvent.click(continueButton);
    });

    expect(mocks.doAction).toHaveBeenCalledTimes(1);
    const action = mocks.doAction.mock.calls[0][0];
    // Memory recovery must restart the VM after deferred confirmation.
    expect(action.payload).toEqual({
      uuid: "group-1",
      vmUuid: "vm-1",
      type: SnapshotType.Group,
      isStartVm: true,
      withMemory: true,
    });
    expect(action.mutation.loc?.source.body).toContain(
      "mutation revertVolumeFromSnapshot",
    );
    expect(
      screen.queryByRole("dialog", {
        name: "snapshot.revert.ipmac.check.title",
      }),
    ).toBeNull();
    expect(mocks.setVisible).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mocks.defaultDialogConfirm).not.toHaveBeenCalled();
    expect(mocks.defaultDialogReset).not.toHaveBeenCalled();
    expect(mocks.refetch).not.toHaveBeenCalled();

    act(() => action.onFinish());
    expect(mocks.doAction).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });
});
