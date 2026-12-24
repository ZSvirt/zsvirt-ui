import { Button, Tooltip, Alert } from "@zstack/design";
import { Icon } from "@zstack/icon";
import {
  Empty,
  Spin,
  Action,
  Select,
  useAuth,
} from "@zstack/zsphere-components";
import { useSubscribeOrgTreeChange } from "@zstack/zsphere-hooks";
import type { IQuery } from "@zstack/zsphere-types";
import { VmInstanceState } from "@zstack/zsphere-types";
import type { VmInstance as IVM } from "@zstack/zsphere-types/graphql";
import { useControllableValue, useDebounceFn, useToggle } from "ahooks";
import { Input } from "antd";
import type { DirectoryTreeProps } from "antd/es/tree";
import type { ChangeEvent, FC } from "react";
import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";

import CreateSnapShot from "../action/create";
import DirectoryTree from "../components/tree/tree";
import { useActionConfig } from "../config";
import {
  SnapshotContext,
  transformSnapshotGroupVmList,
  useGetData,
} from "../hooks";
import type {
  DisplayLocationType,
  ISortBy,
  SnapshotGroupTreeViewNode,
  SnapshotTreeViewNode,
  SnapshotVmTreeViewNode,
} from "../types";
import { extractKeys, findSnapshotTreeNode } from "../utils";

import style from "./style.module.less";

interface IProps {
  onChange?: (item?: SnapshotTreeViewNode) => void;
  displayLocation?: DisplayLocationType;
  source?: IVM;
  isWarning?: boolean;
}

const isVmTreeNode = (
  node: SnapshotTreeViewNode,
): node is SnapshotVmTreeViewNode => node.resourceType === "vm";

const toError = (error: unknown): Error =>
  error instanceof Error ? error : new Error(String(error));

