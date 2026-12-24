import { gql, useLazyQuery } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Button,
  Checkbox,
  DialogFooter,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  RadioGroup,
  Text,
  toast,
} from "@zstack/design";
import { FieldStack, useDialogHookFormAdapter } from "@zstack/form";
import { Spin, Table, ZSVForm } from "@zstack/zsphere-components";
import {
  DialogBase,
  DialogForm,
  DialogSelectedResource,
} from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import { SnapshotType } from "@zstack/zsphere-types";
import type {
  CheckMemorySnapshotGroupConflictResult,
  RevertVolumeFromSnapshotPayload,
  VmInstance,
  VmNicConflict,
  VolumeSnapshot as IVolumeSnapshot,
  VolumeSnapshotGroupRef,
  ZSVVolumeSnapshotGroupTreeNode,
  ZSVRevertVolumeFromSnapshotPayload,
} from "@zstack/zsphere-types/graphql";
import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import SelectTable from "../components/select-table/index";
import {
  SnapshotContext,
  ZSV_VOLUME_SNAPSHOT_GROUP_TREE_QUERY,
} from "../hooks";
import type {
  SnapshotGroupTreeQueryData,
  SnapshotGroupTreeQueryVariables,
} from "../hooks";
import type { SnapshotGroupDetail } from "../types";
import {
  buildCustomRecoverySnapshotRefs,
  getSelectedCustomRecoverySnapshotUuids,
} from "../utils";
import {
  createSnapshotRevertSchema,
  type SnapshotRevertFormValues,
} from "./schema";

import style from "./style.module.less";

const FormCheckbox = React.forwardRef<
  HTMLButtonElement,
  {
    checked?: boolean;
    onChange?: (checked: boolean) => void;
    label?: React.ReactNode;
    disabled?: boolean;
    className?: string;
  }
>(({ checked, onChange, label, ...rest }, ref) => {
  const id = React.useId();
  return (
    <div className="flex items-center">
      <Checkbox
        ref={ref}
        id={id}
        checked={checked}
        onCheckedChange={(val) => onChange?.(val === true)}
        {...rest}
      />
      {label && (
        <label
          htmlFor={id}
          className="cursor-pointer pl-2 text-sm !text-neutral-700"
        >
          {label}
        </label>
      )}
    </div>
  );
});

const { Card } = ZSVForm;
export enum RecoveryMethod {
  CompleteMachineRecovery = "CompleteMachineRecovery",
  CustomRecovery = "CustomRecovery",
}

const revertVolumeFromSnapshot = gql`
  mutation revertVolumeFromSnapshot($input: RevertVolumeFromSnapshotInput!) {
    revertVolumeFromSnapshot(input: $input) {
      actionId
    }
  }
`;

const zsvRevertVolumeFromSnapshot = gql`
  mutation zsvRevertVolumeFromSnapshot(
    $input: ZSVRevertVolumeFromSnapshotInput!
  ) {
    zsvRevertVolumeFromSnapshot(input: $input) {
      actionId
    }
  }
`;

const CHECK_MEMORY_SNAPSHOT_GROUP_CONFLICT = gql`
  query checkMemorySnapshotGroupConflict($uuid: String!) {
    checkMemorySnapshotGroupConflict(uuid: $uuid) {
      vmNicConflict {
        ip
        mac
        vmInstanceUuid
        vmInstanceName
        vmNicName
      }
    }
  }
`;
type RecoveryFormValues = SnapshotRevertFormValues;

interface MemorySnapshotGroupConflictQueryData {
  checkMemorySnapshotGroupConflict: CheckMemorySnapshotGroupConflictResult;
}

interface MemorySnapshotGroupConflictQueryVariables {
  uuid: string;
}

interface RecoveryVolumeSnapshot extends IVolumeSnapshot {
  vmInstance?: VmInstance;
}