const SideList: FC<IProps> = ({
  onChange,
  displayLocation,
  source,
  isWarning = false,
}) => {
  const intl = useIntl();
  const { store } = useContext(SnapshotContext);
  const { list, viewMap } = useActionConfig();
  const { hasAuth } = useAuth();
  const canCreateSnapshot = hasAuth({
    authKey: "create.snapshot",
    resource: "snapshot",
    type: "action",
  });
  const [loading, setLoading] = useState(true);
  const [treeError, setTreeError] = useState<Error>();
  const controllableValueOptions = useMemo(() => ({ onChange }), [onChange]);
  const [, setSelectedItem] = useControllableValue<
    SnapshotTreeViewNode | undefined
  >(controllableValueOptions);
  const [createSnapShotVisable, setCreateSnapShotVisable] =
    useState<boolean>(false);
  const [searchInputValue, setSearchInputValue] = useState<string>("");
  const [searchValue, setSearchValue] = useState<string>("");
  const [sortBy, { toggle: toggleSortBy }] = useToggle<ISortBy, ISortBy>(
    "count",
    "size",
  );
  const [vmData, setVmData] = useState<SnapshotVmTreeViewNode[]>([]);
  const [detailSnapshotData, setDetailSnapshotData] = useState<
    SnapshotGroupTreeViewNode[]
  >([]);
  const [snapshotTreesByVm, setSnapshotTreesByVm] = useState<
    Record<string, SnapshotGroupTreeViewNode[]>
  >({});
  const [loadedKeys, setLoadedKeys] = useState<string[]>([]);
  const [selectedKeys, setSelectedKeys] = useState<string[]>(["-1"]);
  const [defaultExpandedKeys, setDefaultExpandedKeys] = useState<string[]>([]);
  const [additionalExpandedKeys, setAdditionalExpandedKeys] = useState<
    string[]
  >([]);
  const [selectedNodeKey, setSelectedNodeKey] = useState<string>();
  const [vmUuidToReload, setVmUuidToReload] = useState<string>();
  const snapshotTreesByVmRef = useRef(
    new Map<string, SnapshotGroupTreeViewNode[]>(),
  );
  const pendingSnapshotTreeLoadsRef = useRef(new Map<string, Promise<void>>());
  const selectedVmUuidRef = useRef<string>();
  const lastPublishedSelectedNodeRef = useRef<SnapshotTreeViewNode>();
  const vmListRequestVersionRef = useRef(0);
  const detailTreeRequestVersionRef = useRef(0);
  const snapshotTreeCacheVersionRef = useRef(0);
  const refreshRequestVersionRef = useRef(0);
  const sourceRef = useRef(source);
  sourceRef.current = source;

  const { getSnapshotTree, getVmList } = useGetData();
  const sourceUuid = source?.uuid;

  const variables: IQuery = useMemo(
    () => ({
      sortBy,
      conditions: [
        {
          key: "__search__",
          value: searchValue,
        },
      ],
    }),
    [sortBy, searchValue],
  );

  const clearSnapshotTreeCache = useCallback(() => {
    snapshotTreeCacheVersionRef.current += 1;
    snapshotTreesByVmRef.current.clear();
    pendingSnapshotTreeLoadsRef.current.clear();
    setSnapshotTreesByVm({});
    setLoadedKeys([]);
  }, []);

  const rememberSelectedVm = useCallback((node?: SnapshotTreeViewNode) => {
    if (!node) {
      selectedVmUuidRef.current = undefined;
      return;
    }

    selectedVmUuidRef.current = isVmTreeNode(node)
      ? node.uuid
      : node.vmInstanceUuid;
  }, []);

  const loadVmList = useCallback(
    async (
      queryVariables: IQuery,
    ): Promise<SnapshotVmTreeViewNode[] | undefined> => {
      const requestVersion = ++vmListRequestVersionRef.current;
      setLoading(true);
      setTreeError(undefined);
      try {
        const result = await getVmList({ variables: queryVariables });
        if (requestVersion !== vmListRequestVersionRef.current) {
          return undefined;
        }
        if (result.error) {
          throw result.error;
        }

        const snapshotGroupVmList = result.data?.zsvSnapshotGroupList?.list;
        if (!snapshotGroupVmList) {
          throw new Error("zsvSnapshotGroupList returned no data");
        }

        const nextVmData = transformSnapshotGroupVmList(
          snapshotGroupVmList,
          "monitor",
        );
        clearSnapshotTreeCache();
        setVmData(nextVmData);
        return nextVmData;
      } catch (error) {
        if (requestVersion === vmListRequestVersionRef.current) {
          setTreeError(toError(error));
        }
        return undefined;
      } finally {
        if (requestVersion === vmListRequestVersionRef.current) {
          setLoading(false);
        }
      }
    },
    [clearSnapshotTreeCache, getVmList],
  );

  const loadDetailSnapshotTree = useCallback(async (): Promise<void> => {
    const requestVersion = ++detailTreeRequestVersionRef.current;
    if (!sourceUuid) {
      setDetailSnapshotData([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setTreeError(undefined);
    try {
      const nextTree = await getSnapshotTree(sourceUuid, sourceRef.current);
      if (requestVersion === detailTreeRequestVersionRef.current) {
        setDetailSnapshotData(nextTree);
        setDefaultExpandedKeys(nextTree[0] ? extractKeys([nextTree[0]]) : []);
      }
    } catch (error) {
      if (requestVersion === detailTreeRequestVersionRef.current) {
        setTreeError(toError(error));
      }
    } finally {
      if (requestVersion === detailTreeRequestVersionRef.current) {
        setLoading(false);
      }
    }
  }, [getSnapshotTree, sourceUuid]);

  const handleSnapshotTreeLoadError = useCallback((error: unknown) => {
    setTreeError(toError(error));
  }, []);

  const loadVmSnapshotTree = useCallback(
    (vmNode: SnapshotVmTreeViewNode): Promise<void> => {
      const vmInstanceUuid = vmNode.uuid;
      if (snapshotTreesByVmRef.current.has(vmInstanceUuid)) {
        return Promise.resolve();
      }

      const pendingRequest =
        pendingSnapshotTreeLoadsRef.current.get(vmInstanceUuid);
      if (pendingRequest) {
        return pendingRequest;
      }

      setTreeError(undefined);
      const cacheVersion = snapshotTreeCacheVersionRef.current;
      const request = getSnapshotTree(vmInstanceUuid, vmNode.vmInstance)
        .then((nextTree) => {
          if (cacheVersion !== snapshotTreeCacheVersionRef.current) {
            return;
          }
          snapshotTreesByVmRef.current.set(vmInstanceUuid, nextTree);
          setSnapshotTreesByVm((previous) => ({
            ...previous,
            [vmInstanceUuid]: nextTree,
          }));
          setLoadedKeys((previous) =>
            previous.includes(vmInstanceUuid)
              ? previous
              : [...previous, vmInstanceUuid],
          );
        })
        .catch((error: unknown) => {
          if (cacheVersion !== snapshotTreeCacheVersionRef.current) {
            return;
          }
          throw error;
        })
        .finally(() => {
          if (
            pendingSnapshotTreeLoadsRef.current.get(vmInstanceUuid) === request
          ) {
            pendingSnapshotTreeLoadsRef.current.delete(vmInstanceUuid);
          }
        });

      pendingSnapshotTreeLoadsRef.current.set(vmInstanceUuid, request);
      return request;
    },
    [getSnapshotTree],
  );

  const treeData = useMemo<SnapshotTreeViewNode[]>(() => {
    if (displayLocation === "detail") {
      return detailSnapshotData;
    }

    return vmData.map((vmNode) => ({
      ...vmNode,
      children: snapshotTreesByVm[vmNode.uuid] ?? [],
    }));
  }, [detailSnapshotData, displayLocation, snapshotTreesByVm, vmData]);

  useEffect(() => {
    if (displayLocation === "list") {
      void loadVmList(variables);
    }
  }, [displayLocation, loadVmList, variables]);

  useEffect(() => {
    if (displayLocation === "detail") {
      void loadDetailSnapshotTree();
    }
  }, [displayLocation, loadDetailSnapshotTree]);

  useEffect(() => {
    if (treeError || vmUuidToReload) {
      return;
    }

    if (treeData.length === 0) {
      if (!selectedNodeKey && !lastPublishedSelectedNodeRef.current) {
        return;
      }

      setSelectedKeys([]);
      setSelectedNodeKey(undefined);
      lastPublishedSelectedNodeRef.current = undefined;
      rememberSelectedVm();
      setSelectedItem(undefined);
      return;
    }

    const selectedNode = selectedNodeKey
      ? findSnapshotTreeNode(treeData, selectedNodeKey)
      : treeData[0];
    const nextSelectedNode = selectedNode ?? treeData[0];
    const selectionChanged = nextSelectedNode.key !== selectedNodeKey;

    if (selectionChanged) {
      setSelectedNodeKey(nextSelectedNode.key);
      setSelectedKeys([nextSelectedNode.key]);
    }
    if (
      selectionChanged ||
      lastPublishedSelectedNodeRef.current !== nextSelectedNode
    ) {
      lastPublishedSelectedNodeRef.current = nextSelectedNode;
      rememberSelectedVm(nextSelectedNode);
      setSelectedItem(nextSelectedNode);
    }
  }, [
    rememberSelectedVm,
    selectedNodeKey,
    setSelectedItem,
    treeData,
    treeError,
    vmUuidToReload,
  ]);

  useEffect(() => {
    if (!store.snapshotUuid) {
      return;
    }

    const node = findSnapshotTreeNode(treeData, store.snapshotUuid);
    if (node) {
      setSelectedNodeKey(node.key);
      setSelectedKeys([node.key]);
      rememberSelectedVm(node);
    }
  }, [rememberSelectedVm, store.snapshotUuid, treeData]);

  const reset = useCallback(() => {
    vmListRequestVersionRef.current += 1;
    detailTreeRequestVersionRef.current += 1;
    refreshRequestVersionRef.current += 1;
    clearSnapshotTreeCache();
    setDetailSnapshotData([]);
    setSelectedKeys([]);
    setSelectedNodeKey(undefined);
    setVmUuidToReload(undefined);
    lastPublishedSelectedNodeRef.current = undefined;
    rememberSelectedVm();
    setTreeError(undefined);
  }, [clearSnapshotTreeCache, rememberSelectedVm]);

  const handleChangeSoryBy = useCallback(
    (value: ISortBy) => {
      reset();
      toggleSortBy(value);
    },
    [reset, toggleSortBy],
  );

  const applySearchValue = useCallback(
    (value: string) => {
      if (value === searchValue) {
        return;
      }
      reset();
      setSearchValue(value);
    },
    [reset, searchValue],
  );
  const { run: applySearchValueDebounced } = useDebounceFn(applySearchValue, {
    wait: 800,
  });
  const handleChangeSearchValue = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value;
      setSearchInputValue(value);
      applySearchValueDebounced(value);
    },
    [applySearchValueDebounced],
  );

  const onTreeNodeExpand: NonNullable<
    DirectoryTreeProps<SnapshotTreeViewNode>["onExpand"]
  > = useCallback((expandedKeys, info) => {
    if (!info.expanded) {
      setDefaultExpandedKeys([]);
    }
    setAdditionalExpandedKeys(expandedKeys.map(String));
  }, []);

  const onTreeNodeSelected: NonNullable<
    DirectoryTreeProps<SnapshotTreeViewNode>["onSelect"]
  > = useCallback(
    (keys, info) => {
      const node = info.selectedNodes[0] ?? info.node;
      if (!node) {
        return;
      }

      if (!info.selected) {
        setSelectedKeys([String(node.key)]);
        return;
      }

      setSelectedNodeKey(node.key);
      setSelectedKeys(keys.map(String));
      rememberSelectedVm(node);
      setSelectedItem(node);

      if (isVmTreeNode(node)) {
        setAdditionalExpandedKeys((previous) => [
          ...new Set([...previous, ...extractKeys([node])]),
        ]);
        if (displayLocation === "list") {
          void loadVmSnapshotTree(node).catch(handleSnapshotTreeLoadError);
        }
      }
    },
    [
      displayLocation,
      handleSnapshotTreeLoadError,
      loadVmSnapshotTree,
      rememberSelectedVm,
      setSelectedItem,
    ],
  );

  const loadTreeNode: NonNullable<
    DirectoryTreeProps<SnapshotTreeViewNode>["loadData"]
  > = useCallback(
    (node) => {
      if (displayLocation !== "list" || !isVmTreeNode(node)) {
        return Promise.resolve();
      }

      return loadVmSnapshotTree(node).catch((error: unknown) => {
        handleSnapshotTreeLoadError(error);
        throw error;
      });
    },
    [displayLocation, handleSnapshotTreeLoadError, loadVmSnapshotTree],
  );

  const onTreeLoad: NonNullable<
    DirectoryTreeProps<SnapshotTreeViewNode>["onLoad"]
  > = useCallback((keys) => {
    setLoadedKeys(
      keys.map(String).filter((key) => snapshotTreesByVmRef.current.has(key)),
    );
  }, []);

  const refetchData = useCallback(async (): Promise<void> => {
    const refreshVersion = ++refreshRequestVersionRef.current;
    setDetailSnapshotData([]);
    setTreeError(undefined);
    if (displayLocation !== "list") {
      await loadDetailSnapshotTree();
      return;
    }

    const selectedVmUuid = selectedVmUuidRef.current;
    setVmUuidToReload(selectedVmUuid);
    const nextVmData = await loadVmList(variables);
    if (refreshVersion !== refreshRequestVersionRef.current) {
      return;
    }

    const selectedVmNode = nextVmData?.find(
      (node) => node.uuid === selectedVmUuid,
    );
    if (!selectedVmNode) {
      setVmUuidToReload(undefined);
      return;
    }

    setAdditionalExpandedKeys((previous) =>
      previous.includes(selectedVmNode.uuid)
        ? previous
        : [...previous, selectedVmNode.uuid],
    );
    try {
      await loadVmSnapshotTree(selectedVmNode);
    } catch (error) {
      if (refreshVersion === refreshRequestVersionRef.current) {
        handleSnapshotTreeLoadError(error);
      }
    } finally {
      if (refreshVersion === refreshRequestVersionRef.current) {
        setVmUuidToReload(undefined);
      }
    }
  }, [
    displayLocation,
    handleSnapshotTreeLoadError,
    loadDetailSnapshotTree,
    loadVmList,
    loadVmSnapshotTree,
    variables,
  ]);

  const handleRefresh = useCallback(() => {
    void refetchData();
  }, [refetchData]);

  useSubscribeOrgTreeChange({
    resourceTypeList: ["VolumeSnapshot", "VolumeSnapshotGroup", "VmInstance"],
    onFinish: handleRefresh,
  });

  const alertMessage = useMemo(() => {
    if (isWarning) {
      return intl.formatMessage({
        id: "virtualization.snapshot.detail.alert.warning",
        defaultMessage: "Too many snapshots. This will lower VM performance, increase data security risks, and occupy data storage space. For long-term data backup, you can use the backup service.",
      });
    }
    return "";
  }, [intl, isWarning]);

  const renderToolbar = useMemo(() => {
    const searchPlaceholder =
      displayLocation === "detail"
        ? intl.formatMessage({
            id: "virtualization.snapshot.sidelist.search.snapshot.name",
            defaultMessage: "Search Snapshot Name",
          })
        : intl.formatMessage({
            id: "virtualization.snapshot.sidelist.search.vm.name.or.uuid",
            defaultMessage: "Search by VM Name or UUID",
          });

    const commonToolbar = [
      <Input
        key="search"
        value={searchInputValue}
        onChange={handleChangeSearchValue}
        placeholder={searchPlaceholder}
        suffix={<Icon type="search" />}
        className={
          displayLocation === "detail"
            ? style.detailSearchInput
            : style.listSearchInput
        }
      />,
    ];

    if (displayLocation === "detail") {
      return [
        <Button
          key="refresh"
          style={{ marginRight: 4 }}
          onClick={handleRefresh}
          variant="secondary"
          icon={<Icon type="refresh" />}
        />,
        <Action
          key="action"
          view="sub.virtualization"
          menuList={list}
          viewMap={viewMap}
          position="toolbar"
          selectedList={[]}
          source={source}
        />,
      ];
    }

    return [
      ...commonToolbar,
      <Select
        key="sort"
        className={style.typeSelect}
        value={sortBy}
        onChange={handleChangeSoryBy}
      >
        <Select.Option value="count">
          {intl.formatMessage({
            id: "orderBy.snapshotCount",
            defaultMessage: "By Snapshot Number",
          })}
        </Select.Option>
        <Select.Option value="size">
          {intl.formatMessage({
            id: "orderBy.snapshotCapacity",
            defaultMessage: "By Snapshot Size",
          })}
        </Select.Option>
      </Select>,
    ];
  }, [
    displayLocation,
    handleChangeSearchValue,
    handleChangeSoryBy,
    handleRefresh,
    intl,
    list,
    searchInputValue,
    sortBy,
    source,
    viewMap,
  ]);

  const createBtn = useMemo(() => {
    const buttonEle = (
      <Button variant="link" disabled style={{ padding: 0, fontSize: 12 }}>
        {intl.formatMessage({
          id: "go.to.create",
          defaultMessage: "Create",
        })}
      </Button>
    );

    if (source?.state === VmInstanceState.Destroyed) {
      return buttonEle;
    }
    if ((source?.attachedShareableVolumeUuidList || []).length > 0) {
      return (
        <Tooltip
          title={intl.formatMessage({
            id: "virtualization.vm.have.shareable.tips",
            defaultMessage: "The current virtual machine has shared disks attached and cannot create a snapshot.",
          })}
        >
          <span>{buttonEle}</span>
        </Tooltip>
      );
    }
    if (source?.haveScsiLun) {
      return (
        <Tooltip
          title={intl.formatMessage({
            id: "vm.action.create.snapshot.with.rdm.volume",
            defaultMessage: "The virtual machine exists on RDM disk, and cannot create a snapshot.",
          })}
        >
          <span>{buttonEle}</span>
        </Tooltip>
      );
    }
    return (
      <Button
        variant="link"
        style={{ padding: 0, fontSize: 12 }}
        onClick={() => setCreateSnapShotVisable(true)}
      >
        {intl.formatMessage({
          id: "go.to.create",
          defaultMessage: "Create",
        })}
      </Button>
    );
  }, [intl, source]);

  const renderTree = useMemo(() => {
    if (loading) {
      return <Spin spinning={loading} className={style.spin} />;
    }

    if (treeError) {
      return (
        <div
          className="flex items-center justify-center"
          style={{ height: "100%" }}
        >
          <Empty
            className={style.empty}
            type="Table"
            description={treeError.message}
          />
        </div>
      );
    }

    return treeData.length === 0 ? (
      <div
        className="flex items-center justify-center"
        style={{ height: "100%" }}
      >
        <Empty
          className={style.empty}
          type="Table"
          description={
            displayLocation === "detail"
              ? canCreateSnapshot
                ? intl.formatMessage(
                    {
                      id: "not.virtualmachine.snapshot",
                      defaultMessage: "No VM snapshots, {add}",
                    },
                    {
                      add: createBtn,
                    },
                  )
                : intl.formatMessage({
                    id: "no.virtualmachine.snapshot",
                    defaultMessage: "No VM Snapshots",
                  })
              : intl.formatMessage({
                  id: "no.data",
                  defaultMessage: "No Data",
                })
          }
        />
      </div>
    ) : (
      <DirectoryTree
        treeData={treeData}
        selectedKeys={selectedKeys}
        onTreeNodeSelect={onTreeNodeSelected}
        expandedKeys={[...defaultExpandedKeys, ...additionalExpandedKeys]}
        onTreeNodeExpand={onTreeNodeExpand}
        loadData={displayLocation === "list" ? loadTreeNode : undefined}
        loadedKeys={loadedKeys}
        onLoad={onTreeLoad}
      />
    );
  }, [
    additionalExpandedKeys,
    canCreateSnapshot,
    createBtn,
    defaultExpandedKeys,
    displayLocation,
    intl,
    loadTreeNode,
    loadedKeys,
    loading,
    onTreeLoad,
    onTreeNodeExpand,
    onTreeNodeSelected,
    selectedKeys,
    treeData,
    treeError,
  ]);

  return (
    <>
      <div className={style.sideList}>
        {isWarning && displayLocation === "detail" && (
          <Alert
            variant={isWarning ? "warning" : "info"}
            closable
            style={{ marginBottom: 12 }}
          >
            {alertMessage}
          </Alert>
        )}
        <div className={style.toolbar}>{renderToolbar}</div>
        <div className={style.scrollBox}>{renderTree}</div>
      </div>
      {displayLocation === "detail" && (
        <CreateSnapShot
          visible={createSnapShotVisable}
          setVisible={setCreateSnapShotVisable}
          view=""
          selectedList={[]}
          position="header"
          source={source}
        />
      )}
    </>
  );
};

export default SideList;