type SnapshotRecoveryResource = RecoveryVolumeSnapshot | SnapshotGroupDetail;
type RevertPayload =
  | RevertVolumeFromSnapshotPayload
  | ZSVRevertVolumeFromSnapshotPayload;

const initialValues: RecoveryFormValues = {
  recoverMethod: RecoveryMethod.CompleteMachineRecovery,
  recoveryStart: false,
} satisfies SnapshotRevertFormValues;

interface IProps extends IActionWrapperProps<SnapshotRecoveryResource> {}

interface IColumns {
  title: string;
  dataIndex: string;
  key: string;
  width?: number;
  render?: (value: string | number, record: IData) => React.ReactNode;
}

interface IData {
  key: string;
  driveOrder: number;
  volumeName?: string;
  location: string | number;
}

const isSnapshotGroup = (
  resource: SnapshotRecoveryResource | undefined,
): resource is SnapshotGroupDetail =>
  resource?.snapshotType === SnapshotType.Group &&
  "volumeSnapshotRefs" in resource;

const toTimestamp = (value?: string): number =>
  value ? new Date(value).valueOf() : Number.MAX_SAFE_INTEGER;

const toError = (error: unknown): Error =>
  error instanceof Error ? error : new Error(String(error));

const RevertAction: React.FC<IProps> = ({
  visible,
  setVisible,
  selectedList = [],
  setSelectedList,
  refetch,
}) => {
  const intl = useIntl();
  const { store } = useContext(SnapshotContext);
  const doAction = useAction();
  const recoverySubmittingRef = useRef(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);
  const [ipMacCheckVisible, setIpMacCheckVisible] = useState(false);
  const [pendingRecoveryValues, setPendingRecoveryValues] =
    useState<RecoveryFormValues>();
  const [pendingRecoverySnapshotUuids, setPendingRecoverySnapshotUuids] =
    useState<string[]>();

  const [reassignChecked, setReassignChecked] = useState(false);
  const [startVmChecked, setStartVmChecked] = useState(false);
  const formSchema = useMemo(() => createSnapshotRevertSchema(), []);
  const form = useForm<SnapshotRevertFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, initialValues);
  const recoverMethod = useWatch({
    control: form.control,
    name: "recoverMethod",
  });
  const current = selectedList[0];
  const recoveryGroup = isSnapshotGroup(current)
    ? current
    : current?.snapshotType === SnapshotType.Group
      ? current.group
      : undefined;
  const recoveryGroupUuid = recoveryGroup?.uuid;
  const contextSnapshotGroupTreeNode =
    store.snapshotGroupTreeNode?.uuid === recoveryGroupUuid
      ? store.snapshotGroupTreeNode
      : undefined;
  const recoveryGroupVmInstanceUuid =
    recoveryGroup?.vmInstance?.uuid ??
    recoveryGroup?.vmInstanceUuid ??
    current?.vmInstance?.uuid;
  const [getSnapshotGroupTree] = useLazyQuery<
    SnapshotGroupTreeQueryData,
    SnapshotGroupTreeQueryVariables
  >(ZSV_VOLUME_SNAPSHOT_GROUP_TREE_QUERY, {
    fetchPolicy: "no-cache",
  });
  const [groupTreeRequestError, setGroupTreeRequestError] = useState<Error>();
  const [querySnapshotGroupTreeNode, setQuerySnapshotGroupTreeNode] =
    useState<ZSVVolumeSnapshotGroupTreeNode>();
  const shouldQueryGroupTree =
    visible && Boolean(recoveryGroup) && !contextSnapshotGroupTreeNode;

  useEffect(() => {
    let active = true;
    setGroupTreeRequestError(undefined);
    setQuerySnapshotGroupTreeNode(undefined);

    if (
      !shouldQueryGroupTree ||
      !recoveryGroupVmInstanceUuid ||
      !recoveryGroupUuid
    ) {
      return () => {
        active = false;
      };
    }

    void getSnapshotGroupTree({
      variables: { vmInstanceUuid: recoveryGroupVmInstanceUuid },
    })
      .then((result) => {
        if (!active) {
          return;
        }
        if (result.error) {
          setGroupTreeRequestError(result.error);
          return;
        }
        const treeNode = result.data?.zsvVolumeSnapshotGroupTree.nodes.find(
          (node) => node.uuid === recoveryGroupUuid,
        );
        if (!treeNode) {
          setGroupTreeRequestError(
            new Error(`Snapshot group ${recoveryGroupUuid} was not returned`),
          );
          return;
        }
        setQuerySnapshotGroupTreeNode(treeNode);
      })
      .catch((error: unknown) => {
        if (active) {
          setGroupTreeRequestError(toError(error));
        }
      });

    return () => {
      active = false;
    };
  }, [
    getSnapshotGroupTree,
    recoveryGroupUuid,
    recoveryGroupVmInstanceUuid,
    shouldQueryGroupTree,
  ]);

  const groupTreeResolutionError =
    groupTreeRequestError ??
    (shouldQueryGroupTree && !recoveryGroupVmInstanceUuid
      ? new Error("The snapshot group has no VM UUID")
      : undefined);
  const isGroupTreeResolutionPending =
    shouldQueryGroupTree &&
    !querySnapshotGroupTreeNode &&
    !groupTreeResolutionError;
  const isIncomplete =
    contextSnapshotGroupTreeNode?.incomplete ??
    querySnapshotGroupTreeNode?.incomplete ??
    (isSnapshotGroup(recoveryGroup) && recoveryGroup.incomplete === true);
  const volumeSnapshotRefs = useMemo<VolumeSnapshotGroupRef[]>(
    () => recoveryGroup?.volumeSnapshotRefs ?? [],
    [recoveryGroup],
  );
  const snapshotGroupTreeRefs =
    contextSnapshotGroupTreeNode?.snapshotGroupTreeRefs ??
    querySnapshotGroupTreeNode?.refs ??
    (isSnapshotGroup(recoveryGroup)
      ? recoveryGroup.snapshotGroupTreeRefs
      : undefined);
  const customRecoverySnapshotRefs = useMemo(
    () =>
      snapshotGroupTreeRefs
        ? buildCustomRecoverySnapshotRefs(
            snapshotGroupTreeRefs,
            volumeSnapshotRefs,
          )
        : [],
    [snapshotGroupTreeRefs, volumeSnapshotRefs],
  );
  const withMemory = volumeSnapshotRefs.some(
    (ref) => ref.volumeType === "Memory",
  );
  const isIncompleteMemoryGroup = Boolean(isIncomplete && withMemory);

  const [getConflictData, { data: conflictData }] = useLazyQuery<
    MemorySnapshotGroupConflictQueryData,
    MemorySnapshotGroupConflictQueryVariables
  >(CHECK_MEMORY_SNAPSHOT_GROUP_CONFLICT, {
    fetchPolicy: "no-cache",
  });
  const checkIpMacConflict = useMemo(() => {
    return conflictData?.checkMemorySnapshotGroupConflict.vmNicConflict ?? [];
  }, [conflictData]);

  useEffect(() => {
    if (visible && recoveryGroup?.uuid && withMemory) {
      getConflictData({
        variables: { uuid: recoveryGroup.uuid },
      });
    }
  }, [visible, recoveryGroup?.uuid, withMemory, getConflictData]);

  const vmInstance = useMemo<VmInstance | undefined>(
    () => recoveryGroup?.vmInstance ?? current?.vmInstance,
    [current, recoveryGroup],
  );

  const volumeUuids = useMemo(
    () =>
      [...(vmInstance?.allVolumes ?? [])]
        .sort(
          (left, right) =>
            toTimestamp(left.lastAttachDate) -
            toTimestamp(right.lastAttachDate),
        )
        .map((volume) => volume.uuid),
    [vmInstance],
  );

  const _dataSource: IData[] = useMemo(() => {
    return [...customRecoverySnapshotRefs]
      .sort(
        (left, right) =>
          toTimestamp(left.volumeLastAttachDate) -
          toTimestamp(right.volumeLastAttachDate),
      )
      .map((item, index) => {
        const volumeIndex = item.volumeUuid
          ? volumeUuids.indexOf(item.volumeUuid)
          : -1;
        return {
          key: item.snapshotUuid,
          driveOrder: index + 1,
          volumeName: item.volumeName,
          location: volumeIndex === -1 ? "uninstalled" : volumeIndex + 1,
        };
      });
  }, [customRecoverySnapshotRefs, volumeUuids]);

  const vmSnapShotModalTitle = intl.formatMessage({
    id: "snapshot.revert.vm.confirm.title",
    defaultMessage: "Restore Virtual Machine",
  });

  const actionName = intl.formatMessage({
    id: "revert.vmSnapshot",
    defaultMessage: "Revert VM Snapshot",
  });

  const revertDescription = useMemo(() => {
    return intl.formatMessage({
      id: "recover.method.field.description",
      defaultMessage: "A full recovery restores both the VM data and disk sequence, which may attach the previously detached disks or detach existing disks. Proceed with caution.",
    });
  }, [intl]);

  useEffect(() => {
    recoverySubmittingRef.current = false;
    setSelectedRowKeys([]);
    setPendingRecoveryValues(undefined);
    setPendingRecoverySnapshotUuids(undefined);
    setReassignChecked(false);
    setStartVmChecked(false);
    form.reset({
      ...initialValues,
      recoverMethod:
        visible && isIncomplete
          ? RecoveryMethod.CustomRecovery
          : RecoveryMethod.CompleteMachineRecovery,
    });
  }, [current?.uuid, form, isIncomplete, visible]);

  const handleRecoveryMethodChange = (value: string) => {
    if (
      value !== RecoveryMethod.CompleteMachineRecovery &&
      value !== RecoveryMethod.CustomRecovery
    ) {
      return;
    }
    if (isIncomplete && value === RecoveryMethod.CompleteMachineRecovery) {
      return;
    }

    form.setValue("recoverMethod", value, { shouldDirty: true });
    if (value !== RecoveryMethod.CustomRecovery) {
      form.clearErrors("customRecovery");
    }
  };

  const validateCustomRecoverySelection = (): string[] | undefined => {
    try {
      const selectedSnapshotUuids = getSelectedCustomRecoverySnapshotUuids(
        selectedRowKeys,
        customRecoverySnapshotRefs,
      );
      form.clearErrors("customRecovery");
      return selectedSnapshotUuids;
    } catch {
      const recoverableSnapshotUuids = new Set(
        customRecoverySnapshotRefs.map((ref) => ref.snapshotUuid),
      );
      const containsStaleSelection = selectedRowKeys.some(
        (uuid) => !recoverableSnapshotUuids.has(uuid),
      );
      const message = containsStaleSelection
        ? intl.formatMessage({
            id: "virtualization.snapshot.recovery.selection.invalid",
            defaultMessage: "所选硬盘对应的快照已不可用于恢复，请重新选择。",
          })
        : intl.formatMessage({
            id: "virtualization.snapshot.recovery.selection.required",
            defaultMessage: "请至少选择一个用于恢复的硬盘快照。",
          });
      form.setError("customRecovery", { type: "validate", message });
      return undefined;
    }
  };

  const handleSelectedRowKeysChange = (keys: string[]) => {
    setSelectedRowKeys(keys);
    form.setValue("customRecovery", keys, { shouldDirty: true });
    form.clearErrors("customRecovery");
  };

  const handleOk = (values: RecoveryFormValues) => {
    if (isIncompleteMemoryGroup) {
      return;
    }

    const safeValues = isIncomplete
      ? { ...values, recoverMethod: RecoveryMethod.CustomRecovery }
      : values;
    const recoveryMethod = isIncomplete
      ? RecoveryMethod.CustomRecovery
      : values.recoverMethod;
    const selectedLiveSnapshotUuids =
      recoveryGroup && recoveryMethod === RecoveryMethod.CustomRecovery
        ? validateCustomRecoverySelection()
        : undefined;
    if (
      recoveryGroup &&
      recoveryMethod === RecoveryMethod.CustomRecovery &&
      !selectedLiveSnapshotUuids
    ) {
      return;
    }
    if (!withMemory) {
      onOk(safeValues, selectedLiveSnapshotUuids);
      return;
    }

    if (checkIpMacConflict.length > 0) {
      setPendingRecoveryValues(safeValues);
      setPendingRecoverySnapshotUuids(selectedLiveSnapshotUuids);
      setIpMacCheckVisible(true);
    } else {
      onOk(safeValues, selectedLiveSnapshotUuids);
    }
  };
  const onOk = async (
    values: RecoveryFormValues,
    validatedSnapshotUuids?: string[],
  ) => {
    if (isIncompleteMemoryGroup || recoverySubmittingRef.current) {
      return;
    }

    if (!current) {
      throw new Error("A snapshot must be selected before recovery");
    }

    const recoveryMethod = isIncomplete
      ? RecoveryMethod.CustomRecovery
      : values.recoverMethod;
    let payload: RevertPayload;
    //快照组情况
    if (recoveryGroup) {
      //自定义恢复
      if (recoveryMethod === RecoveryMethod.CustomRecovery) {
        const selectedLiveSnapshotUuids =
          validatedSnapshotUuids ?? validateCustomRecoverySelection();
        if (!selectedLiveSnapshotUuids) {
          return;
        }
        const recoveryVmInstanceUuid =
          vmInstance?.uuid ?? recoveryGroupVmInstanceUuid;
        if (!recoveryVmInstanceUuid) {
          throw new Error("The snapshot group has no VM UUID");
        }
        payload = {
          uuids: selectedLiveSnapshotUuids,
          type: SnapshotType.Single,
          vmUuid: recoveryVmInstanceUuid,
          isStartVm: withMemory || (values.recoveryStart ?? true),
          isStopVm: true,
          withMemory,
        };
      } else {
        payload = {
          uuid: recoveryGroup.uuid,
          vmUuid: vmInstance?.uuid,
          isStartVm: withMemory || (values.recoveryStart ?? true),
          type: SnapshotType.Group,
          withMemory,
        };
      }
    } else {
      // 被动生成单品的情况
      const currentSnapshot = "volume" in current ? current : undefined;
      payload = {
        uuid: current.uuid,
        type: SnapshotType.Single,
        vmUuid:
          current.vmInstance?.uuid ?? currentSnapshot?.volume?.vmInstanceUuid,
        isStartVm: startVmChecked,
        withMemory,
      };
    }
    recoverySubmittingRef.current = true;
    setVisible(false);
    if (!recoveryGroup) {
      setSelectedList?.([]);
    }

    try {
      await doAction<RevertPayload>({
        mutation:
          recoveryMethod === RecoveryMethod.CustomRecovery
            ? zsvRevertVolumeFromSnapshot
            : revertVolumeFromSnapshot,
        payload,
        name: actionName,
        total: 1,
        type: "snapshotList",
        onFinish: () => {
          refetch?.();
          if (recoveryGroup) {
            setSelectedList?.([]);
          }
        },
      });
    } catch (error) {
      toast({
        title: intl.formatMessage({
          id: "common.operation.failed",
          defaultMessage: "Operation failed",
        }),
        description: error instanceof Error ? error.message : undefined,
        indicator: "error",
      });
    }
  };

  const revertSnapMassage = (
    <ReactMarkdown>
      {withMemory
        ? intl.formatMessage({
            id: "snapshot.modal.revert.warn.havememoryshot",
            defaultMessage: `1. Reverting a VM to the selected snapshot overwrites the existing data (including the VM memory state).

2. If the number of NICs or CD/DVD drives differs from the snapshot configuration, any removed NICs or CD/DVD drives after the snapshot creation will be attached, and any newly added ones after the snapshot creation will be removed.`,
          })
        : intl.formatMessage({
            id: "snapshot.modal.revert.warn.nomemoryshot",
            defaultMessage: "Reverting a VM to the selected snapshot automatically powers off the VM and overwrites the existing data.",
          })}
    </ReactMarkdown>
  );

  const onCancel = () => {
    setSelectedRowKeys([]);
    form.reset(initialValues);
    setPendingRecoveryValues(undefined);
    setPendingRecoverySnapshotUuids(undefined);
    setReassignChecked(false);
    setStartVmChecked(false);
  };

  const columns: IColumns[] = [
    {
      title: intl.formatMessage({ id: "hard.drive", defaultMessage: "Disk" }),
      dataIndex: "driveOrder",
      key: "driveOrder",
      width: 80,
    },
    {
      title: intl.formatMessage({
        id: "hard.drive.file",
        defaultMessage: "Disk File",
      }),
      dataIndex: "volumeName",
      key: "volumeName",
      width: 140,
      render: (value, _record) => {
        return <Text>{value === undefined ? "" : String(value)}</Text>;
      },
    },
    {
      title: intl.formatMessage({
        id: "hard.drive.current.location",
        defaultMessage: "Current Location",
      }),
      key: "location",
      dataIndex: "location",
      width: 120,
      render: (value, _record) => {
        return (
          <span>
            {value === "uninstalled"
              ? intl.formatMessage({
                  id: "disk.been.uninstalled",
                  defaultMessage: "The disk has been unloaded.",
                })
              : value}
          </span>
        );
      },
    },
  ];

  if (recoveryGroup && groupTreeResolutionError) {
    return (
      <DialogBase
        visible={visible}
        setVisible={setVisible}
        title={vmSnapShotModalTitle}
        footer={
          <Button variant="subtle" onClick={() => setVisible(false)}>
            {intl.formatMessage({ id: "cancel", defaultMessage: "Cancel" })}
          </Button>
        }
      >
        <div>{groupTreeResolutionError.message}</div>
      </DialogBase>
    );
  }

  if (recoveryGroup && isGroupTreeResolutionPending) {
    return (
      <DialogBase
        visible={visible}
        setVisible={setVisible}
        title={vmSnapShotModalTitle}
        footer={
          <Button variant="subtle" onClick={() => setVisible(false)}>
            {intl.formatMessage({ id: "cancel", defaultMessage: "Cancel" })}
          </Button>
        }
      >
        <div className="flex items-center justify-center py-8">
          <Spin spinning />
        </div>
      </DialogBase>
    );
  }

  if (!recoveryGroup) {
    return (
      <DialogBase
        visible={visible}
        setVisible={setVisible}
        title={intl.formatMessage({
          id: "snapshot.modal.title.action.confirm.recover.snapshot",
          defaultMessage: "Revert Snapshot?",
        })}
        footer={
          <>
            <Button variant="subtle" onClick={() => setVisible(false)}>
              {intl.formatMessage({ id: "cancel", defaultMessage: "Cancel" })}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                onOk({
                  recoverMethod: RecoveryMethod.CompleteMachineRecovery,
                  recoveryStart: startVmChecked,
                });
              }}
            >
              {intl.formatMessage({ id: "ok", defaultMessage: "OK" })}
            </Button>
          </>
        }
      >
        <div className="mb-4">{revertSnapMassage}</div>
        <DialogSelectedResource
          names={selectedList.map((r) => r.name ?? r.uuid)}
        />
        <div className="mt-4 flex items-center gap-2">
          <Checkbox
            checked={startVmChecked}
            onCheckedChange={(v) => setStartVmChecked(v === true)}
          />
          <label className="cursor-pointer text-sm">
            {intl.formatMessage({
              id: "revert.and.start.vm",
              defaultMessage: "Auto-Start VM Upon Reversion Completion",
            })}
          </label>
        </div>
      </DialogBase>
    );
  }
  const ipColumns: Array<{
    title: string;
    key: keyof VmNicConflict;
    width?: number;
    flex?: number;
    render: (row: VmNicConflict) => React.ReactNode;
  }> = [
    {
      title: intl.formatMessage({
        id: "ip.address",
        defaultMessage: "IP Address",
      }),
      key: "ip",
      width: 130,
      render: (row) => {
        return <Text>{row.ip || "-"}</Text>;
      },
    },
    {
      title: intl.formatMessage({
        id: "mac.address",
        defaultMessage: "MAC Address",
      }),
      key: "mac",
      width: 140,
      render: (row) => {
        return <Text>{row.mac || "-"}</Text>;
      },
    },
    {
      title: intl.formatMessage({
        id: "current.vm",
        defaultMessage: "Current VM",
      }),
      key: "vmInstanceName",
      width: 140,
      render: (row) => {
        return <Text>{row.vmInstanceName || "-"}</Text>;
      },
    },
    {
      title: intl.formatMessage({
        id: "current.nic",
        defaultMessage: "Current NIC",
      }),
      key: "vmNicName",
      flex: 1,
      render: (row) => {
        return <Text>{row.vmNicName || "-"}</Text>;
      },
    },
  ];
  const footer = (
    <DialogFooter className="gap-2">
      <Button
        variant="link"
        onClick={() => {
          setIpMacCheckVisible(false);
          setPendingRecoveryValues(undefined);
          setPendingRecoverySnapshotUuids(undefined);
          setReassignChecked(false);
        }}
      >
        {intl.formatMessage({ id: "cancel", defaultMessage: "Cancel" })}
      </Button>
      <Button
        variant="primary"
        disabled={!reassignChecked}
        onClick={() => {
          // 直接恢复
          setIpMacCheckVisible(false);
          if (pendingRecoveryValues) {
            onOk(pendingRecoveryValues, pendingRecoverySnapshotUuids);
          }
          setPendingRecoverySnapshotUuids(undefined);
          setReassignChecked(false);
        }}
      >
        {intl.formatMessage({
          id: "continue.recover",
          defaultMessage: "Continue",
        })}
      </Button>
    </DialogFooter>
  );
  return (
    <>
      <DialogForm
        visible={ipMacCheckVisible}
        setVisible={setIpMacCheckVisible}
        form={dialogForm}
        title={intl.formatMessage({
          id: "snapshot.revert.ipmac.check.title",
          defaultMessage: "Revert Snapshot: IP/MAC Address Conflicted",
        })}
        alertType="warning"
        alertMessage={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "snapshot.revert.ipmac.conflict.warning",
              defaultMessage: `The snapshot contains IP or MAC addresses that are currently in use by other VMs.

Resolve conflicts before reverting the snapshot. If you force revert, the platform will handle conflicts as follows:

· Conflicting IP addresses: Keeps the IP addresses from the snapshot and you need to manually modify these IP addresses after restoration.

· Conflicting MAC addresses: Keeps the MAC addresses from the snapshot but disables affected NICs after restoration.`,
            })}
          </ReactMarkdown>
        }
        footer={footer}
        onOk={() => {}}
        className={style.conflictShow}
      >
        <Card
          title={intl.formatMessage({
            id: "conflict.info",
            defaultMessage: "Conflict Information",
          })}
          className={style.formWrapper}
        >
          <Table
            dataSource={checkIpMacConflict}
            columns={ipColumns}
            className={style.table}
            pagination={false}
            scroll={{ y: 320, x: "max-content" }}
          />
          <div
            className="flex items-center"
            style={{
              marginLeft: "-12px",
            }}
          >
            <Checkbox
              checked={reassignChecked}
              onCheckedChange={(val) => setReassignChecked(val === true)}
              id="reassign-check"
            />
            <label
              htmlFor="reassign-check"
              className="cursor-pointer pl-2 text-sm"
              style={{ color: "#4A4C4F" }}
            >
              {intl.formatMessage({
                id: "snapshot.revert.risk.confirm",
                defaultMessage: "I acknowledge",
              })}
            </label>
          </div>
        </Card>
      </DialogForm>

      <DialogForm
        visible={visible}
        setVisible={setVisible}
        widthClassName="w-150"
        alertType="warning"
        className={style.revertModal}
        alertMessage={revertSnapMassage}
        title={vmSnapShotModalTitle}
        form={dialogForm}
        onOk={handleOk}
        onCancel={onCancel}
        needResetFields={false}
        footer={
          <>
            <Button
              variant="subtle"
              onClick={() => {
                onCancel();
                setVisible(false);
              }}
            >
              {intl.formatMessage({ id: "cancel", defaultMessage: "Cancel" })}
            </Button>
            <Button
              variant="primary"
              disabled={isIncompleteMemoryGroup || form.formState.isSubmitting}
              onClick={form.handleSubmit(handleOk)}
            >
              {intl.formatMessage({ id: "ok", defaultMessage: "OK" })}
            </Button>
          </>
        }
      >
        <Form {...form}>
          <FieldStack>
            <FormField
              control={form.control}
              name="recoverMethod"
              render={({ field }) => (
                <FormItem className="flex flex-row gap-2">
                  <FormLabel required className="mt-[5px] flex">
                    {intl.formatMessage({
                      id: "recover.method",
                      defaultMessage: "Recovery Method",
                    })}
                  </FormLabel>
                  <div className="flex flex-col">
                    <FormControl>
                      <RadioGroup
                        value={field.value}
                        onValueChange={handleRecoveryMethodChange}
                        options={[
                          {
                            value: RecoveryMethod.CompleteMachineRecovery,
                            label: intl.formatMessage({
                              id: "complete.machine.recovery",
                              defaultMessage: "Full Recovery",
                            }),
                            disabled: isIncomplete,
                          },
                          {
                            value: RecoveryMethod.CustomRecovery,
                            label: intl.formatMessage({
                              id: "custom.recovery",
                              defaultMessage: "Custom Recovery",
                            }),
                            disabled: withMemory,
                          },
                        ]}
                      />
                    </FormControl>
                    {!isIncomplete &&
                      recoverMethod ===
                        RecoveryMethod.CompleteMachineRecovery && (
                        <span className={style.recoverDescription}>
                          {revertDescription}
                        </span>
                      )}
                  </div>
                </FormItem>
              )}
            />
            {recoverMethod === RecoveryMethod.CustomRecovery && (
              <FormField
                control={form.control}
                name="customRecovery"
                render={() => (
                  <FormItem className="mt-[-8px] ml-[168px]">
                    <SelectTable
                      dataSource={_dataSource}
                      columns={columns}
                      setSelectedRowKeys={handleSelectedRowKeysChange}
                      selectedRowKeys={selectedRowKeys}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            {!withMemory ? (
              <FormField
                control={form.control}
                name="recoveryStart"
                render={({ field }) => (
                  <FormItem className="flex flex-row gap-2">
                    <FormLabel className="mt-[5px] flex">
                      {intl.formatMessage({
                        id: "snapshot.revert.powerState.",
                        defaultMessage: "Power Status",
                      })}
                    </FormLabel>
                    <FormControl>
                      <FormCheckbox
                        checked={field.value}
                        onChange={field.onChange}
                        label={intl.formatMessage({
                          id: "automatically.start.virtualmachine.after.recovery",
                          defaultMessage: "Power on after recovery",
                        })}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            ) : null}
          </FieldStack>
        </Form>
      </DialogForm>
    </>
  );
};

export default RevertAction;
